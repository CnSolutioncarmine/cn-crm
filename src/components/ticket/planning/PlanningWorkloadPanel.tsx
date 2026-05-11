import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import type { PlanningTicket, PlanningTechnician } from "./PlanningGrid";
import { Badge } from "@/components/ui/badge";

interface PlanningWorkloadPanelProps {
  technicians: PlanningTechnician[];
  tickets: PlanningTicket[];
  dayCount: number;
  hourStart: number;
  hourEnd: number;
}

export function PlanningWorkloadPanel({ technicians, tickets, dayCount, hourStart, hourEnd }: PlanningWorkloadPanelProps) {
  const availableHoursPerTech = (hourEnd - hourStart) * dayCount;

  const chartData = useMemo(() => {
    return technicians.map(tech => {
      const techTickets = tickets.filter(t => t.assigned_to === tech.id);
      const totalMinutes = techTickets.reduce((sum, t) => sum + (t.estimated_duration_minutes || 60), 0);
      const hours = Math.round(totalMinutes / 60 * 10) / 10;
      const pct = availableHoursPerTech > 0 ? Math.round((hours / availableHoursPerTech) * 100) : 0;
      const ticketCount = techTickets.length;
      return {
        name: tech.name.split(" ")[0],
        fullName: tech.name,
        hours,
        available: availableHoursPerTech,
        pct,
        ticketCount,
      };
    });
  }, [technicians, tickets, availableHoursPerTech]);

  // Balance indicator
  const balanceScore = useMemo(() => {
    if (chartData.length < 2) return 100;
    const pcts = chartData.map(d => d.pct);
    const avg = pcts.reduce((a, b) => a + b, 0) / pcts.length;
    const variance = pcts.reduce((sum, p) => sum + Math.pow(p - avg, 2), 0) / pcts.length;
    const stdDev = Math.sqrt(variance);
    return Math.max(0, Math.round(100 - stdDev * 2));
  }, [chartData]);

  const getBarColor = (pct: number) => {
    if (pct > 90) return "hsl(0, 72%, 51%)";
    if (pct > 70) return "hsl(38, 92%, 50%)";
    return "hsl(142, 71%, 45%)";
  };

  return (
    <div className="border rounded-lg bg-card p-4 mb-3 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Dashboard Carico Tecnici</h3>
        <Badge variant={balanceScore > 70 ? "secondary" : "destructive"} className="text-xs">
          Bilanciamento: {balanceScore}%
        </Badge>
      </div>

      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 30 }}>
            <XAxis type="number" domain={[0, availableHoursPerTech]} tickFormatter={(v) => `${v}h`} className="text-xs" />
            <YAxis type="category" dataKey="name" width={60} className="text-xs" />
            <Tooltip
              formatter={(value: number, name: string) => [`${value}h`, "Ore assegnate"]}
              labelFormatter={(label) => chartData.find(d => d.name === label)?.fullName || label}
            />
            <Bar dataKey="hours" radius={[0, 4, 4, 0]} maxBarSize={24}>
              {chartData.map((entry, index) => (
                <Cell key={index} fill={getBarColor(entry.pct)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {chartData.map(d => (
          <div key={d.name} className="border rounded p-2 text-center">
            <div className="font-medium truncate">{d.fullName}</div>
            <div className="text-lg font-bold">{d.pct}%</div>
            <div className="text-muted-foreground">{d.hours}h / {d.available}h</div>
            <div className="text-muted-foreground">{d.ticketCount} ticket</div>
          </div>
        ))}
      </div>
    </div>
  );
}
