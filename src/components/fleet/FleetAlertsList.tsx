import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bell, CheckCircle, AlertTriangle, AlertOctagon, Info } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { FleetAlert, useMarkAlertRead } from "@/hooks/useFleetAlerts";

const severityConfig: Record<string, { icon: typeof AlertTriangle; variant: "default" | "secondary" | "destructive" | "outline"; color: string }> = {
  info: { icon: Info, variant: "secondary", color: "text-blue-500" },
  warning: { icon: AlertTriangle, variant: "outline", color: "text-orange-500" },
  critical: { icon: AlertOctagon, variant: "destructive", color: "text-destructive" },
};

const alertTypeLabels: Record<string, string> = {
  idle_engine: "Motore al Minimo",
  anomalous_km: "Km Anomali",
  expiry_warning: "Scadenza",
  geofence_arrival: "Arrivo Cliente",
  geofence_departure: "Partenza Cliente",
};

interface FleetAlertsListProps {
  alerts: FleetAlert[];
}

export function FleetAlertsList({ alerts }: FleetAlertsListProps) {
  const markRead = useMarkAlertRead();

  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Alert Flotta
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            Nessun alert attivo
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Bell className="h-4 w-4" />
          Alert Flotta
          {alerts.filter(a => !a.is_read).length > 0 && (
            <Badge variant="destructive" className="ml-2">
              {alerts.filter(a => !a.is_read).length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 max-h-[400px] overflow-y-auto">
          {alerts.map(alert => {
            const config = severityConfig[alert.severity] || severityConfig.info;
            const Icon = config.icon;
            return (
              <div
                key={alert.id}
                className={`flex items-start gap-3 p-3 rounded-lg border ${
                  alert.is_read ? "opacity-60 bg-muted/30" : "bg-card"
                }`}
              >
                <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${config.color}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{alert.title}</span>
                    <Badge variant={config.variant} className="text-xs">
                      {alertTypeLabels[alert.alert_type] || alert.alert_type}
                    </Badge>
                  </div>
                  {alert.message && (
                    <p className="text-sm text-muted-foreground mt-0.5">{alert.message}</p>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(alert.created_at), "dd/MM/yyyy HH:mm", { locale: it })}
                  </span>
                </div>
                {!alert.is_read && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    onClick={() => markRead.mutate(alert.id)}
                  >
                    <CheckCircle className="h-4 w-4" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
