import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Brain, Loader2, AlertCircle, Clock, Wrench, ShieldAlert, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

interface PredictiveAction {
  action: string;
  rationale: string;
  urgency: "now" | "soon" | "monitor";
  estimated_minutes?: number;
  parts_needed?: string[];
}
interface PredictiveResult {
  risk_score: number;
  risk_factors: string[];
  next_steps: { summary: string; actions: PredictiveAction[] } | null;
}

const urgencyConfig: Record<string, { label: string; cls: string }> = {
  now: { label: "Subito", cls: "bg-destructive text-destructive-foreground" },
  soon: { label: "A breve", cls: "bg-orange-500 text-white" },
  monitor: { label: "Monitora", cls: "bg-muted text-muted-foreground" },
};

function riskTone(score: number) {
  if (score >= 70) return { cls: "text-destructive", label: "Alto" };
  if (score >= 40) return { cls: "text-orange-600", label: "Medio" };
  return { cls: "text-green-600", label: "Basso" };
}

interface Props {
  ticketId: string;
  hasMachine: boolean;
}

export function PredictiveNextStepCard({ ticketId, hasMachine }: Props) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictiveResult | null>(null);

  const run = async () => {
    setLoading(true);
    void logTecnicoEvent({
      event_name: "predictive.next_step.requested",
      event_category: "ticket",
      ticket_id: ticketId,
    });
    try {
      const { data, error } = await supabase.functions.invoke("predictive-next-step", {
        body: { ticketId },
      });
      if (error) throw error;
      setResult(data as PredictiveResult);
    } catch (e: any) {
      toast.error(e?.message ?? "Errore predictive");
    } finally {
      setLoading(false);
    }
  };

  if (!hasMachine) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Brain className="h-4 w-4" />
          Manutenzione preventiva consigliata
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!result && (
          <Button onClick={run} disabled={loading} variant="outline" className="w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analisi storico…
              </>
            ) : (
              <>
                <TrendingUp className="h-4 w-4 mr-2" />
                Suggerisci azioni preventive
              </>
            )}
          </Button>
        )}

        {result && (
          <>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className={`h-5 w-5 ${riskTone(result.risk_score).cls}`} />
                <div>
                  <p className="text-xs text-muted-foreground">Risk score</p>
                  <p className={`text-lg font-semibold ${riskTone(result.risk_score).cls}`}>
                    {result.risk_score}/100 · {riskTone(result.risk_score).label}
                  </p>
                </div>
              </div>
              {result.risk_factors.length > 0 && (
                <div className="text-right text-xs text-muted-foreground max-w-[55%]">
                  {result.risk_factors.slice(0, 3).map((f, i) => (
                    <p key={i}>• {f}</p>
                  ))}
                </div>
              )}
            </div>

            {result.next_steps?.summary && (
              <p className="text-sm italic text-muted-foreground">{result.next_steps.summary}</p>
            )}

            {result.next_steps?.actions?.length ? (
              <div className="space-y-2">
                {result.next_steps.actions.map((a, i) => (
                  <div key={i} className="rounded-md border p-2 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium flex items-start gap-1">
                        <Wrench className="h-3 w-3 mt-1 flex-shrink-0" />
                        {a.action}
                      </p>
                      <Badge className={urgencyConfig[a.urgency]?.cls}>
                        {urgencyConfig[a.urgency]?.label ?? a.urgency}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{a.rationale}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {a.estimated_minutes ? (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />~{a.estimated_minutes} min
                        </span>
                      ) : null}
                      {a.parts_needed?.length ? (
                        <span className="truncate">Parti: {a.parts_needed.join(", ")}</span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <AlertCircle className="h-3 w-3" />
                Nessuna azione preventiva suggerita
              </div>
            )}

            <Button onClick={run} disabled={loading} variant="ghost" size="sm" className="w-full">
              {loading ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Brain className="h-3 w-3 mr-1" />}
              Rigenera
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}