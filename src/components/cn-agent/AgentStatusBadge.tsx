import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Wifi, WifiOff, AlertTriangle, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { getAgentLiveStatus, formatGap, STATUS_LABEL, STATUS_COLOR, type AgentLike } from "@/lib/agentHealth";

interface Props {
  agent: AgentLike | null | undefined;
  className?: string;
  compact?: boolean;
}

export function AgentStatusBadge({ agent, className, compact }: Props) {
  const status = getAgentLiveStatus(agent);
  const Icon =
    status === "online" ? Wifi :
    status === "offline" ? AlertTriangle :
    status === "disconnected" ? WifiOff : HelpCircle;
  const gap = formatGap(agent?.last_heartbeat);
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge className={cn("gap-1 cursor-help", STATUS_COLOR[status], className)}>
            <Icon className="h-3 w-3" />
            {!compact && <span>{STATUS_LABEL[status]}</span>}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-xs">
            <div className="font-semibold">{STATUS_LABEL[status]}</div>
            <div className="text-muted-foreground">Ultimo heartbeat: {gap}</div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export default AgentStatusBadge;