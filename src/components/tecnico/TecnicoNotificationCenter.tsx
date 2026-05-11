import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, BellRing, AlertTriangle, Car, Clock, Wrench, CheckCircle, Eye, UserX, RotateCcw, Target, Euro } from "lucide-react";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, parseISO, differenceInDays, differenceInHours, isPast } from "date-fns";
import { it } from "date-fns/locale";
import { useSmartNotifications, type SmartNotification } from "@/hooks/useSmartNotifications";

interface TecnicoNotificationCenterProps {
  onBack: () => void;
}

interface SmartAlert {
  id: string;
  type: "vehicle" | "sla" | "tools" | "info";
  title: string;
  message: string;
  severity: "high" | "medium" | "low";
  date?: string;
}

export function TecnicoNotificationCenter({ onBack }: TecnicoNotificationCenterProps) {
  const { data: employee } = useCurrentEmployee();
  const queryClient = useQueryClient();
  const { data: smartNotifs = [] } = useSmartNotifications();

  // DB notifications
  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["tech_notifications", employee?.id],
    queryFn: async () => {
      if (!employee?.user_id) return [];
      // Mostra SOLO le notifiche destinate a questo tecnico (user_id match).
      // Le notifiche generiche di azienda (user_id NULL) non vengono mostrate
      // qui per evitare che un tecnico veda quelle degli altri.
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", employee.user_id)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data || [];
    },
    enabled: !!employee?.user_id,
  });

  // Vehicle deadlines
  const { data: vehicle } = useQuery({
    queryKey: ["my_vehicle_alerts", employee?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("company_vehicles")
        .select("*")
        .eq("assigned_employee_id", employee!.id)
        .eq("status", "attivo")
        .maybeSingle();
      return data;
    },
    enabled: !!employee?.id,
  });

  // SLA tickets
  const { data: slaTickets = [] } = useQuery({
    queryKey: ["sla_risk_tickets", employee?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets")
        .select("id, subject, sla_due_at")
        .eq("assigned_to", employee!.id)
        .in("status", ["assegnato", "in_lavorazione"])
        .not("sla_due_at", "is", null);
      return data || [];
    },
    enabled: !!employee?.id,
  });

  const markAsRead = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tech_notifications"] }),
  });

  // Generate smart alerts
  const smartAlerts = useMemo(() => {
    const alerts: SmartAlert[] = [];

    if (vehicle) {
      const checkDeadline = (label: string, date: string | null) => {
        if (!date) return;
        const d = new Date(date);
        const days = differenceInDays(d, new Date());
        if (days <= 30) {
          alerts.push({
            id: `vehicle_${label}`,
            type: "vehicle",
            title: isPast(d) ? `${label} SCADUTO` : `${label} in scadenza`,
            message: isPast(d) ? `Scaduto il ${format(d, "dd/MM/yyyy")}` : `Scade tra ${days} giorni`,
            severity: isPast(d) || days <= 7 ? "high" : "medium",
            date: date,
          });
        }
      };
      checkDeadline("Assicurazione", vehicle.insurance_expiry);
      checkDeadline("Bollo", vehicle.tax_expiry);
      checkDeadline("Revisione", vehicle.revision_expiry);
    }

    slaTickets.forEach((t: any) => {
      if (!t.sla_due_at) return;
      const hoursLeft = differenceInHours(new Date(t.sla_due_at), new Date());
      if (hoursLeft <= 2 && hoursLeft > 0) {
        alerts.push({
          id: `sla_${t.id}`,
          type: "sla",
          title: "SLA a rischio",
          message: `"${t.subject}" scade tra ${hoursLeft}h`,
          severity: "high",
        });
      } else if (hoursLeft <= 0) {
        alerts.push({
          id: `sla_expired_${t.id}`,
          type: "sla",
          title: "SLA SCADUTO",
          message: `"${t.subject}" ha superato l'SLA`,
          severity: "high",
        });
      }
    });

    // Tools check
    const today = format(new Date(), "yyyy-MM-dd");
    const toolsKey = employee?.id ? `tools_check_${today}_${employee.id}` : null;
    if (toolsKey) {
      try {
        const saved = localStorage.getItem(toolsKey);
        if (!saved) {
          alerts.push({
            id: "tools_check",
            type: "tools",
            title: "Verifica attrezzi",
            message: "Non hai ancora completato la verifica attrezzi di oggi",
            severity: "low",
          });
        }
      } catch {}
    }

    return alerts;
  }, [vehicle, slaTickets, employee?.id]);

  const severityIcon = (severity: string) => {
    if (severity === "high") return <AlertTriangle className="h-4 w-4 text-destructive" />;
    if (severity === "medium") return <Clock className="h-4 w-4 text-yellow-500" />;
    return <BellRing className="h-4 w-4 text-muted-foreground" />;
  };

  const typeIcon = (type: string) => {
    if (type === "vehicle") return <Car className="h-4 w-4" />;
    if (type === "sla") return <Clock className="h-4 w-4" />;
    if (type === "tools") return <Wrench className="h-4 w-4" />;
    if (type === "idle_tech") return <UserX className="h-4 w-4" />;
    if (type === "reopened") return <RotateCcw className="h-4 w-4" />;
    if (type === "sla_breach") return <Target className="h-4 w-4" />;
    if (type === "forfait_pending") return <Euro className="h-4 w-4" />;
    return <BellRing className="h-4 w-4" />;
  };

  const unreadCount = notifications.filter((n: any) => !n.is_read).length + smartAlerts.filter(a => a.severity === "high").length + smartNotifs.filter(n => n.severity === "high").length;

  // Merge smart notifications from hook (B)
  const allSmartAlerts = [
    ...smartAlerts,
    ...smartNotifs.map((n): SmartAlert => ({
      id: n.id,
      type: n.type as SmartAlert["type"],
      title: n.title,
      message: n.message,
      severity: n.severity,
    })),
  ];

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
            <BellRing className="h-5 w-5 text-primary" />
            <h1 className="font-semibold">Notifiche</h1>
          </div>
          {unreadCount > 0 && <Badge variant="destructive">{unreadCount}</Badge>}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Smart alerts */}
          {allSmartAlerts.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase">Avvisi intelligenti</h3>
              <div className="space-y-2">
                {allSmartAlerts.map(a => (
                  <Card key={a.id} className={a.severity === "high" ? "border-destructive/50" : ""}>
                    <CardContent className="py-3 px-4 flex items-start gap-3">
                      <div className="mt-0.5">{severityIcon(a.severity)}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{a.title}</p>
                        <p className="text-xs text-muted-foreground">{a.message}</p>
                      </div>
                      {typeIcon(a.type)}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* DB notifications */}
          {isLoading ? (
            [1, 2, 3].map(i => <Skeleton key={i} className="h-16" />)
          ) : notifications.length > 0 ? (
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase">Notifiche sistema</h3>
              <div className="space-y-2">
                {notifications.map((n: any) => (
                  <Card key={n.id} className={!n.is_read ? "border-primary/30 bg-primary/5" : ""}>
                    <CardContent className="py-3 px-4 flex items-start gap-3">
                      <BellRing className={`h-4 w-4 mt-0.5 ${!n.is_read ? "text-primary" : "text-muted-foreground"}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{n.title}</p>
                        <p className="text-xs text-muted-foreground">{n.message}</p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {format(parseISO(n.created_at), "dd MMM HH:mm", { locale: it })}
                        </p>
                      </div>
                      {!n.is_read && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => markAsRead.mutate(n.id)}>
                          <Eye className="h-3 w-3" />
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ) : allSmartAlerts.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <CheckCircle className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p>Nessuna notifica</p>
            </div>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
