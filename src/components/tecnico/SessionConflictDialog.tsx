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
import { AlertTriangle, Trash2, RefreshCcw } from "lucide-react";

interface SessionConflictDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Descrizione leggibile del conflitto rilevato */
  conflictReason: string;
  /** Riferimento al ticket della sessione locale, se nota */
  localTicketSubject?: string | null;
  /** Quando l'utente conferma di scartare la cache locale e ripartire dal server */
  onDiscardLocal: () => void;
  /** Quando l'utente vuole mantenere la cache locale (es. resume offline session) */
  onKeepLocal: () => void;
}

/**
 * Dialog mostrato quando la cache di sessione attiva sul dispositivo
 * diverge dallo stato del server (es. sessione locale orfana, doppia
 * sessione, stato chiuso solo lato server). L'utente sceglie la fonte di
 * verità per evitare incoerenze nei dati.
 */
export function SessionConflictDialog({
  open,
  onOpenChange,
  conflictReason,
  localTicketSubject,
  onDiscardLocal,
  onKeepLocal,
}: SessionConflictDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Conflitto sessione rilevato
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <span className="block">{conflictReason}</span>
            {localTicketSubject && (
              <span className="block text-xs bg-muted/40 rounded px-2 py-1">
                Sessione locale: <strong>{localTicketSubject}</strong>
              </span>
            )}
            <span className="block text-xs text-muted-foreground">
              Scegli quale stato mantenere per evitare incoerenze.
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col sm:flex-row gap-2">
          <AlertDialogCancel onClick={onKeepLocal} className="gap-1.5">
            <RefreshCcw className="h-3.5 w-3.5" />
            Mantieni locale
          </AlertDialogCancel>
          <AlertDialogAction onClick={onDiscardLocal} className="gap-1.5">
            <Trash2 className="h-3.5 w-3.5" />
            Usa stato server
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
