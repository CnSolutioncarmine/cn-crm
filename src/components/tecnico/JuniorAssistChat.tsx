import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, Loader2, Send, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";
import { toast } from "sonner";

interface Reference {
  idx: number;
  brand?: string;
  model?: string;
  problem?: string;
  summary?: string;
  source_ticket_id?: string;
}
interface Msg {
  role: "user" | "assistant";
  content: string;
  references?: Reference[];
}

interface Props {
  ticketId: string;
}

export function JuniorAssistChat({ ticketId }: Props) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("junior-assist", {
        body: {
          ticket_id: ticketId,
          message: text,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        },
      });
      if (error) throw error;
      setMessages([
        ...next,
        { role: "assistant", content: data?.reply ?? "—", references: data?.references ?? [] },
      ]);
      logTecnicoEvent({ event_name: "junior.assist.reply", ticket_id: ticketId });
    } catch (e: any) {
      toast.error(e?.message ?? "Errore assistente");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-primary/30">
      <CardContent className="p-3 space-y-3">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-primary" />
          <div className="text-sm font-semibold">Tecnico junior assistito</div>
          <Badge variant="outline" className="text-[10px] ml-auto">
            <Sparkles className="h-3 w-3 mr-1" /> AI
          </Badge>
        </div>

        <div className="max-h-[40vh] overflow-y-auto space-y-2 rounded-md bg-muted/20 p-2">
          {messages.length === 0 && (
            <p className="text-xs text-muted-foreground italic">
              Descrivi il problema o cosa vedi sulla macchina. Risponderò con i passi e con
              riferimenti a interventi simili passati.
            </p>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={`text-sm rounded-lg p-2 ${
                m.role === "user"
                  ? "bg-primary text-primary-foreground ml-6"
                  : "bg-background border mr-6"
              }`}
            >
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{m.content}</ReactMarkdown>
              </div>
              {m.references && m.references.length > 0 && (
                <div className="mt-2 pt-2 border-t border-border/50 space-y-1">
                  {m.references.map((r) => (
                    <div key={r.idx} className="text-[11px] text-muted-foreground">
                      <strong>[{r.idx}]</strong> {r.brand} {r.model} — {r.problem}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground p-2">
              <Loader2 className="h-3 w-3 animate-spin" /> Sto pensando...
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Es. La stampante stampa righe nere verticali..."
            disabled={loading}
          />
          <Button onClick={send} disabled={loading || !input.trim()} size="icon">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}