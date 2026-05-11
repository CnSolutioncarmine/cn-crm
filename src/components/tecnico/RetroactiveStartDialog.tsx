import { Clock, Play } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface RetroactiveStartDialogProps {
  open: boolean;
  arrivalTimestamp: number; // ms epoch
  clientName: string;
  onUseArrivalTime: () => void;
  onUseNow: () => void;
  onCancel: () => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function RetroactiveStartDialog({
  open,
  arrivalTimestamp,
  clientName,
  onUseArrivalTime,
  onUseNow,
  onCancel,
}: RetroactiveStartDialogProps) {
  const minutesAgo = Math.max(0, Math.floor((Date.now() - arrivalTimestamp) / 60000));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Quando hai iniziato?
          </DialogTitle>
          <DialogDescription className="text-left pt-1">
            Risulti presso <span className="font-medium text-foreground">{clientName}</span>{" "}
            dalle <span className="font-medium text-foreground">{formatTime(arrivalTimestamp)}</span>{" "}
            ({minutesAgo} min fa).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          <Button
            onClick={onUseArrivalTime}
            className="w-full h-12 justify-start text-left"
          >
            <Clock className="h-5 w-5 mr-2 shrink-0" />
            <div className="flex flex-col items-start">
              <span className="text-sm font-medium">Usa orario di arrivo ({formatTime(arrivalTimestamp)})</span>
              <span className="text-xs opacity-90 font-normal">Recupera i {minutesAgo} min sul posto</span>
            </div>
          </Button>

          <Button
            variant="outline"
            onClick={onUseNow}
            className="w-full h-12 justify-start text-left"
          >
            <Play className="h-5 w-5 mr-2 shrink-0" />
            <div className="flex flex-col items-start">
              <span className="text-sm font-medium">Usa orario corrente</span>
              <span className="text-xs text-muted-foreground font-normal">L'intervento parte adesso</span>
            </div>
          </Button>

          <Button variant="ghost" onClick={onCancel} className="w-full">
            Annulla
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}