import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Stethoscope, Loader2, AlertTriangle, CheckCircle2, Package, ShoppingCart, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { VoiceInputButton } from "./VoiceInputButton";
import { PartsRequestDialog } from "./PartsRequestDialog";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

interface RecommendedPart {
  sku?: string;
  name: string;
  reason: string;
  priority: "urgent" | "normal" | "low";
  consumable_id?: string;
  stock?: number;
}
interface ProbableCause {
  cause: string;
  confidence: "alta" | "media" | "bassa";
  rationale: string;
}
interface Diagnosis {
  probable_causes: ProbableCause[];
  diagnostic_steps: string[];
  recommended_parts: RecommendedPart[];
  estimated_minutes?: number;
  safety_warnings?: string[];
}

interface Props {
  ticketId: string;
  companyId: string;
  clientId?: string | null;
  machineId?: string | null;
  machineBrand?: string | null;
  machineModel?: string | null;
  defaultShippingAddress?: string | null;
  initialSymptom?: string;
}

const confColor: Record<string, string> = {
  alta: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
  media: "bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-400",
  bassa: "bg-muted text-muted-foreground",
};
const prioColor: Record<string, string> = {
  urgent: "bg-destructive text-destructive-foreground",
  normal: "bg-primary/10 text-primary",
  low: "bg-muted text-muted-foreground",
};

export function GuidedDiagnosisPanel({
  ticketId,
  companyId,
  clientId,
  machineId,
  machineBrand,
  machineModel,
  defaultShippingAddress,
  initialSymptom,
}: Props) {
  const [symptom, setSymptom] = useState(initialSymptom ?? "");
  const [errorCode, setErrorCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [partsDialogOpen, setPartsDialogOpen] = useState(false);
  const [prefillPart, setPrefillPart] = useState<RecommendedPart | null>(null);

  const run = async () => {
    if (symptom.trim().length < 3) {
      toast.warning("Descrivi il sintomo (min 3 caratteri)");
      return;
    }
    setLoading(true);
    setDiagnosis(null);
    void logTecnicoEvent({
      event_name: "diagnosis.requested",
      event_category: "general",
      ticket_id: ticketId,
      metadata: { symptom_length: symptom.length, has_error_code: !!errorCode },
    });
    try {
      const { data, error } = await supabase.functions.invoke("guided-diagnosis", {
        body: {
          ticketId,
          symptom: symptom.trim(),
          machineBrand,
          machineModel,
          errorCode: errorCode.trim() || null,
        },
      });
      if (error) throw error;
      if (!data?.diagnosis) {
        toast.error("L'AI non ha prodotto una diagnosi strutturata");
        return;
      }
      setDiagnosis(data.diagnosis);
    } catch (e: any) {
      toast.error(e?.message ?? "Errore diagnosi");
    } finally {
      setLoading(false);
    }
  };

  const orderPart = (p: RecommendedPart) => {
    setPrefillPart(p);
    setPartsDialogOpen(true);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Stethoscope className="h-4 w-4" />
          Auto-diagnosi guidata
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <div className="relative">
            <Textarea
              placeholder="Descrivi il sintomo (es: 'macchia nera verticale ogni stampa, lato sinistro')"
              value={symptom}
              onChange={(e) => setSymptom(e.target.value)}
              className="min-h-[80px] pr-12"
              disabled={loading}
            />
            <div className="absolute top-2 right-2">
              <VoiceInputButton
                onTranscribed={(t) => setSymptom((prev) => (prev ? `${prev} ${t}` : t))}
                size="icon"
              />
            </div>
          </div>
          <Input
            placeholder="Codice errore (opzionale, es: SC542)"
            value={errorCode}
            onChange={(e) => setErrorCode(e.target.value)}
            disabled={loading}
          />
          <Button onClick={run} disabled={loading || symptom.trim().length < 3} className="w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Analisi in corso…
              </>
            ) : (
              <>
                <Stethoscope className="h-4 w-4 mr-2" /> Esegui diagnosi AI
              </>
            )}
          </Button>
        </div>

        {diagnosis && (
          <div className="space-y-4 pt-2">
            {diagnosis.safety_warnings?.length ? (
              <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 space-y-1">
                <p className="text-xs font-semibold text-destructive flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> Sicurezza
                </p>
                {diagnosis.safety_warnings.map((w, i) => (
                  <p key={i} className="text-xs text-foreground">• {w}</p>
                ))}
              </div>
            ) : null}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase">Cause probabili</p>
              {diagnosis.probable_causes.map((c, i) => (
                <div key={i} className="rounded-md border p-2 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium">{c.cause}</p>
                    <Badge className={confColor[c.confidence]}>{c.confidence}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{c.rationale}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> Passi diagnostici
                {diagnosis.estimated_minutes ? (
                  <span className="ml-auto inline-flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3 w-3" />~{diagnosis.estimated_minutes} min
                  </span>
                ) : null}
              </p>
              <ol className="space-y-1 list-decimal list-inside text-sm">
                {diagnosis.diagnostic_steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>

            {diagnosis.recommended_parts?.length ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1">
                  <Package className="h-3 w-3" /> Ricambi consigliati
                </p>
                {diagnosis.recommended_parts.map((p, i) => (
                  <div key={i} className="rounded-md border p-2 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{p.name}</p>
                        {p.sku && <p className="text-xs text-muted-foreground font-mono">{p.sku}</p>}
                      </div>
                      <Badge className={prioColor[p.priority]}>{p.priority}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{p.reason}</p>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs ${p.stock && p.stock > 0 ? "text-green-600" : "text-muted-foreground"}`}>
                        {p.stock !== undefined
                          ? p.stock > 0
                            ? `${p.stock} in magazzino`
                            : "Esaurito"
                          : "Stock N/D"}
                      </span>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => orderPart(p)}>
                        <ShoppingCart className="h-3 w-3 mr-1" /> Ordina
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}

        <PartsRequestDialog
          open={partsDialogOpen}
          onOpenChange={(o) => {
            setPartsDialogOpen(o);
            if (!o) setPrefillPart(null);
          }}
          ticketId={ticketId}
          companyId={companyId}
          clientId={clientId}
          machineId={machineId}
          defaultShippingAddress={defaultShippingAddress}
          prefillPart={
            prefillPart
              ? {
                  partCode: prefillPart.sku ?? "",
                  partDescription: prefillPart.name,
                  priority: prefillPart.priority === "urgent" ? "urgent" : prefillPart.priority === "low" ? "low" : "normal",
                  notes: `Suggerito da diagnosi AI: ${prefillPart.reason}`,
                }
              : undefined
          }
        />
      </CardContent>
    </Card>
  );
}