import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertTriangle,
  TrendingDown,
  Clock,
  Wrench,
  FileWarning,
  Bell,
  Check,
  ChevronRight,
  X,
} from "lucide-react";
import { useSystemAlerts, useMarkAlertRead, useResolveAlert } from "@/hooks/useSystemAlerts";
import { useUnacknowledgedAnomalyCount } from "@/hooks/useAnomalies";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";

const alertTypeConfig: Record<string, { icon: React.ElementType; color: string }> = {
  contract_loss: { icon: TrendingDown, color: "text-red-500" },
  problematic_machine: { icon: Wrench, color: "text-orange-500" },
  sla_risk: { icon: Clock, color: "text-yellow-500" },
  low_profitability: { icon: TrendingDown, color: "text-red-500" },
  anomaly: { icon: AlertTriangle, color: "text-orange-500" },
  expiring_contract: { icon: FileWarning, color: "text-blue-500" },
};

const severityConfig: Record<string, { bg: string; border: string }> = {
  critical: { bg: "bg-red-50 dark:bg-red-950/20", border: "border-red-200 dark:border-red-800" },
  warning: { bg: "bg-yellow-50 dark:bg-yellow-950/20", border: "border-yellow-200 dark:border-yellow-800" },
  info: { bg: "bg-blue-50 dark:bg-blue-950/20", border: "border-blue-200 dark:border-blue-800" },
};

interface AlertsWidgetProps {
  compact?: boolean;
  maxItems?: number;
}

export function AlertsWidget({ compact = false, maxItems = 5 }: AlertsWidgetProps) {
  const { data: alerts, isLoading } = useSystemAlerts({ unreadOnly: compact });
  const { data: anomalyCount } = useUnacknowledgedAnomalyCount();
  const markRead = useMarkAlertRead();
  const resolveAlert = useResolveAlert();

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4" />
            Alert Sistema
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const displayAlerts = (alerts || []).slice(0, maxItems);
  const totalAlerts = (alerts?.length || 0) + (anomalyCount || 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Alert Sistema
          </div>
          {totalAlerts > 0 && (
            <Badge variant="destructive">{totalAlerts}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pb-3">
        {displayAlerts.length === 0 && !anomalyCount ? (
          <div className="text-center py-4 text-muted-foreground">
            <Check className="h-6 w-6 mx-auto mb-2 text-green-500" />
            <p className="text-sm">Nessun alert attivo</p>
          </div>
        ) : (
          <ScrollArea className={compact ? "h-auto" : "h-[250px]"}>
            <div className="space-y-2">
              {/* Anomaly summary row if there are anomalies */}
              {anomalyCount && anomalyCount > 0 && (
                <Link to="/ticket?tab=anomalies">
                  <div className="flex items-center justify-between p-3 rounded-lg border bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-950/30 cursor-pointer transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-background text-orange-500">
                        <AlertTriangle className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">Anomalie da verificare</p>
                        <p className="text-xs text-muted-foreground">
                          {anomalyCount} anomalie non confermate
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              )}

              {/* System alerts */}
              {displayAlerts.map((alert) => {
                const typeConfig = alertTypeConfig[alert.alert_type] || {
                  icon: Bell,
                  color: "text-gray-500",
                };
                const severity = severityConfig[alert.severity] || severityConfig.info;
                const Icon = typeConfig.icon;

                return (
                  <div
                    key={alert.id}
                    className={cn(
                      "flex items-center justify-between p-3 rounded-lg border transition-colors",
                      severity.bg,
                      severity.border,
                      !alert.is_read && "ring-2 ring-offset-1 ring-primary/20"
                    )}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={cn("p-2 rounded-lg bg-background shrink-0", typeConfig.color)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{alert.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(alert.created_at), {
                            addSuffix: true,
                            locale: it,
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!alert.is_read && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => markRead.mutate(alert.id)}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => resolveAlert.mutate({ alertId: alert.id, action: "dismissed" })}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}

        {!compact && (alerts?.length || 0) > maxItems && (
          <div className="pt-2 border-t mt-2">
            <Link to="/alerts">
              <Button variant="ghost" size="sm" className="w-full">
                Vedi tutti gli alert
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
