import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, AlertTriangle } from "lucide-react";
import { useCancelIntervention } from "@/hooks/useInterventionSession";

interface CancelInterventionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  /**
   * Se true, l'avvio è recente (es. < 2 min): viene proposto come "Annulla avvio"
   * e il ticket torna automaticamente "aperto".
   */
  isStartCancellation?: boolean;
  onCancelled?: () => void;
}

const QUICK_REASONS = [
  "Avviato per errore",
  "Cliente non disponibile",
  "Materiale mancante",
  "Intervento rinviato",
  "Altro problema bloccante",
];

export function CancelInterventionDialog({
  open,
  onOpenChange,
  sessionId,
  isStartCancellation = false,
  onCancelled,
}: CancelInterventionDialogProps) {
  const [reason, setReason] = useState("");
  const cancelMutation = useCancelIntervention();

  const handleConfirm = async () => {
    const trimmed = reason.trim();
    if (trimmed.length < 3) return;
    try {
      await cancelMutation.mutateAsync({
        session_id: sessionId,
        reason: trimmed,
        revertTicketStatus: isStartCancellation,
      });
      setReason("");
      onOpenChange(false);
      onCancelled?.();
    } catch {
      // toast gestito nell'hook
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!cancelMutation.isPending) onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            {isStartCancellation ? "Annulla avvio intervento" : "Annulla intervento"}
          </DialogTitle>
          <DialogDescription>
            {isStartCancellation
              ? "Confermi di voler annullare l'avvio? Il ticket tornerà nello stato 'aperto'."
              : "Indica il motivo dell'annullamento. Verrà registrato nello storico dell'intervento."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className="rounded-full border bg-muted/50 hover:bg-muted px-2.5 py-1 text-xs transition-colors"
              >
                {r}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">
              Motivo <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="cancel-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Spiega brevemente perché stai annullando…"
              rows={3}
              maxLength={500}
              autoFocus
            />
            <p className="text-[10px] text-muted-foreground">
              {reason.trim().length}/500 caratteri (min 3)
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={cancelMutation.isPending}
          >
            Indietro
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={reason.trim().length < 3 || cancelMutation.isPending}
          >
            {cancelMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Conferma annullamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
