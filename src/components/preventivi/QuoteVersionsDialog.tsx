import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuoteVersions, type QuoteVersion } from "@/hooks/useRentalQuoteActions";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { History, ChevronRight } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quoteId: string | null;
  currentVersion?: number;
}

export function QuoteVersionsDialog({ open, onOpenChange, quoteId, currentVersion }: Props) {
  const { data: versions = [], isLoading } = useQuoteVersions(quoteId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Storico Versioni
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh]">
          {isLoading && <p className="text-muted-foreground text-sm p-4">Caricamento...</p>}
          {versions.length === 0 && !isLoading && (
            <p className="text-muted-foreground text-sm p-4 text-center">Nessuna versione precedente salvata.</p>
          )}
          <div className="space-y-3 p-1">
            {versions.map((v) => {
              const snap = v.snapshot_data as any;
              const isCurrent = v.version_number === currentVersion;
              return (
                <div key={v.id} className={`p-4 rounded-xl border transition-all ${isCurrent ? "border-primary bg-primary/5" : "border-border bg-card hover:border-muted-foreground/30"}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={isCurrent ? "default" : "secondary"} className="font-mono">
                        v{v.version_number}
                      </Badge>
                      {isCurrent && <Badge variant="outline" className="text-xs">Corrente</Badge>}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(v.created_at), "dd MMM yyyy HH:mm", { locale: it })}
                    </span>
                  </div>
                  {v.change_summary && (
                    <p className="text-sm text-foreground mb-2">{v.change_summary}</p>
                  )}
                  <div className="text-xs text-muted-foreground space-y-1">
                    <div className="flex items-center gap-1">
                      <ChevronRight className="h-3 w-3" />
                      <span>Canone: €{Number(snap?.monthly_fee || 0).toFixed(2)}/mese</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <ChevronRight className="h-3 w-3" />
                      <span>Durata: {snap?.duration_months || 0} mesi</span>
                    </div>
                    {v.snapshot_items && (
                      <div className="flex items-center gap-1">
                        <ChevronRight className="h-3 w-3" />
                        <span>{(v.snapshot_items as any[]).length} prodotti</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
