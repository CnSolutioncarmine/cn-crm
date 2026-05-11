import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EPPModel } from "../types/epp";
import { useCalculatorSettings } from "@/hooks/useCalculatorSettings";
import { cn } from "@/lib/utils";
import { Printer, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";

interface ModelSelectorProps {
  selectedModelId: string;
  onSelect: (model: EPPModel) => void;
}

export function ModelSelector({ selectedModelId, onSelect }: ModelSelectorProps) {
  const { eppModels } = useCalculatorSettings();
  const [search, setSearch] = useState("");
  
  const filteredModels = useMemo(() => eppModels.filter(model => 
    model.model.toLowerCase().includes(search.toLowerCase()) ||
    model.id.toLowerCase().includes(search.toLowerCase())
  ), [eppModels, search]);
  
  const monoModels = filteredModels.filter(m => m.category === "mono");
  const colorModels = filteredModels.filter(m => m.category === "color");

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Seleziona il modello stampante</h2>
        <p className="text-muted-foreground">
          Scegli il modello Epson per cui calcolare il contratto EPP
        </p>
      </div>

      <div className="max-w-md mx-auto">
        <Input
          placeholder="Cerca modello..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full"
        />
      </div>

      {monoModels.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
            <Badge variant="secondary">Mono</Badge>
            Stampanti Bianco e Nero
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {monoModels.map((model) => (
              <ModelCard
                key={model.id}
                model={model}
                isSelected={selectedModelId === model.id}
                onSelect={() => onSelect(model)}
              />
            ))}
          </div>
        </div>
      )}

      {colorModels.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
            <Badge variant="default" className="bg-gradient-to-r from-cyan-500 via-magenta-500 to-yellow-500">
              Colore
            </Badge>
            Stampanti a Colori
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {colorModels.map((model) => (
              <ModelCard
                key={model.id}
                model={model}
                isSelected={selectedModelId === model.id}
                onSelect={() => onSelect(model)}
              />
            ))}
          </div>
        </div>
      )}

      {filteredModels.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          Nessun modello trovato per "{search}"
        </div>
      )}
    </div>
  );
}

function ModelCard({ model, isSelected, onSelect }: { model: EPPModel; isSelected: boolean; onSelect: () => void }) {
  return (
    <Card 
      className={cn(
        "cursor-pointer transition-all hover:shadow-md",
        isSelected && "ring-2 ring-primary bg-primary/5"
      )}
      onClick={onSelect}
    >
      <CardContent className="p-4 flex flex-col items-center text-center gap-2">
        <div className={cn(
          "w-12 h-12 rounded-full flex items-center justify-center",
          isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
        )}>
          {isSelected ? <Check className="h-6 w-6" /> : <Printer className="h-6 w-6" />}
        </div>
        <div>
          <p className="font-semibold text-sm">{model.model.split(" / ")[0]}</p>
          {model.model.includes(" / ") && (
            <p className="text-xs text-muted-foreground">{model.model.split(" / ")[1]}</p>
          )}
        </div>
        <div className="flex gap-1 flex-wrap justify-center">
          {model.standard && <Badge variant="outline" className="text-[10px] px-1">STD</Badge>}
          {model.flex && <Badge variant="outline" className="text-[10px] px-1">FLEX</Badge>}
        </div>
      </CardContent>
    </Card>
  );
}
