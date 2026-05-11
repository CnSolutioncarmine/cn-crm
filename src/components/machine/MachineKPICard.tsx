import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  TrendingUp, 
  TrendingDown, 
  Clock, 
  Wrench, 
  AlertTriangle,
  CheckCircle,
  Activity
} from "lucide-react";

interface MachineKPIProps {
  tickets: any[];
  machineId: string;
  className?: string;
}

export function MachineKPICard({ tickets, machineId, className = "" }: MachineKPIProps) {
  const kpis = useMemo(() => {
    const machineTickets = tickets.filter(t => t.machine_id === machineId);
    const closedTickets = machineTickets.filter(t => t.status === "chiuso");
    const openTickets = machineTickets.filter(t => t.status !== "chiuso");
    
    // Calculate average resolution time (in hours)
    const resolutionTimes = closedTickets
      .filter(t => t.closed_at && t.created_at)
      .map(t => {
        const created = new Date(t.created_at).getTime();
        const closed = new Date(t.closed_at).getTime();
        return (closed - created) / (1000 * 60 * 60); // hours
      });
    
    const avgResolutionTime = resolutionTimes.length > 0
      ? resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length
      : 0;

    // Calculate MTBF (Mean Time Between Failures) in days
    const sortedTickets = [...closedTickets].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    
    let mtbf = 0;
    if (sortedTickets.length >= 2) {
      const intervals = [];
      for (let i = 1; i < sortedTickets.length; i++) {
        const prev = new Date(sortedTickets[i - 1].created_at).getTime();
        const curr = new Date(sortedTickets[i].created_at).getTime();
        intervals.push((curr - prev) / (1000 * 60 * 60 * 24)); // days
      }
      mtbf = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    }

    // Priority breakdown
    const priorityBreakdown = {
      fermo_macchina: machineTickets.filter(t => t.priority === "fermo_macchina").length,
      alta: machineTickets.filter(t => t.priority === "alta").length,
      normale: machineTickets.filter(t => t.priority === "normale").length,
      bassa: machineTickets.filter(t => t.priority === "bassa").length,
    };

    // Type breakdown
    const typeBreakdown = {
      guasto: machineTickets.filter(t => t.ticket_type === "guasto").length,
      manutenzione: machineTickets.filter(t => t.ticket_type === "manutenzione").length,
      installazione: machineTickets.filter(t => t.ticket_type === "installazione").length,
      consulenza: machineTickets.filter(t => t.ticket_type === "consulenza").length,
    };

    // First call fix rate
    const firstCallFix = closedTickets.filter(t => {
      const created = new Date(t.created_at).getTime();
      const closed = new Date(t.closed_at || Date.now()).getTime();
      return (closed - created) < (24 * 60 * 60 * 1000); // Fixed within 24h
    }).length;
    
    const firstCallFixRate = closedTickets.length > 0 
      ? (firstCallFix / closedTickets.length) * 100 
      : 0;

    return {
      totalTickets: machineTickets.length,
      openTickets: openTickets.length,
      closedTickets: closedTickets.length,
      avgResolutionTime,
      mtbf,
      priorityBreakdown,
      typeBreakdown,
      firstCallFixRate,
    };
  }, [tickets, machineId]);

  const formatTime = (hours: number) => {
    if (hours < 1) return `${Math.round(hours * 60)}min`;
    if (hours < 24) return `${Math.round(hours)}h`;
    return `${Math.round(hours / 24)}g`;
  };

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="h-4 w-4" />
          KPI Interventi
        </CardTitle>
        <CardDescription className="text-xs">
          Statistiche e metriche di performance
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Main KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold">{kpis.totalTickets}</div>
            <div className="text-xs text-muted-foreground">Ticket Totali</div>
          </div>
          
          <div className="text-center p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg">
            <div className="text-2xl font-bold text-amber-600">{kpis.openTickets}</div>
            <div className="text-xs text-amber-700 dark:text-amber-400">Aperti</div>
          </div>
          
          <div className="text-center p-3 bg-green-50 dark:bg-green-950/30 rounded-lg">
            <div className="text-2xl font-bold text-green-600">
              {formatTime(kpis.avgResolutionTime)}
            </div>
            <div className="text-xs text-green-700 dark:text-green-400">Tempo Medio</div>
          </div>
          
          <div className="text-center p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">
              {kpis.mtbf > 0 ? `${Math.round(kpis.mtbf)}g` : "N/A"}
            </div>
            <div className="text-xs text-blue-700 dark:text-blue-400">MTBF</div>
          </div>
        </div>

        {/* First Call Fix Rate */}
        <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-green-500" />
            <span className="text-sm">First Call Fix Rate</span>
          </div>
          <Badge 
            variant={kpis.firstCallFixRate >= 70 ? "default" : "secondary"}
            className={kpis.firstCallFixRate >= 70 ? "bg-green-500" : ""}
          >
            {kpis.firstCallFixRate.toFixed(0)}%
          </Badge>
        </div>

        {/* Priority Breakdown */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground uppercase">
            Distribuzione Priorità
          </span>
          <div className="flex gap-2 flex-wrap">
            {kpis.priorityBreakdown.fermo_macchina > 0 && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                Fermo: {kpis.priorityBreakdown.fermo_macchina}
              </Badge>
            )}
            {kpis.priorityBreakdown.alta > 0 && (
              <Badge variant="default" className="bg-orange-500 gap-1">
                Alta: {kpis.priorityBreakdown.alta}
              </Badge>
            )}
            {kpis.priorityBreakdown.normale > 0 && (
              <Badge variant="secondary">
                Normale: {kpis.priorityBreakdown.normale}
              </Badge>
            )}
            {kpis.priorityBreakdown.bassa > 0 && (
              <Badge variant="outline">
                Bassa: {kpis.priorityBreakdown.bassa}
              </Badge>
            )}
          </div>
        </div>

        {/* Type Breakdown */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground uppercase">
            Tipologia Interventi
          </span>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(kpis.typeBreakdown).map(([type, count]) => (
              count > 0 && (
                <div key={type} className="flex items-center justify-between text-sm p-2 bg-muted/30 rounded">
                  <span className="capitalize">{type}</span>
                  <span className="font-medium">{count}</span>
                </div>
              )
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
