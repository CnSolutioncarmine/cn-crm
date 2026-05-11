import { MapPin, Clock, Navigation, X, Play } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { TechnicianTicket } from "@/hooks/useTechnicianTickets";

interface ProximityAlertDialogProps {
  open: boolean;
  ticket: TechnicianTicket | null;
  distance: number;
  clientAddress: string;
  onConfirm: () => void;
  onDismiss: () => void;
  onViewTicket: () => void;
}

export function ProximityAlertDialog({
  open,
  ticket,
  distance,
  clientAddress,
  onConfirm,
  onDismiss,
  onViewTicket,
}: ProximityAlertDialogProps) {
  if (!ticket) return null;

  const formatDistance = (meters: number) => {
    if (meters < 1000) {
      return `${meters} m`;
    }
    return `${(meters / 1000).toFixed(1)} km`;
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onDismiss()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <div className="h-10 w-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <Navigation className="h-5 w-5 text-green-600 dark:text-green-400" />
            </div>
            <span>Sei arrivato?</span>
          </DialogTitle>
          <DialogDescription className="text-left pt-2">
            Sembra che tu sia vicino al cliente. Vuoi iniziare l'intervento?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Client info */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <div className="font-medium text-base line-clamp-2">
              {ticket.subject}
            </div>
            
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <div className="font-medium text-foreground">
                  {ticket.client?.company_name}
                </div>
                <div className="line-clamp-2">{clientAddress}</div>
              </div>
            </div>

            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1.5 text-green-600 dark:text-green-400 font-medium">
                <Navigation className="h-4 w-4" />
                <span>{formatDistance(distance)}</span>
              </div>
              {ticket.priority && (
                <div className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" />
                  <span className="capitalize">{ticket.priority}</span>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <Button 
              onClick={onConfirm} 
              className="w-full h-12 text-base bg-green-600 hover:bg-green-700"
            >
              <Play className="h-5 w-5 mr-2" />
              Inizia Intervento
            </Button>
            
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={onViewTicket}
                className="flex-1"
              >
                Vedi dettagli
              </Button>
              <Button 
                variant="ghost" 
                onClick={onDismiss}
                className="flex-1"
              >
                <X className="h-4 w-4 mr-1" />
                Non ora
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
