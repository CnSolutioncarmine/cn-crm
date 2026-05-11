import { AlertTriangle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface PlanningConflictIndicatorProps {
  conflictDetails: string;
  suggestedSlot?: string;
  onAutoMove?: () => void;
}

export function PlanningConflictIndicator({ conflictDetails, suggestedSlot, onAutoMove }: PlanningConflictIndicatorProps) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className="absolute top-0 right-0 z-20 p-0.5 cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onAutoMove?.();
            }}
          >
            <div className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center animate-pulse">
              <AlertTriangle className="h-2.5 w-2.5 text-white" />
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-[200px] text-xs">
          <p className="font-semibold text-red-500">⚠ Conflitto</p>
          <p>{conflictDetails}</p>
          {suggestedSlot && (
            <p className="mt-1 text-primary">
              💡 Slot libero: {suggestedSlot}
              {onAutoMove && <span className="underline cursor-pointer ml-1">(sposta)</span>}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
