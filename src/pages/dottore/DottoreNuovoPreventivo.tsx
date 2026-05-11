import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ChevronLeft, ChevronRight, Save } from "lucide-react";
import { toast } from "sonner";
import { Step1Cliente } from "@/components/dottore/wizard/Step1Cliente";
import { Step2Esigenze } from "@/components/dottore/wizard/Step2Esigenze";
import { Step3Volumi } from "@/components/dottore/wizard/Step3Volumi";
import { Step4Carta } from "@/components/dottore/wizard/Step4Carta";
import { Step5Sicurezza } from "@/components/dottore/wizard/Step5Sicurezza";
import { Step6Riepilogo } from "@/components/dottore/wizard/Step6Riepilogo";
import { DEFAULT_WIZARD_STATE, PERIODICITY_MULTIPLIER, type WizardState } from "@/components/dottore/wizard/types";
import { useCreateDottorePreventivo } from "@/hooks/dottore/useDottorePreventivi";
import type { RecommendationResult } from "@/lib/dottore/types";
import { useDottoreRentalRates } from "@/hooks/dottore/useDottoreCatalog";

const STEPS = [
  "Cliente",
  "Esigenze",
  "Volumi",
  "Carta",
  "Sicurezza",
  "Riepilogo",
];

export default function DottoreNuovoPreventivo() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [state, setState] = useState<WizardState>(DEFAULT_WIZARD_STATE);
  const [result, setResult] = useState<RecommendationResult | null>(null);
  const [duration, setDuration] = useState<36 | 60 | null>(null);
  const create = useCreateDottorePreventivo();
  const { data: rates = [] } = useDottoreRentalRates();

  const progress = useMemo(() => Math.round(((step + 1) / STEPS.length) * 100), [step]);

  const canNext = useMemo(() => {
    if (step === 0) return !!state.prospectId;
    if (step === 1) return state.recommendation.needs.print || state.recommendation.needs.copy;
    if (step === 2) return (state.recommendation.monthlyVolume.mono + state.recommendation.monthlyVolume.color) > 0;
    return true;
  }, [step, state]);

  const handleSave = async () => {
    if (!result || !duration) {
      toast.error("Seleziona durata 36 o 60 mesi prima di salvare");
      return;
    }
    const opt = result.options.find((o) => o.duration === duration);
    if (!opt) {
      toast.error("Opzione non disponibile");
      return;
    }
    const rate = rates.find((r) => r.id === opt.rate_id);
    const minMono = rate?.min_cost_per_copy_mono ?? null;
    const minColor = rate?.min_cost_per_copy_color ?? null;
    const hasColor = (result.copyPackage.color ?? 0) > 0;
    if (minMono != null && (state.excessCostMono == null || state.excessCostMono < minMono)) {
      toast.error(`Costo eccedente B/N inferiore al minimo di listino (€ ${Number(minMono).toFixed(4)})`);
      return;
    }
    if (hasColor && minColor != null && (state.excessCostColor == null || state.excessCostColor < minColor)) {
      toast.error(`Costo eccedente colore inferiore al minimo di listino (€ ${Number(minColor).toFixed(4)})`);
      return;
    }
    const mult = PERIODICITY_MULTIPLIER[state.billingPeriodicity];
    try {
      const created = await create.mutateAsync({
        prospect_id: state.prospectId,
        input_snapshot: state.recommendation,
        recommended_model_code: result.recommendedModel,
        configuration: result.configuration,
        copy_package_mono: result.copyPackage.mono,
        copy_package_color: result.copyPackage.color,
        recommendation_snapshot: result,
        listino: state.preferredListino,
        duration_months: duration,
        rate_id: opt.rate_id,
        monthly_fee: opt.monthly_fee,
        vendor_compensation: opt.vendor_compensation,
        notes: state.notes || null,
        billing_periodicity: state.billingPeriodicity,
        included_copies_mono_period: result.copyPackage.mono * mult,
        included_copies_color_period: result.copyPackage.color * mult,
        excess_cost_mono: state.excessCostMono,
        excess_cost_color: hasColor ? state.excessCostColor : null,
      });
      toast.success(`Preventivo ${created.numero} creato in bozza`);
      navigate(`/dottore/preventivi`);
    } catch (err: any) {
      toast.error(err?.message ?? "Errore durante il salvataggio");
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Nuovo preventivo</h1>
        <p className="text-sm text-muted-foreground">
          Step {step + 1} di {STEPS.length} — {STEPS[step]}
        </p>
        <div className="mt-3 space-y-2">
          <Progress value={progress} className="h-2" />
          <div className="flex justify-between text-[11px] text-muted-foreground">
            {STEPS.map((s, i) => (
              <span key={s} className={i === step ? "font-semibold text-foreground" : ""}>{s}</span>
            ))}
          </div>
        </div>
      </div>

      {step === 0 && <Step1Cliente state={state} setState={setState} />}
      {step === 1 && <Step2Esigenze state={state} setState={setState} />}
      {step === 2 && <Step3Volumi state={state} setState={setState} />}
      {step === 3 && <Step4Carta state={state} setState={setState} />}
      {step === 4 && <Step5Sicurezza state={state} setState={setState} />}
      {step === 5 && (
        <Step6Riepilogo
          state={state}
          setState={setState}
          onResult={setResult}
          selectedDuration={duration}
          onSelectDuration={setDuration}
        />
      )}

      <div className="flex items-center justify-between pt-2">
        <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
          <ChevronLeft className="w-4 h-4 mr-1" /> Indietro
        </Button>
        {step < STEPS.length - 1 ? (
          <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext}>
            Avanti <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        ) : (
          <Button onClick={handleSave} disabled={!duration || create.isPending}>
            <Save className="w-4 h-4 mr-1" /> {create.isPending ? "Salvataggio…" : "Salva preventivo"}
          </Button>
        )}
      </div>
    </div>
  );
}