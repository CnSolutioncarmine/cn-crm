import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Sparkles, CheckCircle2 } from "lucide-react";

interface CoverageSourceBadgeProps {
  source?: string | null;
}

export function CoverageSourceBadge({ source }: CoverageSourceBadgeProps) {
  if (!source) return null;

  if (source === "cn_agent_estimated") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 gap-0.5 border-warning/40 text-warning">
              <Sparkles className="h-2.5 w-2.5" />
              stimata
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs">
            <p className="text-xs">Copertura calcolata dal CN Agent in base al delta toner/pagine tra letture consecutive. Per dati certificati è necessario MPS Monitor.</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (source === "mps_monitor") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 gap-0.5 border-primary/40 text-primary">
              <CheckCircle2 className="h-2.5 w-2.5" />
              MPS
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top">
            <p className="text-xs">Copertura reale fornita da MPS Monitor.</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return null;
}
