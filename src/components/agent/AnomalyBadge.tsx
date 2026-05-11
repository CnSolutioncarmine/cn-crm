import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle } from "lucide-react";
import type { Anomaly } from "@/lib/anomalyDetection";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface Props {
  anomalies: Anomaly[];
  className?: string;
}

export function AnomalyBadge({ anomalies, className }: Props) {
  if (!anomalies.length) return null;
  const critical = anomalies.filter((a) => a.severity === "critical").length;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium",
              critical > 0
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
              className
            )}
          >
            <AlertTriangle className="h-3 w-3" />
            {anomalies.length} anomali{anomalies.length === 1 ? "a" : "e"}
          </button>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-[320px] space-y-1.5">
          <div className="font-semibold text-sm border-b pb-1 mb-1">Anomalie rilevate</div>
          {anomalies.slice(0, 8).map((a, i) => (
            <div key={i} className="text-xs">
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "inline-block w-1.5 h-1.5 rounded-full",
                    a.severity === "critical" ? "bg-destructive" : "bg-amber-500"
                  )}
                />
                <span className="font-medium">{a.message}</span>
              </div>
              <div className="text-[10px] text-muted-foreground pl-3">
                {format(new Date(a.date), "dd MMM yyyy HH:mm", { locale: it })}
              </div>
            </div>
          ))}
          {anomalies.length > 8 && (
            <div className="text-[10px] text-muted-foreground italic">
              + altre {anomalies.length - 8}…
            </div>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
