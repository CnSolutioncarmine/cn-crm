import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PauseCircle, PlayCircle, Loader2 } from "lucide-react";
import { usePauseSLA, useResumeSLA } from "@/hooks/useSLAPause";
import { toast } from "sonner";

interface SLAPauseButtonProps {
  ticketId: string;
  isPaused: boolean;
  pauseReason?: string | null;
}

export function SLAPauseButton({ ticketId, isPaused, pauseReason }: SLAPauseButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const pauseSLA = usePauseSLA();
  const resumeSLA = useResumeSLA();

  const handlePause = async () => {
    try {
      await pauseSLA.mutateAsync({ ticketId, reason: reason || undefined });
      setOpen(false);
      setReason("");
      toast.success("SLA messo in pausa");
    } catch {
      toast.error("Errore nella pausa SLA");
    }
  };

  const handleResume = async () => {
    try {
      await resumeSLA.mutateAsync({ ticketId });
      toast.success("SLA ripreso — le scadenze sono state ricalcolate");
    } catch {
      toast.error("Errore nel riprendere lo SLA");
    }
  };

  if (isPaused) {
    return (
      <div className="flex items-center gap-2">
        <div className="text-xs text-yellow-600 dark:text-yellow-400">
          ⏸ SLA in pausa{pauseReason ? `: ${pauseReason}` : ''}
        </div>
        <Button size="sm" variant="outline" onClick={handleResume} disabled={resumeSLA.isPending}>
          {resumeSLA.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <PlayCircle className="h-3 w-3 mr-1" />}
          Riprendi
        </Button>
      </div>
    );
  }

  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        <PauseCircle className="h-3 w-3 mr-1" />
        Pausa SLA
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Pausa SLA</DialogTitle>
          </DialogHeader>
          <div>
            <Label>Motivazione (opzionale)</Label>
            <Textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Es: in attesa di ricambi dal fornitore"
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Annulla</Button>
            <Button onClick={handlePause} disabled={pauseSLA.isPending}>
              {pauseSLA.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Metti in pausa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
