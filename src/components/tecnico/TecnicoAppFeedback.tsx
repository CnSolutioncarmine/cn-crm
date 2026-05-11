import { useState } from "react";
import { Lightbulb, Bug, Frown, Heart, Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = [
  { id: "idea", label: "Idea", icon: Lightbulb, color: "text-amber-500" },
  { id: "bug", label: "Bug", icon: Bug, color: "text-destructive" },
  { id: "frustration", label: "Frustrazione", icon: Frown, color: "text-orange-500" },
  { id: "praise", label: "Complimento", icon: Heart, color: "text-pink-500" },
] as const;

type Category = typeof CATEGORIES[number]["id"];

export function TecnicoAppFeedback() {
  const { data: employee } = useCurrentEmployee();
  const { toast } = useToast();
  const [category, setCategory] = useState<Category>("idea");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!message.trim() || !employee?.id) return;
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessione scaduta");
      const { error } = await (supabase as any)
        .from("tecnico_app_feedback")
        .insert({
          employee_id: employee.id,
          user_id: user.id,
          category,
          message: message.trim(),
          app_route: window.location.pathname,
          user_agent: navigator.userAgent,
        });
      if (error) throw error;
      toast({ title: "Grazie!", description: "Il tuo feedback è stato inviato." });
      setMessage("");
      setCategory("idea");
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-primary" />
          Hai un'idea?
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Segnala bug, suggerisci miglioramenti o lascia un commento.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-sm transition-colors ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:bg-muted"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "" : c.color}`} />
                {c.label}
              </button>
            );
          })}
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Messaggio</Label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Descrivi cosa ti piacerebbe vedere o quale problema hai riscontrato…"
            rows={4}
          />
        </div>
        <Button
          onClick={submit}
          disabled={submitting || message.trim().length < 5}
          className="w-full"
          size="sm"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Send className="h-4 w-4 mr-2" />
          )}
          Invia feedback
        </Button>
      </CardContent>
    </Card>
  );
}