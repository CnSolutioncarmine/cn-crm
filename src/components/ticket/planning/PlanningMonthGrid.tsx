import { useMemo } from "react";
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, format, isSameMonth, isToday, isSameDay,
} from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { PlanningTicket, PlanningTechnician } from "./PlanningGrid";

interface PlanningMonthGridProps {
  currentDate: Date;
  technicians: PlanningTechnician[];
  tickets: PlanningTicket[];
  onDayClick: (day: Date) => void;
}

const priorityColors: Record<string, string> = {
  bassa: "bg-green-400",
  normale: "bg-blue-400",
  alta: "bg-orange-400",
  fermo_macchina: "bg-red-500",
};

const DAY_NAMES = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

export function PlanningMonthGrid({ currentDate, technicians, tickets, onDayClick }: PlanningMonthGridProps) {
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [currentDate]);

  // Group tickets by date
  const ticketsByDate = useMemo(() => {
    const map: Record<string, PlanningTicket[]> = {};
    tickets.forEach((t) => {
      if (t.scheduled_date) {
        if (!map[t.scheduled_date]) map[t.scheduled_date] = [];
        map[t.scheduled_date].push(t);
      }
    });
    return map;
  }, [tickets]);

  // Tech name lookup
  const techMap = useMemo(() => {
    const m: Record<string, string> = {};
    technicians.forEach((t) => (m[t.id] = t.name));
    return m;
  }, [technicians]);

  return (
    <div className="border rounded-lg bg-card overflow-hidden">
      {/* Day names header */}
      <div className="grid grid-cols-7 border-b bg-muted/50">
        {DAY_NAMES.map((d) => (
          <div key={d} className="text-center py-2 text-xs font-semibold text-muted-foreground">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7">
        {calendarDays.map((day, i) => {
          const dayStr = format(day, "yyyy-MM-dd");
          const dayTickets = ticketsByDate[dayStr] || [];
          const inMonth = isSameMonth(day, currentDate);
          const today = isToday(day);

          // Group by tech
          const byTech: Record<string, { count: number; priorities: string[] }> = {};
          dayTickets.forEach((t) => {
            const key = t.assigned_to || "unassigned";
            if (!byTech[key]) byTech[key] = { count: 0, priorities: [] };
            byTech[key].count++;
            byTech[key].priorities.push(t.priority);
          });

          return (
            <div
              key={i}
              onClick={() => onDayClick(day)}
              className={cn(
                "border-b border-r min-h-[90px] p-1.5 cursor-pointer transition-colors hover:bg-accent/50",
                !inMonth && "bg-muted/20 opacity-50",
                today && "bg-primary/5 ring-1 ring-inset ring-primary/20"
              )}
            >
              <div className={cn(
                "text-sm font-medium mb-1",
                today && "text-primary font-bold",
                !inMonth && "text-muted-foreground"
              )}>
                {format(day, "d")}
              </div>

              {dayTickets.length > 0 && (
                <div className="space-y-0.5">
                  {Object.entries(byTech).slice(0, 4).map(([techId, data]) => (
                    <div key={techId} className="flex items-center gap-1">
                      {/* Priority dots */}
                      <div className="flex gap-0.5">
                        {data.priorities.slice(0, 3).map((p, j) => (
                          <div
                            key={j}
                            className={cn("w-1.5 h-1.5 rounded-full", priorityColors[p] || "bg-gray-400")}
                          />
                        ))}
                        {data.priorities.length > 3 && (
                          <span className="text-[8px] text-muted-foreground">+{data.priorities.length - 3}</span>
                        )}
                      </div>
                      <span className="text-[9px] truncate text-muted-foreground">
                        {techId === "unassigned" ? "N/A" : (techMap[techId]?.split(" ")[0] || "?")}
                      </span>
                      <span className="text-[9px] font-bold ml-auto">{data.count}</span>
                    </div>
                  ))}
                  {Object.keys(byTech).length > 4 && (
                    <div className="text-[8px] text-muted-foreground text-center">
                      +{Object.keys(byTech).length - 4} tecnici
                    </div>
                  )}
                </div>
              )}

              {dayTickets.length === 0 && inMonth && (
                <div className="text-[9px] text-muted-foreground/40 text-center mt-2">—</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
