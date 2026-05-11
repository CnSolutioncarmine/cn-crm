import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Bell, 
  BellOff,
  AlertTriangle, 
  AlertCircle, 
  Info,
  WifiOff,
  XCircle,
  Wrench,
  TrendingUp,
  Check,
  CheckCheck,
  RefreshCw,
  Loader2
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";
import {
  useMPSAlertLogs,
  useMPSAlertStats,
  useAcknowledgeAlert,
  useAcknowledgeAllAlerts,
  useInitializeAlertConfigs,
  useMPSAlertConfigs,
  ALERT_TYPES,
  type MPSAlertLog,
} from "@/hooks/useMPSAlerts";

const severityConfig: Record<string, { color: string; bgColor: string; icon: React.ReactNode }> = {
  critical: { 
    color: "text-destructive", 
    bgColor: "bg-destructive/10", 
    icon: <AlertTriangle className="h-4 w-4" /> 
  },
  warning: { 
    color: "text-amber-600", 
    bgColor: "bg-amber-100 dark:bg-amber-900/30", 
    icon: <AlertCircle className="h-4 w-4" /> 
  },
  info: { 
    color: "text-blue-600", 
    bgColor: "bg-blue-100 dark:bg-blue-900/30", 
    icon: <Info className="h-4 w-4" /> 
  },
};

const alertTypeIcons: Record<string, React.ReactNode> = {
  device_offline: <WifiOff className="h-4 w-4" />,
  toner_critical: <AlertTriangle className="h-4 w-4" />,
  toner_low: <AlertCircle className="h-4 w-4" />,
  error: <XCircle className="h-4 w-4" />,
  counter_anomaly: <TrendingUp className="h-4 w-4" />,
  maintenance_due: <Wrench className="h-4 w-4" />,
};

function AlertCard({ alert, onAcknowledge }: { alert: MPSAlertLog; onAcknowledge: () => void }) {
  const severity = severityConfig[alert.severity] || severityConfig.info;
  const alertTypeLabel = ALERT_TYPES.find((t) => t.value === alert.alert_type)?.label || alert.alert_type;

  return (
    <div className={`p-4 rounded-lg border ${alert.acknowledged ? "opacity-60" : severity.bgColor}`}>
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-full ${severity.bgColor} ${severity.color}`}>
          {alertTypeIcons[alert.alert_type] || severity.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant={alert.severity === "critical" ? "destructive" : "secondary"}>
              {alertTypeLabel}
            </Badge>
            {alert.acknowledged && (
              <Badge variant="outline" className="gap-1">
                <Check className="h-3 w-3" />
                Riconosciuto
              </Badge>
            )}
          </div>
          <p className="font-medium">{translateMPSMessage(alert.message)}</p>
          {alert.device_name && (
            <p className="text-sm text-muted-foreground">{alert.device_name}</p>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true, locale: it })}
          </p>
        </div>
        {!alert.acknowledged && (
          <Button variant="ghost" size="sm" onClick={onAcknowledge}>
            <Check className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

export function AlertCenterTab() {
  const [showAcknowledged, setShowAcknowledged] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const { data: configs } = useMPSAlertConfigs();
  const initConfigs = useInitializeAlertConfigs();

  // Initialize configs if none exist
  useEffect(() => {
    if (configs && configs.length === 0) {
      initConfigs.mutate();
    }
  }, [configs]);

  const { data: alerts, isLoading, refetch } = useMPSAlertLogs({
    acknowledged: showAcknowledged ? undefined : false,
    severity: severityFilter !== "all" ? severityFilter : undefined,
    alertType: typeFilter !== "all" ? typeFilter : undefined,
  });
  const { data: stats } = useMPSAlertStats();
  const acknowledgeAlert = useAcknowledgeAlert();
  const acknowledgeAll = useAcknowledgeAllAlerts();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className={stats?.critical ? "border-destructive" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-destructive/10">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Critici</p>
                <p className="text-2xl font-bold text-destructive">{stats?.critical || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                <AlertCircle className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Avvisi</p>
                <p className="text-2xl font-bold">{stats?.warning || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                <Info className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Info</p>
                <p className="text-2xl font-bold">{stats?.info || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted">
                <Bell className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Totale Attivi</p>
                <p className="text-2xl font-bold">{stats?.total || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alert List */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Centro Alert
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue placeholder="Severità" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutte</SelectItem>
                  <SelectItem value="critical">Critici</SelectItem>
                  <SelectItem value="warning">Avvisi</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti i tipi</SelectItem>
                  {ALERT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant={showAcknowledged ? "secondary" : "outline"}
                size="sm"
                onClick={() => setShowAcknowledged(!showAcknowledged)}
              >
                {showAcknowledged ? <BellOff className="h-4 w-4 mr-2" /> : <Bell className="h-4 w-4 mr-2" />}
                {showAcknowledged ? "Nascondi archiviati" : "Mostra archiviati"}
              </Button>
              <Button variant="outline" size="icon" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
              {stats && stats.total > 0 && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => acknowledgeAll.mutate()}
                  disabled={acknowledgeAll.isPending}
                >
                  <CheckCheck className="h-4 w-4 mr-2" />
                  Archivia tutti
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {alerts && alerts.length > 0 ? (
            <ScrollArea className="h-[500px] pr-4">
              <div className="space-y-3">
                {alerts.map((alert) => (
                  <AlertCard
                    key={alert.id}
                    alert={alert}
                    onAcknowledge={() => acknowledgeAlert.mutate(alert.id)}
                  />
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessun alert {showAcknowledged ? "" : "attivo"}</p>
              <p className="text-sm">
                {showAcknowledged 
                  ? "Non ci sono alert nel sistema" 
                  : "Tutti gli alert sono stati riconosciuti"
                }
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
