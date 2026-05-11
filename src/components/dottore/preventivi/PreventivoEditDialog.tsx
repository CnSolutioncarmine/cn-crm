import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useUpdateDottorePreventivo, type DottorePreventivo } from "@/hooks/dottore/useDottorePreventivi";
import { useDottoreRentalRates, useDottorePrinterModels } from "@/hooks/dottore/useDottoreCatalog";
import { toast } from "sonner";
import { Loader2, AlertTriangle, CheckCircle2, ArrowRight, ArrowDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { RentalRate } from "@/lib/dottore/types";
import { CONFIGURATION_LABEL } from "@/components/dottore/wizard/types";

const cfgLabel = (c: string) =>
  CONFIGURATION_LABEL[c as keyof typeof CONFIGURATION_LABEL] ?? c;

interface Props {
  preventivo: DottorePreventivo | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ResolvedOption {
  rate: RentalRate;
  modelCode: string;
  configuration: string;
  monthly_fee: number;
  vendor_compensation: number;
  mono_included: number;
  color_included: number;
}

/**
 * Cerca la rate "ideale" per (model, config, duration, listino) capace di coprire
 * mono+color richiesti. Strategia: la più piccola che li include entrambi.
 */
function findCompatibleRate(
  rates: RentalRate[],
  modelCode: string,
  configuration: string,
  duration: 36 | 60,
  listino: string,
  mono: number,
  color: number
): RentalRate | null {
  const candidates = rates
    .filter(
      (r) =>
        r.is_active &&
        r.model_code === modelCode &&
        r.configuration === configuration &&
        r.duration_months === duration &&
        r.listino === listino &&
        r.mono_copies_included >= mono &&
        r.color_copies_included >= color
    )
    .sort(
      (a, b) =>
        a.mono_copies_included - b.mono_copies_included ||
        a.color_copies_included - b.color_copies_included
    );
  return candidates[0] ?? null;
}

/** Trova fino a 3 alternative su altri modelli che coprono il volume. */
function findUpgradeAlternatives(
  rates: RentalRate[],
  excludeModelCode: string,
  duration: 36 | 60,
  listino: string,
  mono: number,
  color: number
): ResolvedOption[] {
  const matching = rates
    .filter(
      (r) =>
        r.is_active &&
        r.model_code !== excludeModelCode &&
        r.duration_months === duration &&
        r.listino === listino &&
        r.mono_copies_included >= mono &&
        r.color_copies_included >= color
    )
    .sort((a, b) => Number(a.monthly_fee) - Number(b.monthly_fee));

  // Una sola opzione per modello (la più economica)
  const seen = new Set<string>();
  const out: ResolvedOption[] = [];
  for (const r of matching) {
    const key = `${r.model_code}-${r.configuration}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      rate: r,
      modelCode: r.model_code,
      configuration: r.configuration,
      monthly_fee: Number(r.monthly_fee),
      vendor_compensation: Number(r.vendor_compensation),
      mono_included: r.mono_copies_included,
      color_included: r.color_copies_included,
    });
    if (out.length >= 3) break;
  }
  return out;
}

export function PreventivoEditDialog({ preventivo, open, onOpenChange }: Props) {
  const update = useUpdateDottorePreventivo();
  const { data: rates = [] } = useDottoreRentalRates();
  const { data: models = [] } = useDottorePrinterModels();

  const [mono, setMono] = useState(0);
  const [color, setColor] = useState(0);
  const [notes, setNotes] = useState("");
  // Override esplicito quando l'utente accetta un'alternativa
  const [override, setOverride] = useState<ResolvedOption | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!preventivo) return;
    setMono(preventivo.copy_package_mono);
    setColor(preventivo.copy_package_color);
    setNotes(preventivo.notes ?? "");
    setOverride(null);
    setConfirmOpen(false);
  }, [preventivo]);

  // Risoluzione: prima sul modello attuale, sennò alternative
  const resolution = useMemo(() => {
    if (!preventivo) return null;
    if (override) {
      return { kind: "override" as const, option: override, alternatives: [] as ResolvedOption[] };
    }
    const sameModel = findCompatibleRate(
      rates,
      preventivo.recommended_model_code,
      preventivo.configuration,
      preventivo.duration_months,
      preventivo.listino,
      mono,
      color
    );
    if (sameModel) {
      return {
        kind: "ok" as const,
        option: {
          rate: sameModel,
          modelCode: sameModel.model_code,
          configuration: sameModel.configuration,
          monthly_fee: Number(sameModel.monthly_fee),
          vendor_compensation: Number(sameModel.vendor_compensation),
          mono_included: sameModel.mono_copies_included,
          color_included: sameModel.color_copies_included,
        },
        alternatives: [] as ResolvedOption[],
      };
    }
    const alternatives = findUpgradeAlternatives(
      rates,
      preventivo.recommended_model_code,
      preventivo.duration_months,
      preventivo.listino,
      mono,
      color
    );
    return { kind: "upgrade" as const, option: null, alternatives };
  }, [preventivo, rates, mono, color, override]);

  const modelLabel = (code: string) =>
    models.find((m) => m.code === code)?.display_name || code;

  // Calcola il diff fra valori attuali e nuovi
  const diff = useMemo(() => {
    if (!preventivo || !resolution?.option) return null;
    const opt = resolution.option;
    const fmtEur = (n: number) => `€ ${n.toFixed(2)}`;
    const rows: { label: string; before: string; after: string; changed: boolean }[] = [
      {
        label: "Modello",
        before: modelLabel(preventivo.recommended_model_code),
        after: modelLabel(opt.modelCode),
        changed: preventivo.recommended_model_code !== opt.modelCode,
      },
      {
        label: "Configurazione",
        before: preventivo.configuration,
        after: opt.configuration,
        changed: preventivo.configuration !== opt.configuration,
      },
      {
        label: "Copie B/N incluse",
        before: preventivo.copy_package_mono.toLocaleString("it-IT"),
        after: mono.toLocaleString("it-IT"),
        changed: preventivo.copy_package_mono !== mono,
      },
      {
        label: "Copie colore incluse",
        before: preventivo.copy_package_color.toLocaleString("it-IT"),
        after: color.toLocaleString("it-IT"),
        changed: preventivo.copy_package_color !== color,
      },
      {
        label: "Canone mensile",
        before: fmtEur(Number(preventivo.monthly_fee)),
        after: fmtEur(opt.monthly_fee),
        changed: Number(preventivo.monthly_fee) !== opt.monthly_fee,
      },
      {
        label: "Provvigione vendor",
        before: fmtEur(Number(preventivo.vendor_compensation)),
        after: fmtEur(opt.vendor_compensation),
        changed: Number(preventivo.vendor_compensation) !== opt.vendor_compensation,
      },
    ];
    const feeDelta = opt.monthly_fee - Number(preventivo.monthly_fee);
    return { rows, feeDelta, hasChanges: rows.some((r) => r.changed) };
  }, [preventivo, resolution, mono, color, models]);

  const handleSave = async () => {
    if (!preventivo) return;
    if (!resolution || !resolution.option) {
      toast.error("Seleziona un'alternativa compatibile prima di salvare");
      return;
    }
    const opt = resolution.option;
    try {
      await update.mutateAsync({
        id: preventivo.id,
        copy_package_mono: mono,
        copy_package_color: color,
        monthly_fee: opt.monthly_fee,
        vendor_compensation: opt.vendor_compensation,
        configuration: opt.configuration as any,
        recommended_model_code: opt.modelCode,
        notes: notes || null,
      });
      toast.success("Preventivo aggiornato");
      setConfirmOpen(false);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message ?? "Errore aggiornamento");
    }
  };

  const handleSaveClick = () => {
    if (!resolution?.option) return;
    // Se nessun cambiamento, salva direttamente (solo note); altrimenti chiedi conferma
    if (!diff?.hasChanges) {
      handleSave();
      return;
    }
    setConfirmOpen(true);
  };

  if (!preventivo) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Modifica preventivo {preventivo.numero}</DialogTitle>
        </DialogHeader>
        {/* Riepilogo configurazione bloccata */}
        <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs grid grid-cols-3 gap-2">
          <div><span className="text-muted-foreground">Modello:</span><br/><strong>{modelLabel(preventivo.recommended_model_code)}</strong></div>
          <div><span className="text-muted-foreground">Configurazione:</span><br/><strong>{cfgLabel(preventivo.configuration)}</strong></div>
          <div><span className="text-muted-foreground">Durata · Listino:</span><br/><strong>{preventivo.duration_months}m · {preventivo.listino}</strong></div>
        </div>

        {/* Input copie */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Copie B/N incluse / mese</Label>
            <Input
              type="number"
              min={0}
              step={100}
              value={mono}
              onChange={(e) => { setOverride(null); setMono(Math.max(0, Number(e.target.value) || 0)); }}
            />
          </div>
          <div>
            <Label>Copie colore incluse / mese</Label>
            <Input
              type="number"
              min={0}
              step={50}
              value={color}
              onChange={(e) => { setOverride(null); setColor(Math.max(0, Number(e.target.value) || 0)); }}
            />
          </div>
        </div>

        {/* Esito automatico */}
        {resolution?.kind === "ok" && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm space-y-1">
            <div className="flex items-center gap-2 font-medium text-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              La multifunzione è idonea
            </div>
            <div className="text-emerald-900 text-xs">
              Pacchetto listino: <strong>{resolution.option!.mono_included.toLocaleString("it-IT")} B/N</strong> + <strong>{resolution.option!.color_included.toLocaleString("it-IT")} colore</strong>
            </div>
            <div className="flex items-center gap-3 text-base font-semibold mt-1">
              <span>Canone: € {resolution.option!.monthly_fee.toFixed(2)}/mese</span>
              <Badge variant="outline" className="text-[11px]">prov. € {resolution.option!.vendor_compensation.toFixed(2)}</Badge>
            </div>
          </div>
        )}

        {resolution?.kind === "override" && (
          <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm space-y-1">
            <div className="flex items-center gap-2 font-medium text-blue-800">
              <ArrowRight className="w-4 h-4" />
              Hai scelto: {modelLabel(resolution.option!.modelCode)} · {cfgLabel(resolution.option!.configuration)}
            </div>
            <div className="text-blue-900 text-xs">
              Pacchetto: <strong>{resolution.option!.mono_included.toLocaleString("it-IT")} B/N</strong> + <strong>{resolution.option!.color_included.toLocaleString("it-IT")} colore</strong>
            </div>
            <div className="flex items-center gap-3 text-base font-semibold mt-1">
              <span>Canone: € {resolution.option!.monthly_fee.toFixed(2)}/mese</span>
              <Badge variant="outline" className="text-[11px]">prov. € {resolution.option!.vendor_compensation.toFixed(2)}</Badge>
            </div>
            <Button size="sm" variant="ghost" className="mt-1 h-7 text-xs" onClick={() => setOverride(null)}>
              Annulla scelta alternativa
            </Button>
          </div>
        )}

        {resolution?.kind === "upgrade" && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm space-y-2">
            <div className="flex items-center gap-2 font-medium text-amber-900">
              <AlertTriangle className="w-4 h-4" />
              La multifunzione attuale <strong>non è più idonea</strong> per questo volume
            </div>
            <p className="text-xs text-amber-800">
              Il modello {modelLabel(preventivo.recommended_model_code)} non ha un pacchetto in listino che copra <strong>{mono.toLocaleString("it-IT")} B/N</strong>{color > 0 && <> + <strong>{color.toLocaleString("it-IT")} colore</strong></>}.
            </p>
            {resolution.alternatives.length === 0 ? (
              <p className="text-xs text-amber-800 italic">
                Nessuna alternativa disponibile in listino. Riduci le copie o contatta l'amministratore.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-amber-900">Alternative consigliate:</p>
                {resolution.alternatives.map((alt) => (
                  <button
                    key={alt.rate.id}
                    type="button"
                    onClick={() => setOverride(alt)}
                    className="w-full text-left rounded-md border border-amber-200 bg-white hover:bg-amber-100/40 p-2.5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm">{modelLabel(alt.modelCode)}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {cfgLabel(alt.configuration)} · {alt.mono_included.toLocaleString("it-IT")} B/N + {alt.color_included.toLocaleString("it-IT")} colore inclusi
                        </div>
                      </div>
                      <div className="text-right whitespace-nowrap">
                        <div className="text-base font-bold">€ {alt.monthly_fee.toFixed(2)}<span className="text-[10px] font-normal">/mese</span></div>
                        <div className="text-[10px] text-muted-foreground">prov. € {alt.vendor_compensation.toFixed(2)}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          <Label>Note interne</Label>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button
            onClick={handleSaveClick}
            disabled={update.isPending || !resolution?.option}
          >
            {update.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
            Salva
          </Button>
        </DialogFooter>
      </DialogContent>
      {/* Conferma con riepilogo "prima → dopo" */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Confermi le modifiche?</AlertDialogTitle>
            <AlertDialogDescription>
              Verifica le differenze prima di aggiornare il preventivo {preventivo.numero}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {diff && (
            <div className="space-y-2">
              <div className="rounded-md border divide-y text-sm">
                {diff.rows.map((r) => (
                  <div
                    key={r.label}
                    className={`grid grid-cols-[140px_1fr] gap-2 px-3 py-2 ${
                      r.changed ? "bg-amber-50" : ""
                    }`}
                  >
                    <div className="text-xs text-muted-foreground self-center">{r.label}</div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={r.changed ? "line-through text-muted-foreground" : ""}>
                        {r.before}
                      </span>
                      {r.changed && (
                        <>
                          <ArrowRight className="w-3.5 h-3.5 text-amber-700" />
                          <strong className="text-amber-900">{r.after}</strong>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {diff.feeDelta !== 0 && (
                <div
                  className={`rounded-md border px-3 py-2 text-sm flex items-center gap-2 ${
                    diff.feeDelta > 0
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-emerald-200 bg-emerald-50 text-emerald-900"
                  }`}
                >
                  <ArrowDown
                    className={`w-4 h-4 ${diff.feeDelta > 0 ? "rotate-180" : ""}`}
                  />
                  <span>
                    Variazione canone:{" "}
                    <strong>
                      {diff.feeDelta > 0 ? "+" : ""}€ {diff.feeDelta.toFixed(2)}/mese
                    </strong>
                  </span>
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">
                La modifica verrà registrata nello storico del preventivo.
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={update.isPending}>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleSave();
              }}
              disabled={update.isPending}
            >
              {update.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              Conferma e salva
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}