import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useDottorePreventivoHistory } from "@/hooks/dottore/useDottorePreventivi";
import { History, Loader2 } from "lucide-react";

interface Props {
  preventivoId: string | null;
  numero?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FIELD_LABEL: Record<string, string> = {
  status: "Stato",
  monthly_fee: "Canone",
  duration_months: "Durata",
  copy_package_mono: "Pacchetto B/N",
  copy_package_color: "Pacchetto colore",
  configuration: "Configurazione",
  recommended_model_code: "Modello",
  notes: "Note",
  perdita_reason: "Motivo perdita",
};

function formatVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function PreventivoHistoryDialog({ preventivoId, numero, open, onOpenChange }: Props) {
  const { data: history = [], isLoading } = useDottorePreventivoHistory(preventivoId ?? undefined);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="w-4 h-4" /> Storico modifiche {numero}
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[65vh] pr-3">
          {isLoading && <Loader2 className="w-5 h-5 animate-spin mx-auto my-6" />}
          {!isLoading && history.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">Nessuna modifica registrata.</p>
          )}
          <div className="space-y-3">
            {history.map((h) => (
              <div key={h.id} className="border rounded-md p-3 text-sm">
                <div className="flex items-center justify-between mb-2">
                  <Badge variant="outline">{h.change_type}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {new Date(h.created_at).toLocaleString("it-IT")}
                  </span>
                </div>
                <div className="space-y-1">
                  {Object.entries(h.diff).map(([field, change]) => (
                    <div key={field} className="text-xs">
                      <span className="font-medium">{FIELD_LABEL[field] ?? field}:</span>{" "}
                      <span className="text-muted-foreground line-through">{formatVal(change.from)}</span>
                      {" → "}
                      <span className="text-foreground font-medium">{formatVal(change.to)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}