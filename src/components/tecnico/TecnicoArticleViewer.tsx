import { useState } from "react";
import { ArrowLeft, ThumbsUp, ThumbsDown, Eye, Tag, Calendar, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useKnowledgeBaseArticle, useMarkArticleHelpful } from "@/hooks/useKnowledgeBase";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface TecnicoArticleViewerProps {
  articleId: string;
  onBack: () => void;
}

export function TecnicoArticleViewer({ articleId, onBack }: TecnicoArticleViewerProps) {
  const [hasVoted, setHasVoted] = useState(false);
  
  const { data: article, isLoading } = useKnowledgeBaseArticle(articleId);
  const markHelpful = useMarkArticleHelpful();

  const handleMarkHelpful = async (helpful: boolean) => {
    if (hasVoted) return;
    
    try {
      await markHelpful.mutateAsync({ articleId, helpful });
      setHasVoted(true);
      toast.success(helpful ? "Grazie per il feedback!" : "Ci dispiace, cercheremo di migliorare");
    } catch (error) {
      toast.error("Errore nel salvare il feedback");
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="p-4 border-b border-border bg-card flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="p-4 space-y-4">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="p-4 border-b border-border bg-card flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <span>Articolo non trovato</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center gap-2 mb-3">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Badge variant="outline">{article.category || 'Generale'}</Badge>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          <h1 className="text-xl font-bold leading-tight">{article.title}</h1>

          {article.tags && article.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {article.tags.map((tag, idx) => (
                <Badge key={idx} variant="secondary" className="text-xs">
                  <Tag className="h-3 w-3 mr-1" />
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <ThumbsUp className="h-4 w-4" />
              {article.helpful_count || 0} utili
            </span>
            <span className="flex items-center gap-1">
              <Eye className="h-4 w-4" />
              {article.views_count || 0} visualizzazioni
            </span>
          </div>

          <Separator />

          <div className="prose prose-sm max-w-none dark:prose-invert">
            <div className="whitespace-pre-wrap text-sm leading-relaxed">
              {article.content}
            </div>
          </div>

          <Separator />

          <Card>
            <CardContent className="p-4">
              <p className="text-center text-sm mb-3">Questo articolo ti è stato utile?</p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant={hasVoted ? "secondary" : "outline"}
                  size="lg"
                  className="flex-1"
                  onClick={() => handleMarkHelpful(true)}
                  disabled={hasVoted || markHelpful.isPending}
                >
                  {markHelpful.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><ThumbsUp className="h-4 w-4 mr-2" />Sì</>}
                </Button>
                <Button
                  variant={hasVoted ? "secondary" : "outline"}
                  size="lg"
                  className="flex-1"
                  onClick={() => handleMarkHelpful(false)}
                  disabled={hasVoted || markHelpful.isPending}
                >
                  {markHelpful.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><ThumbsDown className="h-4 w-4 mr-2" />No</>}
                </Button>
              </div>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
            <Calendar className="h-3 w-3" />
            Aggiornato il {format(new Date(article.updated_at), "d MMMM yyyy", { locale: it })}
          </p>
        </div>
      </ScrollArea>
    </div>
  );
}
