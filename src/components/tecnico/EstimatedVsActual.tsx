import { Badge } from "@/components/ui/badge";
import { Navigation, Clock, ArrowLeftRight, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface EstimatedVsActualProps {
  estimatedKm: number | null;
  estimatedDuration: string | null;
  /** Today's total distance driven (Verizon DeltaDistance) */
  actualKm: number | null;
  /** Today's total driving time in minutes (Verizon DeltaTime) */
  actualDeltaMinutes: number | null;
  isRealRoute: boolean;
}

export function EstimatedVsActual({
  estimatedKm,
  estimatedDuration,
  actualKm,
  actualDeltaMinutes,
  isRealRoute,
}: EstimatedVsActualProps) {
  if (!estimatedKm && actualKm == null) return null;

  const actualDuration = actualDeltaMinutes != null && actualDeltaMinutes > 0
    ? `${Math.floor(actualDeltaMinutes / 60)}h ${actualDeltaMinutes % 60}m`
    : null;

  return (
    <div className="border rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium">
        <ArrowLeftRight className="h-4 w-4" />
        <span>Riepilogo Viaggio</span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        {/* Estimated trip */}
        <div className="space-y-1">
          <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
            Stima percorso
          </p>
          <div className="flex items-center gap-1">
            <Navigation className="h-3 w-3 text-muted-foreground" />
            <span className="font-medium">{estimatedKm ? `${estimatedKm.toFixed(1)} km` : '—'}</span>
            {!isRealRoute && estimatedKm && (
              <span className="text-[9px] text-muted-foreground">(linea d'aria)</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3 text-muted-foreground" />
            <span className="font-medium">{estimatedDuration || '—'}</span>
          </div>
        </div>

        {/* GPS daily totals */}
        <div className="space-y-1">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1 cursor-help">
                  GPS oggi (totale)
                  <Info className="h-3 w-3" />
                </p>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[200px]">
                <p className="text-xs">Km e tempo di guida totali del veicolo nella giornata odierna, non relativi a questo singolo viaggio.</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <div className="flex items-center gap-1">
            <Navigation className="h-3 w-3 text-muted-foreground" />
            <span className="font-medium">{actualKm != null ? `${actualKm.toFixed(1)} km` : '—'}</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3 text-muted-foreground" />
            <span className="font-medium">{actualDuration || '—'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
