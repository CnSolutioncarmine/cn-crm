import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useModelSpecHistory } from "@/hooks/useModelSpecHistory";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Plus, Pencil, Trash2, History } from "lucide-react";

const ACTION_CONFIG = {
  created: { label: "Creata", icon: Plus, color: "bg-green-500/10 text-green-700 border-green-500/30" },
  updated: { label: "Modificata", icon: Pencil, color: "bg-blue-500/10 text-blue-700 border-blue-500/30" },
  deleted: { label: "Eliminata", icon: Trash2, color: "bg-destructive/10 text-destructive border-destructive/30" },
};

interface Props {
  modelId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ModelSpecsHistoryDialog({ modelId, open, onOpenChange }: Props) {
  const { data: history = [], isLoading } = useModelSpecHistory(open ? modelId : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="w-5 h-5" /> Storico Modifiche Specifiche
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] pr-3">
          {isLoading ? (
            <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : history.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <History className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Nessuna modifica registrata</p>
            </div>
          ) : (
            <div className="relative">
              <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />
              <div className="space-y-4">
                {history.map(entry => {
                  const config = ACTION_CONFIG[entry.action as keyof typeof ACTION_CONFIG] || ACTION_CONFIG.updated;
                  const Icon = config.icon;
                  return (
                    <div key={entry.id} className="relative pl-10">
                      <div className="absolute left-2.5 top-1 h-3 w-3 rounded-full bg-background border-2 border-muted-foreground/30" />
                      <div className="bg-muted/30 rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge variant="outline" className={config.color + " text-xs"}>
                            <Icon className="w-3 h-3 mr-1" /> {config.label}
                          </Badge>
                          {entry.spec_group && <Badge variant="outline" className="text-xs">{entry.spec_group}</Badge>}
                          <span className="text-xs text-muted-foreground ml-auto">
                            {format(new Date(entry.created_at), "d MMM yyyy HH:mm", { locale: it })}
                          </span>
                        </div>
                        <p className="text-sm font-medium">{entry.spec_key}</p>
                        {entry.action === "updated" && (
                          <div className="flex items-center gap-2 text-xs mt-1">
                            <span className="text-muted-foreground line-through">{entry.old_value || "(vuoto)"}</span>
                            <span>→</span>
                            <span className="font-medium">{entry.new_value || "(vuoto)"}</span>
                          </div>
                        )}
                        {entry.action === "created" && entry.new_value && (
                          <p className="text-xs text-muted-foreground mt-1">Valore: {entry.new_value}</p>
                        )}
                        {entry.action === "deleted" && entry.old_value && (
                          <p className="text-xs text-muted-foreground mt-1">Valore rimosso: {entry.old_value}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
