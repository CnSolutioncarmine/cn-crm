import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle, XCircle, CheckCircle2, Truck, Clock, Bell, ChevronDown, ChevronRight,
  BellOff, Eye,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { MuteAlertPopover, type MuteAlertPayload } from "./MuteAlertPopover";

export interface AlertItem {
  id: string;
  title: string;
  message?: string | null;
  severity: string;
  alert_type?: string | null;
  created_at: string;
  resolved_at?: string | null;
  serial_number?: string | null;
  mps_device_id?: string | null;
  details?: any;
  muted_until?: string | null;
  mute_below_percent?: number | null;
  mute_reason?: string | null;
}

interface AlertsToManagePanelProps {
  alerts: AlertItem[];
  onResolve?: (id: string) => void;
  onCreateDelivery?: (alert: AlertItem) => void;
  onMute?: (id: string, payload: MuteAlertPayload) => void;
  onAck?: (id: string) => void;
  onViewAll?: () => void;
  compact?: boolean;
  maxItems?: number;
  groupByDevice?: boolean;
  title?: string;
  emptyMessage?: string;
  showDeviceInfo?: boolean;
}

function severityIcon(severity: string) {
  if (severity === "critical") return <XCircle className="h-5 w-5 text-destructive" />;
  if (severity === "warning") return <AlertTriangle className="h-5 w-5 text-yellow-600" />;
  return <Bell className="h-5 w-5 text-muted-foreground" />;
}

function alertTypeLabel(t?: string | null) {
  if (!t) return null;
  const map: Record<string, string> = {
    toner_low: "Toner basso",
    toner_critical: "Toner critico",
    waste_full: "Vaschetta piena",
    drum_low: "Drum in esaurimento",
    drum_critical: "Drum critico",
    offline: "Offline",
    paper_jam: "Inceppamento",
  };
  return map[t] || t;
}

function MutedBadges({ alert }: { alert: AlertItem }) {
  const badges: string[] = [];
  if (alert.muted_until) {
    badges.push(`🔕 Posticipato fino al ${format(new Date(alert.muted_until), "dd/MM HH:mm", { locale: it })}`);
  }
  if (alert.mute_below_percent !== null && alert.mute_below_percent !== undefined) {
    badges.push(`🔕 Riattiva sotto il ${alert.mute_below_percent}%`);
  }
  if (badges.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {badges.map((b) => (
        <Badge key={b} variant="outline" className="text-[10px] font-normal">
          {b}
        </Badge>
      ))}
    </div>
  );
}

function AlertRow({
  alert,
  onResolve,
  onCreateDelivery,
  onMute,
  onAck,
  showDeviceInfo,
}: {
  alert: AlertItem;
  onResolve?: (id: string) => void;
  onCreateDelivery?: (alert: AlertItem) => void;
  onMute?: (id: string, payload: MuteAlertPayload) => void;
  onAck?: (id: string) => void;
  showDeviceInfo?: boolean;
}) {
  const isCritical = alert.severity === "critical";
  // Estrae livello consumabile attuale da details (toner_level, drum_level, ecc.)
  const currentLevel: number | null = useMemo(() => {
    const d = alert.details || {};
    const candidates = [
      d.toner_level, d.drum_level, d.waste_level,
      d.level, d.percent, d.current_level,
    ];
    const v = candidates.find((x) => typeof x === "number");
    return typeof v === "number" ? Math.round(v) : null;
  }, [alert.details]);

  return (
    <div
      className={cn(
        "flex items-start gap-3 p-3 rounded-lg border",
        isCritical
          ? "border-destructive/50 bg-destructive/5"
          : "border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10",
      )}
    >
      <div className="mt-0.5">{severityIcon(alert.severity)}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-sm">{alert.title}</span>
          <Badge
            variant={isCritical ? "destructive" : "secondary"}
            className="text-xs"
          >
            {alert.severity}
          </Badge>
          {alert.alert_type && (
            <Badge variant="outline" className="text-xs">
              {alertTypeLabel(alert.alert_type)}
            </Badge>
          )}
        </div>
        {alert.message && (
          <p className="text-sm text-muted-foreground mt-1">{alert.message}</p>
        )}
        <MutedBadges alert={alert} />
        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 flex-wrap">
          <Clock className="h-3 w-3" />
          {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true, locale: it })}
          <span className="opacity-50">•</span>
          {format(new Date(alert.created_at), "dd/MM/yyyy HH:mm", { locale: it })}
          {showDeviceInfo && alert.serial_number && (
            <>
              <span className="opacity-50">•</span>
              <span>S/N: {alert.serial_number}</span>
            </>
          )}
        </p>
      </div>
      <div className="flex gap-1 flex-shrink-0 flex-wrap justify-end">
        {onCreateDelivery && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onCreateDelivery(alert)}
            title="Crea consegna giustificata da questo alert"
          >
            <Truck className="h-3 w-3 mr-1" />Consegna
          </Button>
        )}
        {onResolve && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onResolve(alert.id)}
            title="Marca come risolto"
          >
            <CheckCircle2 className="h-3 w-3 mr-1" />Risolvi
          </Button>
        )}
        {onMute && (
          <MuteAlertPopover
            currentLevel={currentLevel}
            alertType={alert.alert_type}
            onConfirm={(payload) => onMute(alert.id, payload)}
          />
        )}
        {onAck && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onAck(alert.id)}
            title="Conferma presa visione"
          >
            <Eye className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  );
}

