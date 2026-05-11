import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle, Clock, MapPin } from "lucide-react";
import type { PlanningTicket } from "./PlanningGrid";

interface PlanningTicketTooltipProps {
  ticket: PlanningTicket;
  children: React.ReactNode;
}

const priorityLabels: Record<string, string> = {
  bassa: "Bassa",
  normale: "Normale",
  alta: "Alta",
  fermo_macchina: "Fermo Macchina",
};

export function PlanningTicketTooltip({ ticket, children }: PlanningTicketTooltipProps) {
  const startTime = ticket.scheduled_time?.slice(0, 5) || "—";
  const endTime = ticket.scheduled_end_time?.slice(0, 5) || "";
  const slaAtRisk = ticket.sla_breached || ticket.sla_response_breached;

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="right" className="max-w-[220px] text-xs space-y-1 p-2">
          <div className="font-bold">{ticket.client_name}</div>
          {ticket.subject && <div className="text-muted-foreground truncate">{ticket.subject}</div>}
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {startTime}{endTime ? ` - ${endTime}` : ""}
          </div>
          {ticket.installation_address && (
            <div className="flex items-center gap-1 text-muted-foreground">
              <MapPin className="h-3 w-3" />
              <span className="truncate">{ticket.installation_address.split(",")[0]}</span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <span>Priorità: {priorityLabels[ticket.priority] || ticket.priority}</span>
            {slaAtRisk && <AlertTriangle className="h-3 w-3 text-destructive" />}
          </div>
          {ticket.machine_model && <div className="text-muted-foreground">MIF: {ticket.machine_model}</div>}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
