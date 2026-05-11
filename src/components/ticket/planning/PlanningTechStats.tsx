import { useMemo, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PlanningWorkloadPanel } from "./PlanningWorkloadPanel";
import type { PlanningTicket, PlanningTechnician } from "./PlanningGrid";

interface PlanningTechStatsProps {
  technicians: PlanningTechnician[];
  tickets: PlanningTicket[];
  dayCount: number;
  hourStart: number;
  hourEnd: number;
  totalKmByTech?: Map<string, number>;
}

export function PlanningTechStats({ technicians, tickets, dayCount, hourStart, hourEnd, totalKmByTech }: PlanningTechStatsProps) {
  const [expanded, setExpanded] = useState(false);
  const availableHoursPerTech = (hourEnd - hourStart) * dayCount;

  const stats = useMemo(() => {
    const byStatus: Record<string, number> = {};
    const byTech: Record<string, number> = {};

    tickets.forEach((t) => {
      byStatus[t.status] = (byStatus[t.status] || 0) + 1;
      if (t.assigned_to) {
        byTech[t.assigned_to] = (byTech[t.assigned_to] || 0) + (t.estimated_duration_minutes || 60);
      }
    });

    return { byStatus, byTech, total: tickets.length };
  }, [tickets]);

  const techWorkload = useMemo(() => {
    return technicians.map((tech) => {
      const minutes = stats.byTech[tech.id] || 0;
      const hours = minutes / 60;
      const pct = availableHoursPerTech > 0 ? Math.min((hours / availableHoursPerTech) * 100, 100) : 0;
      const km = totalKmByTech?.get(tech.id);
      return { tech, hours: Math.round(hours * 10) / 10, pct: Math.round(pct), available: availableHoursPerTech, km };
    });
  }, [technicians, stats, availableHoursPerTech, totalKmByTech]);

  const statusLabels: Record<string, string> = {
    aperto: "Aperti",
    assegnato: "Pianificati",
    in_lavorazione: "In Corso",
    in_attesa_ricambi: "Att. Ric.",
    chiuso: "Chiusi",
  };

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <div className="border rounded-lg bg-card p-3 mb-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1">
            <span className="font-semibold">Totale:</span>
            <span className="font-bold text-sm">{stats.total}</span>
          </div>
          {Object.entries(stats.byStatus).map(([status, count]) => (
            <div key={status} className="flex items-center gap-1 text-muted-foreground">
              <span>{statusLabels[status] || status}:</span>
              <span className="font-medium">{count}</span>
            </div>
          ))}

          <div className="h-4 w-px bg-border" />

          {techWorkload.map(({ tech, hours, pct, km }) => (
            <div key={tech.id} className="flex items-center gap-1.5 min-w-[120px]">
              <span className="text-muted-foreground truncate max-w-[60px]">{tech.name.split(" ")[0]}</span>
              <Progress value={pct} className="h-1.5 flex-1" />
              <span className="font-mono text-[10px] w-12 text-right">{hours}h/{Math.round(availableHoursPerTech)}h</span>
              {km !== undefined && <span className="font-mono text-[10px] text-muted-foreground">{Math.round(km)}km</span>}
            </div>
          ))}

          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="icon" className="h-6 w-6 ml-auto">
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
          </CollapsibleTrigger>
        </div>
      </div>
      <CollapsibleContent>
        <PlanningWorkloadPanel
          technicians={technicians}
          tickets={tickets}
          dayCount={dayCount}
          hourStart={hourStart}
          hourEnd={hourEnd}
        />
      </CollapsibleContent>
    </Collapsible>
  );
}
