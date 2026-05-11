import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Plus, X, GitCompareArrows } from "lucide-react";
import { useMachineModels } from "@/hooks/useMachineModels";
import { useModelSpecs } from "@/hooks/useModelSpecs";
import { cn } from "@/lib/utils";

function SpecsColumn({ modelId }: { modelId: string }) {
  const { data: specs = [] } = useModelSpecs(modelId);
  return { specs };
}

export default function ModelliConfronto() {
  const navigate = useNavigate();
  const { data: models = [] } = useMachineModels();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const addModel = (id: string) => {
    if (selectedIds.length < 3 && !selectedIds.includes(id)) {
      setSelectedIds(prev => [...prev, id]);
    }
  };

  const removeModel = (id: string) => {
    setSelectedIds(prev => prev.filter(i => i !== id));
  };

  // Load specs for all selected models
  const specs1 = useModelSpecs(selectedIds[0]);
  const specs2 = useModelSpecs(selectedIds[1]);
  const specs3 = useModelSpecs(selectedIds[2]);

  const allSpecs = [specs1.data || [], specs2.data || [], specs3.data || []].slice(0, selectedIds.length);

  // Build unified group/key structure
  const comparison = useMemo(() => {
    const groupMap = new Map<string, Map<string, string[]>>();

    allSpecs.forEach((specs, colIdx) => {
      specs.forEach(s => {
        if (!groupMap.has(s.spec_group)) groupMap.set(s.spec_group, new Map());
        const keyMap = groupMap.get(s.spec_group)!;
        if (!keyMap.has(s.spec_key)) keyMap.set(s.spec_key, new Array(selectedIds.length).fill(""));
        keyMap.get(s.spec_key)![colIdx] = s.spec_value;
      });
    });

    return groupMap;
  }, [allSpecs, selectedIds.length]);

  const selectedModels = selectedIds.map(id => models.find(m => m.id === id)).filter(Boolean);

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => navigate("/modelli")} className="rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <GitCompareArrows className="w-6 h-6" /> Confronto Modelli
          </h1>
          <p className="text-sm text-muted-foreground">Confronta fino a 3 modelli side-by-side</p>
        </div>
      </div>

      {/* Model selectors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map(idx => (
          <Card key={idx} className={cn("border-dashed", idx < selectedIds.length && "border-solid")}>
            <CardContent className="p-4">
              {idx < selectedIds.length ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{selectedModels[idx]?.brand} {selectedModels[idx]?.model}</p>
                    <p className="text-xs text-muted-foreground">{selectedModels[idx]?.full_name}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeModel(selectedIds[idx])}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <Select onValueChange={addModel}>
                  <SelectTrigger>
                    <SelectValue placeholder={`Seleziona modello ${idx + 1}...`} />
                  </SelectTrigger>
                  <SelectContent>
                    {models.filter(m => !selectedIds.includes(m.id)).map(m => (
                      <SelectItem key={m.id} value={m.id}>{m.brand} {m.model}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Comparison table */}
      {selectedIds.length >= 2 && (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left p-3 font-medium w-48">Specifica</th>
                  {selectedModels.map(m => (
                    <th key={m!.id} className="text-left p-3 font-medium">{m!.brand} {m!.model}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from(comparison.entries()).map(([group, keyMap]) => (
                  <>
                    <tr key={`group-${group}`} className="bg-muted/20">
                      <td colSpan={selectedIds.length + 1} className="p-2 px-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">
                        {group}
                      </td>
                    </tr>
                    {Array.from(keyMap.entries()).map(([key, values]) => {
                      const allSame = values.every(v => v === values[0]);
                      return (
                        <tr key={`${group}-${key}`} className="border-b hover:bg-muted/10">
                          <td className="p-2 px-3 text-muted-foreground">{key}</td>
                          {values.map((val, i) => (
                            <td key={i} className={cn("p-2 px-3", !allSame && val && "font-medium text-primary")}>
                              {val || <span className="text-muted-foreground/40">—</span>}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </>
                ))}
              </tbody>
            </table>
            {comparison.size === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <p>Nessuna specifica da confrontare</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {selectedIds.length < 2 && (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center">
            <GitCompareArrows className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-1">Seleziona almeno 2 modelli</h3>
            <p className="text-sm text-muted-foreground">per visualizzare il confronto delle specifiche tecniche</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
