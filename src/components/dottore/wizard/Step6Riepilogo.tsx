import { useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, CheckCircle2, Sparkles, Info, Calculator } from "lucide-react";
import { useDottorePrinterModels, useDottoreRentalRates } from "@/hooks/dottore/useDottoreCatalog";
import { runRecommendation } from "@/lib/dottore/recommendationEngine";
import { CONFIGURATION_LABEL, PERIODICITY_LABEL, PERIODICITY_MULTIPLIER, type BillingPeriodicity, type WizardState } from "./types";
import type { RecommendationResult } from "@/lib/dottore/types";

interface Props {
  state: WizardState;
  setState: (next: WizardState) => void;
  onResult: (r: RecommendationResult) => void;
  selectedDuration: 36 | 60 | null;
  onSelectDuration: (d: 36 | 60) => void;
}

export function Step6Riepilogo({ state, setState, onResult, selectedDuration, onSelectDuration }: Props) {
  const { data: models = [] } = useDottorePrinterModels();
  const { data: rates = [] } = useDottoreRentalRates();

  const result = useMemo(() => {
    if (models.length === 0 || rates.length === 0) return null;
    const r = runRecommendation(state.recommendation, models, rates, state.preferredListino);
    onResult(r);
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [models, rates, state.recommendation, state.preferredListino]);

  const model = models.find((m) => m.code === result?.recommendedModel);

  // Tariffa selezionata corrente (per leggere i minimi listino)
  const selectedRate = useMemo(() => {
    if (!result || !selectedDuration) return null;
    const opt = result.options.find((o) => o.duration === selectedDuration);
    if (!opt) return null;
    return rates.find((r) => r.id === opt.rate_id) ?? null;
  }, [result, selectedDuration, rates]);

  const minMono = selectedRate?.min_cost_per_copy_mono ?? null;
  const minColor = selectedRate?.min_cost_per_copy_color ?? null;
  const hasColor = (result?.copyPackage.color ?? 0) > 0;

  // Precompila automaticamente i costi eccedenti col minimo del listino
  useEffect(() => {
    if (!selectedRate) return;
    const next: Partial<WizardState> = {};
    if (minMono != null && (state.excessCostMono == null || state.excessCostMono < minMono)) {
      next.excessCostMono = Number(minMono);
    }
    if (hasColor && minColor != null && (state.excessCostColor == null || state.excessCostColor < minColor)) {
      next.excessCostColor = Number(minColor);
    }
    if (!hasColor && state.excessCostColor != null) {
      next.excessCostColor = null;
    }
    if (Object.keys(next).length > 0) {
      setState({ ...state, ...next } as WizardState);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRate?.id, hasColor]);

  const periodMultiplier = PERIODICITY_MULTIPLIER[state.billingPeriodicity];
  const includedMonoPeriod = (result?.copyPackage.mono ?? 0) * periodMultiplier;
  const includedColorPeriod = (result?.copyPackage.color ?? 0) * periodMultiplier;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Step 6 — Raccomandazione e scelta finale
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Listino finanziaria preferito</Label>
            <Select
              value={state.preferredListino}
              onValueChange={(v: "DLL" | "GRENKE") => setState({ ...state, preferredListino: v })}
            >
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DLL">DLL</SelectItem>
                <SelectItem value="GRENKE">GRENKE</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {!result && (
            <div className="text-sm text-muted-foreground">Caricamento listini…</div>
          )}

          {result && (
            <>
              <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                  <span className="font-semibold">Modello consigliato</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-3 text-sm">
                  <div>
                    <div className="text-muted-foreground text-xs">Modello</div>
                    <div className="font-bold text-lg">{result.recommendedModel}</div>
                    <div className="text-xs text-muted-foreground">{model?.display_name}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Allestimento</div>
                    <div className="font-bold">
                      {CONFIGURATION_LABEL[result.configuration as keyof typeof CONFIGURATION_LABEL] ?? result.configuration}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Pacchetto copie</div>
                    <div className="font-bold">
                      {result.copyPackage.mono.toLocaleString("it-IT")} B/N
                      {result.copyPackage.color > 0 && ` + ${result.copyPackage.color.toLocaleString("it-IT")} col`}
                    </div>
                  </div>
                </div>

                {result.alternatives.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    Alternative upgrade: {result.alternatives.join(", ")}
                  </div>
                )}
              </div>

              {result.reasoning.length > 0 && (
                <div className="rounded-lg border bg-slate-50 p-3 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-slate-700">
                    <Info className="w-3.5 h-3.5" />
                    Motivazioni
                  </div>
                  <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                    {result.reasoning.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
              )}

              {result.warnings.length > 0 && (
                <div className="space-y-1">
                  {result.warnings.map((w, i) => (
                    <div
                      key={i}
                      className={`flex items-start gap-2 rounded-md p-2 text-xs ${
                        w.level === "error" ? "bg-destructive/10 text-destructive"
                        : w.level === "warning" ? "bg-amber-50 text-amber-800"
                        : "bg-blue-50 text-blue-800"
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>{w.message}</span>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <Label className="mb-2 block">Confronta durate — canone <strong>mensile</strong> (fatturazione trimestrale)</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.options.map((opt) => {
                    const sel = selectedDuration === opt.duration;
                    return (
                      <button
                        key={opt.duration}
                        type="button"
                        onClick={() => onSelectDuration(opt.duration)}
                        className={`text-left rounded-lg border-2 p-4 transition-all ${
                          sel ? "border-primary bg-primary/5 shadow-sm" : "border-border hover:border-primary/40"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-semibold">{opt.duration} mesi</div>
                          {sel && <Badge>Scelto</Badge>}
                        </div>
                        <div className="mt-2 text-2xl font-bold text-primary">
                          € {opt.monthly_fee.toFixed(2)}
                          <span className="text-xs text-muted-foreground font-normal"> /mese</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {opt.duration === 36 ? "12 rate trimestrali" : "20 rate trimestrali"} da € {(opt.monthly_fee * 3).toFixed(2)}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          Provvigione vendor: <strong>€ {opt.vendor_compensation.toFixed(2)}</strong>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {result.options.length === 0 && (
                  <div className="text-sm text-destructive">
                    Nessuna opzione disponibile per questa configurazione/listino.
                  </div>
                )}
              </div>

              {/* Servizi inclusi nel canone (riepilogo per il vendor) */}
              <div className="rounded-lg border bg-emerald-50/50 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span className="font-semibold text-emerald-900">Servizi inclusi nel canone</span>
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {[
                    "Formazione Aziendale sull'utilizzo dell'apparecchiatura",
                    "Assistenza tecnica On-site e Hotline sulla Stampante Multifunzione HARDWARE GRATUITA per l'intero noleggio entro le 24h lavorative.",
                    "Trasporto, materiali di consumo, ricambi e schede elettroniche incluse (eccetto carta)",
                    "Installazione di MPS Monitor, sistema di monitoraggio del toner e letture copie in automatico",
                    "Consegna e installazione su tutti i pc della tua azienda",
                  ].map((srv, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      <span>{srv}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Conteggio copie e costi eccedenti */}
              <div className="rounded-lg border-2 border-primary/20 bg-slate-50/60 p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-primary" />
                  <span className="font-semibold">Conteggio copie e costi eccedenti</span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Periodicità conteggio copie</Label>
                    <Select
                      value={state.billingPeriodicity}
                      onValueChange={(v: BillingPeriodicity) => setState({ ...state, billingPeriodicity: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mensile">Mensile</SelectItem>
                        <SelectItem value="trimestrale">Trimestrale (consigliato)</SelectItem>
                        <SelectItem value="semestrale">Semestrale</SelectItem>
                        <SelectItem value="annuale">Annuale</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="rounded-md border bg-white p-3 text-sm space-y-1">
                    <div className="text-xs text-muted-foreground uppercase tracking-wide">
                      Copie incluse {PERIODICITY_LABEL[state.billingPeriodicity].toLowerCase()}
                    </div>
                    <div className="font-bold text-base">
                      {includedMonoPeriod.toLocaleString("it-IT")} <span className="text-xs font-normal text-muted-foreground">B/N</span>
                      {hasColor && (
                        <> + {includedColorPeriod.toLocaleString("it-IT")} <span className="text-xs font-normal text-muted-foreground">colore</span></>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Calcolato da {result.copyPackage.mono.toLocaleString("it-IT")} mono/mese
                      {hasColor && ` + ${result.copyPackage.color.toLocaleString("it-IT")} col/mese`}
                      {" "}× {periodMultiplier}
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>
                      Costo copia eccedente B/N (€)
                      {minMono != null && (
                        <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                          Min listino: € {Number(minMono).toFixed(4)}
                        </span>
                      )}
                    </Label>
                    <Input
                      type="number"
                      step="0.0001"
                      min={minMono ?? 0}
                      value={state.excessCostMono ?? ""}
                      onChange={(e) => {
                        const v = e.target.value === "" ? null : Number(e.target.value);
                        setState({ ...state, excessCostMono: v });
                      }}
                      disabled={!selectedRate}
                      placeholder={selectedRate ? "es. 0.0170" : "Seleziona durata"}
                    />
                    {minMono != null && state.excessCostMono != null && state.excessCostMono < minMono && (
                      <p className="text-[11px] text-destructive mt-1">
                        Valore inferiore al minimo di listino. Modificabile solo al rialzo.
                      </p>
                    )}
                  </div>

                  <div>
                    <Label className={!hasColor ? "text-muted-foreground" : ""}>
                      Costo copia eccedente colore (€)
                      {hasColor && minColor != null && (
                        <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                          Min listino: € {Number(minColor).toFixed(4)}
                        </span>
                      )}
                    </Label>
                    <Input
                      type="number"
                      step="0.0001"
                      min={minColor ?? 0}
                      value={state.excessCostColor ?? ""}
                      onChange={(e) => {
                        const v = e.target.value === "" ? null : Number(e.target.value);
                        setState({ ...state, excessCostColor: v });
                      }}
                      disabled={!hasColor || !selectedRate}
                      placeholder={hasColor ? (selectedRate ? "es. 0.0700" : "Seleziona durata") : "Modello solo B/N"}
                    />
                    {hasColor && minColor != null && state.excessCostColor != null && state.excessCostColor < minColor && (
                      <p className="text-[11px] text-destructive mt-1">
                        Valore inferiore al minimo di listino. Modificabile solo al rialzo.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          <div>
            <Label>Note interne (visibili a backoffice)</Label>
            <Textarea
              value={state.notes}
              onChange={(e) => setState({ ...state, notes: e.target.value })}
              placeholder="Esigenze particolari, note logistiche…"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}