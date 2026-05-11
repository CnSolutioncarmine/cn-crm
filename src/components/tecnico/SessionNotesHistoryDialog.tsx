import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, RotateCcw, User } from "lucide-react";
import { useSessionNotesHistory, useUpdateSessionNotes } from "@/hooks/useInterventionSession";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

interface Props {
  sessionId: string;
  onRollback?: (notes: string) => void;
}

export function SessionNotesHistoryDialog({ sessionId, onRollback }: Props) {
  const [open, setOpen] = useState(false);
  const { data: history, isLoading } = useSessionNotesHistory(open ? sessionId : undefined);
  const updateNotes = useUpdateSessionNotes();
  const { toast } = useToast();

  const handleRollback = async (notes: string | null) => {
    if (!notes) return;
    if (!confirm("Ripristinare questa versione delle note?")) return;
    try {
      await updateNotes.mutateAsync({ sessionId, notes });
      onRollback?.(notes);
      toast({ title: "Versione ripristinata" });
      setOpen(false);
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 h-8 px-2">
          <History className="h-3.5 w-3.5" />
          <span className="text-xs">Cronologia</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-4 w-4" /> Cronologia note
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[65vh] pr-3">
          {isLoading && <p className="text-sm text-muted-foreground">Caricamento...</p>}
          {!isLoading && (!history || history.length === 0) && (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nessuna modifica registrata.
            </p>
          )}
          <div className="space-y-3">
            {history?.map((entry) => {
              const author = [entry.employee?.first_name, entry.employee?.last_name]
                .filter(Boolean)
                .join(" ") || "—";
              return (
                <div key={entry.id} className="border rounded-lg p-3 bg-muted/30">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <User className="h-3 w-3" />
                      <span className="font-medium text-foreground">{author}</span>
                      <span>·</span>
                      <span>
                        {format(new Date(entry.created_at), "dd MMM yyyy HH:mm", { locale: it })}
                      </span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs gap-1"
                      onClick={() => handleRollback(entry.previous_notes)}
                      disabled={!entry.previous_notes || updateNotes.isPending}
                      title="Ripristina la versione precedente"
                    >
                      <RotateCcw className="h-3 w-3" /> Rollback
                    </Button>
                  </div>
                  <div className="text-xs whitespace-pre-wrap bg-background border rounded p-2 max-h-40 overflow-auto">
                    {entry.notes || <em className="text-muted-foreground">vuoto</em>}
                  </div>
                  {entry.previous_notes && (
                    <details className="mt-2">
                      <summary className="text-[11px] text-muted-foreground cursor-pointer">
                        Versione precedente
                      </summary>
                      <div className="text-xs whitespace-pre-wrap bg-background border rounded p-2 mt-1 max-h-32 overflow-auto opacity-70">
                        {entry.previous_notes}
                      </div>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
