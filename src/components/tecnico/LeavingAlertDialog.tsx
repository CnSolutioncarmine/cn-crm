import { LogOut, ArrowRight, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

interface LeavingAlertDialogProps {
  open: boolean;
  ticketSubject: string;
  clientName: string;
  distance: number;
  onGoToTicket: () => void;
  onDismiss: () => void;
}

export function LeavingAlertDialog({
  open,
  ticketSubject,
  clientName,
  distance,
  onGoToTicket,
  onDismiss,
}: LeavingAlertDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <div className="h-10 w-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <LogOut className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <span>Ti stai allontanando</span>
          </AlertDialogTitle>
          <AlertDialogDescription className="text-left pt-2">
            Hai un intervento ancora aperto per <strong className="text-foreground">{clientName}</strong>. 
            Ricordati di chiudere il ticket prima di andare via.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
          <p className="font-medium line-clamp-2">{ticketSubject}</p>
          <p className="text-muted-foreground">Distanza: {distance} m</p>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={onDismiss}>
            <X className="h-4 w-4 mr-1" />
            Continuo dopo
          </AlertDialogCancel>
          <AlertDialogAction onClick={onGoToTicket} className="bg-amber-600 hover:bg-amber-700">
            <ArrowRight className="h-4 w-4 mr-1" />
            Vai alla chiusura
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
