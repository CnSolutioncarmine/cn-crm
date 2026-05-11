import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ArrowLeft, ArrowRight, FileText, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { InterventionPhotoUpload } from "./InterventionPhotoUpload";
import { useRegisterPaperIntervention } from "@/hooks/useInterventionSession";

interface PaperInterventionWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  defaultInterventionType?: string;
  defaultContractId?: string | null;
  defaultVehicleId?: string | null;
  onCompleted?: () => void;
}

function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PaperInterventionWizard({
  open,
  onOpenChange,
  ticketId,
  defaultInterventionType,
  defaultContractId,
  defaultVehicleId,
  onCompleted,
}: PaperInterventionWizardProps) {
  const register = useRegisterPaperIntervention();
  const [step, setStep] = useState(1);

  // Defaults: today, started 1h ago, ended now
  const now = new Date();
  const defaultStart = new Date(now.getTime() - 60 * 60 * 1000);

  const [startedAt, setStartedAt] = useState(toLocalInputValue(defaultStart));
  const [endedAt, setEndedAt] = useState(toLocalInputValue(now));
  const [distanceKm, setDistanceKm] = useState<string>("0");
  const [interventionType, setInterventionType] = useState<'on_site' | 'laboratory' | 'remote'>(
    (defaultInterventionType as any) || 'on_site'
  );
  const [notes, setNotes] = useState("");
  const [signerName, setSignerName] = useState("");
  const [signatureConfirmed, setSignatureConfirmed] = useState(false);
  const [paperPhotos, setPaperPhotos] = useState<string[]>([]);
  const [isBillable, setIsBillable] = useState(true);

  const durationHours = useMemo(() => {
    const s = new Date(startedAt).getTime();
    const e = new Date(endedAt).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 0;
    return Math.round(((e - s) / 3600000) * 100) / 100;
  }, [startedAt, endedAt]);

  const realDateLabel = useMemo(() => {
    try {
      return new Date(startedAt).toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' });
    } catch { return ''; }
  }, [startedAt]);

  const step1Valid = durationHours > 0 && new Date(endedAt) <= new Date();
  const step2Valid = Number(distanceKm) >= 0 && !!interventionType;
  const step3Valid = notes.trim().length >= 80;
  const step4Valid = paperPhotos.length >= 1 && signerName.trim().length >= 2 && signatureConfirmed;

  const reset = () => {
    setStep(1);
    setNotes("");
    setSignerName("");
    setSignatureConfirmed(false);
    setPaperPhotos([]);
  };

  const handleSubmit = async () => {
    try {
      await register.mutateAsync({
        ticket_id: ticketId,
        started_at: new Date(startedAt).toISOString(),
        ended_at: new Date(endedAt).toISOString(),
        distance_km: Number(distanceKm) || 0,
        intervention_type: interventionType,
        notes: notes.trim(),
        signer_name: signerName.trim(),
        paper_photos: paperPhotos,
        is_billable: isBillable,
        contract_id: defaultContractId ?? null,
        vehicle_id: defaultVehicleId ?? null,
      });
      reset();
      onOpenChange(false);
      onCompleted?.();
    } catch {
      // toast handled in hook
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-amber-600" />
            Registra intervento cartaceo
          </DialogTitle>
          <DialogDescription>
            Step {step} di 4 — Stai registrando un intervento già svolto fisicamente.
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="text-xs">
            Modalità a posteriori: nessun timer, geofencing o validazione AI.
            L'intervento sarà tracciato come "chiuso offline" nei report.
          </AlertDescription>
        </Alert>

        {/* STEP 1 — Quando */}
        {step === 1 && (
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="started_at">Data e ora inizio reale</Label>
              <Input
                id="started_at"
                type="datetime-local"
                value={startedAt}
                max={toLocalInputValue(new Date())}
                onChange={(e) => setStartedAt(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ended_at">Data e ora fine reale</Label>
              <Input
                id="ended_at"
                type="datetime-local"
                value={endedAt}
                max={toLocalInputValue(new Date())}
                onChange={(e) => setEndedAt(e.target.value)}
              />
            </div>
            <div className="rounded-md bg-muted p-3 text-sm">
              Durata calcolata: <strong>{durationHours} ore</strong>
              {durationHours > 24 && (
                <p className="mt-1 text-xs text-amber-600">⚠ Durata superiore a 24h, conferma che sia corretta.</p>
              )}
            </div>
          </div>
        )}

        {/* STEP 2 — Dove e quanto */}
        {step === 2 && (
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="intervention_type">Tipo intervento</Label>
              <Select value={interventionType} onValueChange={(v) => setInterventionType(v as any)}>
                <SelectTrigger id="intervention_type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_site">On-site (presso cliente)</SelectItem>
                  <SelectItem value="laboratory">Laboratorio</SelectItem>
                  <SelectItem value="remote">Da remoto</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="distance_km">Km percorsi (andata + ritorno)</Label>
              <Input
                id="distance_km"
                type="number"
                min={0}
                max={1000}
                step="0.1"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
              />
              <p className="mt-1 text-xs text-muted-foreground">0 se intervento remoto/laboratorio.</p>
            </div>
            <div className="flex items-start gap-2 rounded-md border p-3">
              <Checkbox id="billable" checked={isBillable} onCheckedChange={(c) => setIsBillable(!!c)} />
              <div>
                <Label htmlFor="billable" className="cursor-pointer">Intervento fatturabile</Label>
                <p className="text-xs text-muted-foreground">Disattiva se cortesia o garanzia.</p>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 — Esito */}
        {step === 3 && (
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="notes">Resoconto intervento (min. 80 caratteri)</Label>
              <Textarea
                id="notes"
                rows={6}
                placeholder="Descrivi: problema riscontrato, lavoro svolto, ricambi usati, esito finale..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <p className={`mt-1 text-xs ${notes.trim().length < 80 ? 'text-destructive' : 'text-muted-foreground'}`}>
                {notes.trim().length} / 80 caratteri minimi
              </p>
            </div>
          </div>
        )}

        {/* STEP 4 — Prova cartacea */}
        {step === 4 && (
          <div className="space-y-4 py-2">
            <div>
              <Label>Foto rapportino firmato (1-5)</Label>
              <div className="mt-2">
                <InterventionPhotoUpload
                  ticketId={ticketId}
                  interventionType={interventionType}
                  photos={paperPhotos}
                  onPhotosChange={setPaperPhotos}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="signer">Nome cliente firmatario</Label>
              <Input
                id="signer"
                placeholder="Nome e cognome"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
              />
            </div>
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950/30">
              <Checkbox
                id="sig_conf"
                checked={signatureConfirmed}
                onCheckedChange={(c) => setSignatureConfirmed(!!c)}
              />
              <Label htmlFor="sig_conf" className="cursor-pointer text-sm leading-snug">
                Confermo che il cliente <strong>{signerName || "(nome)"}</strong> ha firmato il rapportino
                cartaceo allegato in data {realDateLabel}.
              </Label>
            </div>
          </div>
        )}

        <DialogFooter className="flex-row justify-between gap-2">
          <Button
            variant="outline"
            onClick={() => (step === 1 ? onOpenChange(false) : setStep(step - 1))}
            disabled={register.isPending}
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            {step === 1 ? "Annulla" : "Indietro"}
          </Button>

          {step < 4 ? (
            <Button
              onClick={() => setStep(step + 1)}
              disabled={
                (step === 1 && !step1Valid) ||
                (step === 2 && !step2Valid) ||
                (step === 3 && !step3Valid)
              }
            >
              Avanti
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={!step4Valid || register.isPending}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {register.isPending ? (
                <><Loader2 className="mr-1 h-4 w-4 animate-spin" />Registrazione...</>
              ) : (
                <><CheckCircle2 className="mr-1 h-4 w-4" />Registra intervento</>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}