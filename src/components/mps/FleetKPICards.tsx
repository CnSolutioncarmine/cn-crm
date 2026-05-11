import { Card, CardContent } from "@/components/ui/card";
import { 
  Printer, 
  Wifi, 
  WifiOff, 
  AlertTriangle, 
  AlertCircle, 
  FileText 
} from "lucide-react";
import { FleetStats } from "@/hooks/useMPSFleetStats";

interface FleetKPICardsProps {
  stats: FleetStats;
  isLoading?: boolean;
}

export function FleetKPICards({ stats, isLoading }: FleetKPICardsProps) {
  const kpis = [
    {
      title: "Dispositivi Totali",
      value: stats.totalDevices,
      icon: Printer,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Online",
      value: stats.onlineDevices,
      icon: Wifi,
      color: "text-green-600",
      bgColor: "bg-green-100 dark:bg-green-900/30",
    },
    {
      title: "Offline",
      value: stats.offlineDevices,
      icon: WifiOff,
      color: "text-destructive",
      bgColor: "bg-destructive/10",
    },
    {
      title: "Toner Critico",
      value: stats.criticalToner,
      icon: AlertTriangle,
      color: "text-destructive",
      bgColor: "bg-destructive/10",
      alert: stats.criticalToner > 0,
    },
    {
      title: "Toner Basso",
      value: stats.lowToner,
      icon: AlertCircle,
      color: "text-amber-600",
      bgColor: "bg-amber-100 dark:bg-amber-900/30",
    },
    {
      title: "Pagine Totali",
      value: (stats.totalPagesMono + stats.totalPagesColor).toLocaleString("it-IT"),
      subtitle: `${stats.totalPagesMono.toLocaleString("it-IT")} B/N • ${stats.totalPagesColor.toLocaleString("it-IT")} Colore`,
      icon: FileText,
      color: "text-muted-foreground",
      bgColor: "bg-muted",
    },
  ];

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="h-16 bg-muted rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {kpis.map((kpi) => (
        <Card 
          key={kpi.title} 
          className={kpi.alert ? "border-destructive" : ""}
        >
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${kpi.bgColor}`}>
                <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-muted-foreground truncate">
                  {kpi.title}
                </p>
                <p className={`text-2xl font-bold ${kpi.alert ? "text-destructive" : ""}`}>
                  {kpi.value}
                </p>
                {kpi.subtitle && (
                  <p className="text-xs text-muted-foreground truncate">
                    {kpi.subtitle}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
