import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, X, Search, Link2 } from "lucide-react";
import { usePartCompatibilities, useAddPartCompatibility, useRemovePartCompatibility } from "@/hooks/usePartCompatibility";
import { useMachineModels } from "@/hooks/useMachineModels";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partId: string;
  partDescription: string;
  companyId: string;
  currentModelId: string;
}

export function PartCompatibilityDialog({ open, onOpenChange, partId, partDescription, companyId, currentModelId }: Props) {
  const { data: compatibilities = [], isLoading } = usePartCompatibilities(open ? partId : null);
  const { data: models = [] } = useMachineModels();
  const addCompat = useAddPartCompatibility();
  const removeCompat = useRemovePartCompatibility();
  const [search, setSearch] = useState("");

  const compatibleIds = useMemo(() => new Set(compatibilities.map(c => c.compatible_model_id)), [compatibilities]);

  const availableModels = useMemo(() => {
    return models.filter(m =>
      m.id !== currentModelId &&
      !compatibleIds.has(m.id) &&
      (search === "" ||
        m.brand.toLowerCase().includes(search.toLowerCase()) ||
        m.model.toLowerCase().includes(search.toLowerCase()))
    );
  }, [models, currentModelId, compatibleIds, search]);

  const compatibleModels = useMemo(() => {
    return compatibilities.map(c => ({
      ...c,
      model: models.find(m => m.id === c.compatible_model_id),
    }));
  }, [compatibilities, models]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-5 h-5" /> Compatibilità Cross-Model
          </DialogTitle>
          <p className="text-sm text-muted-foreground">{partDescription}</p>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : (
          <div className="space-y-4">
            {/* Current compatibilities */}
            {compatibleModels.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Modelli compatibili</label>
                <div className="flex flex-wrap gap-2">
                  {compatibleModels.map(c => (
                    <Badge key={c.id} variant="secondary" className="gap-1 pr-1">
                      {c.model ? `${c.model.brand} ${c.model.model}` : "Modello sconosciuto"}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 ml-1 hover:bg-destructive/20"
                        onClick={() => removeCompat.mutate({ id: c.id, partId })}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Add new */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Aggiungi modello compatibile</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Cerca modello..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
              <ScrollArea className="max-h-48">
                <div className="space-y-1">
                  {availableModels.slice(0, 20).map(m => (
                    <button
                      key={m.id}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-muted text-sm text-left"
                      onClick={() => addCompat.mutate({ part_id: partId, compatible_model_id: m.id, company_id: companyId })}
                    >
                      <span>{m.brand} {m.model}</span>
                      <Plus className="w-4 h-4 text-muted-foreground" />
                    </button>
                  ))}
                  {availableModels.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">Nessun modello disponibile</p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
