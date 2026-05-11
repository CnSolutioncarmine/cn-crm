import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ThumbsUp, ThumbsDown, Loader2, MessageSquare } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface KBArticleRatingProps {
  articleId: string;
  ticketId?: string;
}

export function KBArticleRating({ articleId, ticketId }: KBArticleRatingProps) {
  const [myRating, setMyRating] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [showComment, setShowComment] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState({ helpful: 0, notHelpful: 0 });
  const { toast } = useToast();

  useEffect(() => {
    loadRating();
  }, [articleId]);

  async function loadRating() {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Load user's existing rating
      const { data: existing } = await supabase
        .from("kb_article_ratings" as any)
        .select("is_helpful, comment")
        .eq("article_id", articleId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (existing) {
        setMyRating((existing as any).is_helpful);
        setComment((existing as any).comment || "");
      }

      // Load stats
      const { data: article } = await supabase
        .from("knowledge_base_articles")
        .select("helpful_count, not_helpful_count")
        .eq("id", articleId)
        .single();

      if (article) {
        setStats({
          helpful: article.helpful_count || 0,
          notHelpful: article.not_helpful_count || 0,
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function submitRating(isHelpful: boolean) {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      // Upsert rating
      const { error } = await supabase
        .from("kb_article_ratings" as any)
        .upsert(
          {
            article_id: articleId,
            user_id: user.id,
            is_helpful: isHelpful,
            ticket_id: ticketId || null,
            comment: comment || null,
            updated_at: new Date().toISOString(),
          } as any,
          { onConflict: "article_id,user_id,ticket_id" }
        );

      if (error) throw error;

      setMyRating(isHelpful);
      toast({ title: isHelpful ? "👍 Grazie per il feedback!" : "👎 Grazie, miglioreremo l'articolo" });
      await loadRating();
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground text-sm py-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Caricamento...
      </div>
    );
  }

  const total = stats.helpful + stats.notHelpful;
  const percentage = total > 0 ? Math.round((stats.helpful / total) * 100) : 0;

  return (
    <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Questo articolo ti è stato utile?</p>
        <div className="text-xs text-muted-foreground">
          {total > 0 && `${percentage}% utile (${total} voti)`}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={myRating === true ? "default" : "outline"}
          onClick={() => submitRating(true)}
          disabled={saving}
        >
          <ThumbsUp className="h-4 w-4 mr-1" />
          Utile ({stats.helpful})
        </Button>
        <Button
          size="sm"
          variant={myRating === false ? "destructive" : "outline"}
          onClick={() => submitRating(false)}
          disabled={saving}
        >
          <ThumbsDown className="h-4 w-4 mr-1" />
          Non utile ({stats.notHelpful})
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setShowComment(!showComment)}
        >
          <MessageSquare className="h-4 w-4" />
        </Button>
      </div>

      {showComment && (
        <div className="space-y-2">
          <Textarea
            placeholder="Lascia un commento opzionale (es. cosa mancava, cosa era impreciso...)"
            value={comment}
            onChange={e => setComment(e.target.value)}
            className="text-sm"
            rows={2}
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => myRating !== null && submitRating(myRating)}
            disabled={saving || myRating === null}
          >
            Salva commento
          </Button>
        </div>
      )}
    </div>
  );
}