export function AlertsToManagePanel({
  alerts,
  onResolve,
  onCreateDelivery,
  onMute,
  onAck,
  onViewAll,
  compact = false,
  maxItems,
  groupByDevice = false,
  title = "Alert da Gestire",
  emptyMessage = "Nessun alert da gestire",
  showDeviceInfo,
}: AlertsToManagePanelProps) {
  const [expandedDevices, setExpandedDevices] = useState<Record<string, boolean>>({});

  const total = alerts.length;
  const visibleAlerts = useMemo(() => {
    if (compact && maxItems) return alerts.slice(0, maxItems);
    return alerts;
  }, [alerts, compact, maxItems]);

  const grouped = useMemo(() => {
    if (!groupByDevice) return null;
    const map = new Map<string, { key: string; serial?: string | null; model?: string | null; alerts: AlertItem[] }>();
    for (const a of visibleAlerts) {
      const key = a.serial_number || a.mps_device_id || "unknown";
      if (!map.has(key)) {
        map.set(key, {
          key,
          serial: a.serial_number,
          model: a.details?.device_model,
          alerts: [],
        });
      }
      map.get(key)!.alerts.push(a);
    }
    return Array.from(map.values()).sort((x, y) => y.alerts.length - x.alerts.length);
  }, [visibleAlerts, groupByDevice]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle
              className={cn(
                "h-5 w-5",
                total === 0 ? "text-muted-foreground" : "text-yellow-600",
              )}
            />
            {title}
            {total > 0 && (
              <Badge variant="destructive" className="ml-1 h-5 px-2">
                {total}
              </Badge>
            )}
          </CardTitle>
          {compact && total > (maxItems ?? 0) && onViewAll && (
            <Button size="sm" variant="ghost" onClick={onViewAll} className="text-xs">
              Vedi tutti ({total})
              <ChevronRight className="h-3 w-3 ml-1" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <CheckCircle2 className="h-12 w-12 mx-auto mb-2 text-green-600 opacity-60" />
            <p className="text-sm">{emptyMessage}</p>
          </div>
        ) : groupByDevice && grouped ? (
          <div className="space-y-3">
            {grouped.map((g) => {
              const isExpanded = expandedDevices[g.key] !== false; // default open
              return (
                <div key={g.key} className="border rounded-lg overflow-hidden">
                  <button
                    type="button"
                    className="w-full flex items-center justify-between p-2.5 bg-muted/40 hover:bg-muted/70 transition-colors text-left"
                    onClick={() =>
                      setExpandedDevices((prev) => ({ ...prev, [g.key]: !isExpanded }))
                    }
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 flex-shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 flex-shrink-0" />
                      )}
                      <span className="font-semibold text-sm truncate">
                        {g.model || "Dispositivo"}
                        {g.serial && (
                          <span className="text-xs text-muted-foreground ml-2 font-normal">
                            S/N {g.serial}
                          </span>
                        )}
                      </span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {g.alerts.length}
                    </Badge>
                  </button>
                  {isExpanded && (
                    <div className="p-2 space-y-2 bg-background">
                      {g.alerts.map((a) => (
                        <AlertRow
                          key={a.id}
                          alert={a}
                          onResolve={onResolve}
                          onCreateDelivery={onCreateDelivery}
                          onMute={onMute}
                          onAck={onAck}
                          showDeviceInfo={false}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleAlerts.map((alert) => (
              <AlertRow
                key={alert.id}
                alert={alert}
                onResolve={onResolve}
                onCreateDelivery={onCreateDelivery}
                onMute={onMute}
                onAck={onAck}
                showDeviceInfo={showDeviceInfo}
              />
            ))}
            {compact && total > visibleAlerts.length && onViewAll && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onViewAll}
                className="w-full text-xs"
              >
                Vedi altri {total - visibleAlerts.length} alert
                <ChevronRight className="h-3 w-3 ml-1" />
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default AlertsToManagePanel;
