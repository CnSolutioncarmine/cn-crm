import { useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { useCancelIntervention } from "@/hooks/useInterventionSession";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";
import { toast } from "sonner";

interface StaleSessionBannerProps {
  sessionId: string;
  ticketId: string;
  startedAt: string;
}

/**
 * Mostrato quando una sessione di intervento risulta aperta da > 12h.
 * Tipicamente accade se una chiusura precedente è fallita silenziosamente.
 * Permette al tecnico di annullare la sessione fantasma e ripartire pulito.
 */
export function StaleSessionBanner({ sessionId, ticketId, startedAt }: StaleSessionBannerProps) {
  const cancelMutation = useCancelIntervention();
  const [open, setOpen] = useState(false);

  const startedDate = new Date(startedAt);
  const hoursOpen = Math.floor((Date.now() - startedDate.getTime()) / 3_600_000);

  // Log detection only once per session id
  useEffect(() => {
    if (hoursOpen < 12) return;
    logTecnicoEvent({
      event_name: "session_stale_detected",
      event_category: "session",
      metadata: { session_id: sessionId, ticket_id: ticketId, hours_open: hoursOpen },
    });
  }, [sessionId, ticketId, hoursOpen]);

  if (hoursOpen < 12) return null;

  const handleConfirm = async () => {
    try {
      await cancelMutation.mutateAsync({
        session_id: sessionId,
        reason: "Avviato per errore - sessione fantasma rilevata",
        revertTicketStatus: true,
      });
      toast.success("Sessione annullata. Puoi ripartire pulito.");
      logTecnicoEvent({
        event_name: "session_stale_cancelled",
        event_category: "session",
        metadata: { session_id: sessionId, hours_open: hoursOpen },
      });
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.message || "Errore durante l'annullamento");
    }
  };

  return (
    <>
      <div className="rounded-lg border-2 border-destructive/50 bg-destructive/5 p-3 space-y-2">
        <div className="flex items-start gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-destructive">
              Sessione aperta da {hoursOpen}h
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Probabilmente una chiusura precedente non è andata a buon fine.
              Annulla questa sessione fantasma per ripartire correttamente.
            </p>
          </div>
        </div>
        <Button
          variant="destructive"
          size="sm"
          className="w-full"
          onClick={() => setOpen(true)}
          disabled={cancelMutation.isPending}
        >
          {cancelMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Annulla sessione fantasma
        </Button>
      </div>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annullare la sessione fantasma?</AlertDialogTitle>
            <AlertDialogDescription>
              La sessione risulta aperta da {hoursOpen}h e verrà cancellata
              definitivamente. Il ticket tornerà allo stato precedente. Potrai
              riavviare l&apos;intervento normalmente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              disabled={cancelMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Conferma annullamento
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}