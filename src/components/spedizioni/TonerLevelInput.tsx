import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Package } from "lucide-react";

interface TonerLevelInputProps {
  label: string;
  color?: string;
  livello: number | null;
  onLivelloChange: (value: number | null) => void;
  dataEsaurimento: string;
  onDataEsaurimentoChange: (value: string) => void;
  copertura?: number | null;
  onCoperturaChange?: (value: number | null) => void;
  scorta: number;
  onScortaChange: (value: number) => void;
  showCopertura?: boolean;
  coperturaDisabled?: boolean;
  onCoperturaDisabledChange?: (value: boolean) => void;
  daSpedire?: boolean;
  onDaSpedireChange?: (value: boolean) => void;
}

export function TonerLevelInput({
  label,
  color,
  livello,
  onLivelloChange,
  dataEsaurimento,
  onDataEsaurimentoChange,
  copertura,
  onCoperturaChange,
  scorta,
  onScortaChange,
  showCopertura = false,
  coperturaDisabled = false,
  onCoperturaDisabledChange,
  daSpedire = false,
  onDaSpedireChange,
}: TonerLevelInputProps) {
  const getColorClass = () => {
    switch (color) {
      case "nero": return "bg-gray-900";
      case "magenta": return "bg-pink-500";
      case "giallo": return "bg-yellow-400";
      case "ciano": return "bg-cyan-500";
      case "vaschetta": return "bg-gray-400";
      case "tamburo": return "bg-green-600";
      default: return "bg-primary";
    }
  };

  const getLevelColor = (level: number) => {
    if (level <= 10) return "text-red-500";
    if (level <= 25) return "text-orange-500";
    return "text-foreground";
  };

  return (
    <div className={`border rounded-lg p-3 space-y-3 ${daSpedire ? 'ring-2 ring-primary bg-primary/5' : ''}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-4 h-4 rounded-full ${getColorClass()}`} />
          <Label className="font-medium">{label}</Label>
        </div>
        
        {/* Checkbox per indicare se da spedire */}
        {onDaSpedireChange && (
          <div className="flex items-center gap-1.5">
            <Checkbox
              id={`da-spedire-${color}`}
              checked={daSpedire}
              onCheckedChange={(checked) => onDaSpedireChange(!!checked)}
            />
            <Label 
              htmlFor={`da-spedire-${color}`} 
              className={`text-xs cursor-pointer flex items-center gap-1 ${daSpedire ? 'text-primary font-medium' : 'text-muted-foreground'}`}
            >
              <Package className="h-3 w-3" />
              Da spedire
            </Label>
          </div>
        )}
      </div>
      
      <div className="grid grid-cols-2 gap-3">
        {/* Livello % */}
        <div className="col-span-2">
          <Label className="text-xs text-muted-foreground">Livello %</Label>
          <div className="flex items-center gap-3">
            <Slider
              value={[livello ?? 0]}
              onValueChange={(vals) => onLivelloChange(vals[0])}
              max={100}
              min={0}
              step={1}
              className="flex-1"
            />
            <span className={`font-mono text-sm min-w-[3ch] ${getLevelColor(livello ?? 0)}`}>
              {livello ?? 0}%
            </span>
          </div>
        </div>

        {/* Data esaurimento */}
        <div>
          <Label className="text-xs text-muted-foreground">Data esaurimento</Label>
          <Input
            type="date"
            value={dataEsaurimento}
            onChange={(e) => onDataEsaurimentoChange(e.target.value)}
            className="h-8 text-sm"
          />
        </div>

        {/* Scorta */}
        <div>
          <Label className="text-xs text-muted-foreground">Scorta</Label>
          <Input
            type="number"
            min={0}
            value={scorta}
            onChange={(e) => onScortaChange(parseInt(e.target.value) || 0)}
            className="h-8 text-sm"
          />
        </div>

        {/* Copertura (solo per alcuni toner) */}
        {showCopertura && (
          <div className="col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Copertura %</Label>
              {onCoperturaDisabledChange && (
                <div className="flex items-center gap-1.5">
                  <Checkbox
                    id={`copertura-disabled-${color}`}
                    checked={coperturaDisabled}
                    onCheckedChange={(checked) => onCoperturaDisabledChange(!!checked)}
                    className="h-3.5 w-3.5"
                  />
                  <Label htmlFor={`copertura-disabled-${color}`} className="text-xs text-muted-foreground cursor-pointer">
                    N/D
                  </Label>
                </div>
              )}
            </div>
            <Input
              type="number"
              min={0}
              max={100}
              value={copertura ?? ""}
              onChange={(e) => onCoperturaChange?.(e.target.value ? parseInt(e.target.value) : null)}
              disabled={coperturaDisabled}
              placeholder={coperturaDisabled ? "Non disponibile" : "Inserisci copertura"}
              className="h-8 text-sm"
            />
          </div>
        )}
      </div>
    </div>
  );
}
