import { MapPin, Monitor } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type InterventionLocation = 'on_site' | 'remote';

interface InterventionLocationSelectProps {
  value: InterventionLocation;
  onChange: (value: InterventionLocation) => void;
  disabled?: boolean;
}

export function InterventionLocationSelect({ 
  value, 
  onChange, 
  disabled = false 
}: InterventionLocationSelectProps) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium">Luogo Intervento</Label>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange('on_site')}
          className={cn(
            "flex items-center gap-3 p-3 rounded-lg border-2 transition-all",
            "hover:border-primary/50 hover:bg-primary/5",
            value === 'on_site' 
              ? "border-primary bg-primary/10 shadow-sm" 
              : "border-muted-foreground/20",
            disabled && "opacity-50 cursor-not-allowed hover:border-muted-foreground/20 hover:bg-transparent"
          )}
        >
          <div className={cn(
            "p-2 rounded-lg transition-colors",
            value === 'on_site' ? "bg-primary text-primary-foreground" : "bg-muted"
          )}>
            <MapPin className="h-4 w-4" />
          </div>
          <div className="text-left">
            <p className={cn(
              "font-medium text-sm",
              value === 'on_site' && "text-primary"
            )}>
              On-Site
            </p>
            <p className="text-[10px] text-muted-foreground">
              Presso il cliente
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange('remote')}
          className={cn(
            "flex items-center gap-3 p-3 rounded-lg border-2 transition-all",
            "hover:border-primary/50 hover:bg-primary/5",
            value === 'remote' 
              ? "border-primary bg-primary/10 shadow-sm" 
              : "border-muted-foreground/20",
            disabled && "opacity-50 cursor-not-allowed hover:border-muted-foreground/20 hover:bg-transparent"
          )}
        >
          <div className={cn(
            "p-2 rounded-lg transition-colors",
            value === 'remote' ? "bg-primary text-primary-foreground" : "bg-muted"
          )}>
            <Monitor className="h-4 w-4" />
          </div>
          <div className="text-left">
            <p className={cn(
              "font-medium text-sm",
              value === 'remote' && "text-primary"
            )}>
              Da Remoto
            </p>
            <p className="text-[10px] text-muted-foreground">
              Hotline / Laboratorio
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}
