import { useMemo, useState } from "react";
import { useTeamActivityFeed, type TecnicoEvent } from "@/hooks/useTeamActivityFeed";
import { useTeamLiveLocations, technicianLiveStatus } from "@/hooks/useTeamLiveLocations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Activity, AlertTriangle, Camera, FileSignature, Navigation, RefreshCw, Ticket as TicketIcon, Wifi, Loader2, Users, ShieldAlert, FolderSync } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

const CATEGORY_META: Record<string, { label: string; icon: typeof Activity; color: string }> = {
  session: { label: "Sessione", icon: Wifi, color: "bg-emerald-500/10 text-emerald-600" },
  ticket: { label: "Ticket", icon: TicketIcon, color: "bg-blue-500/10 text-blue-600" },
  signature: { label: "Firma", icon: FileSignature, color: "bg-purple-500/10 text-purple-600" },
  sos: { label: "SOS", icon: ShieldAlert, color: "bg-red-500/10 text-red-600" },
  navigation: { label: "Navigazione", icon: Navigation, color: "bg-cyan-500/10 text-cyan-600" },
  sync: { label: "Sync", icon: FolderSync, color: "bg-amber-500/10 text-amber-600" },
  error: { label: "Errore", icon: AlertTriangle, color: "bg-red-500/10 text-red-600" },
  offline: { label: "Offline", icon: Wifi, color: "bg-muted text-muted-foreground" },
  general: { label: "Generale", icon: Activity, color: "bg-muted text-muted-foreground" },
};

function eventLabel(ev: TecnicoEvent): string {
  const map: Record<string, string> = {
    gps_hub_start: "GPS attivato",
    gps_hub_error: "Errore GPS",
    ticket_opened: "Ticket aperto",
    intervention_started: "Intervento iniziato",
    intervention_ended: "Intervento concluso",
    photo_uploaded: "Foto caricata",
    signature_captured: "Firma raccolta",
    sync_started: "Sync iniziato",
    sync_completed: "Sync completato",
    sync_failed: "Sync fallito",
    heartbeat: "Heartbeat",
  };
  return map[ev.event_name] ?? ev.event_name.replace(/_/g, " ");
}

export default function TeamAttivitaLive() {
  const [filter, setFilter] = useState<string>("all");
  const category = filter === "all" ? undefined : filter === "errors" ? "error" : filter;
  const { data: events = [], isLoading, refetch, isFetching } = useTeamActivityFeed({
    category,
    limit: 200,
  });
  const { data: locations = [] } = useTeamLiveLocations();

  const kpis = useMemo(() => {
    const online = locations.filter(
      (l) => technicianLiveStatus(l).variant !== "offline",
    ).length;
    const onTicket = locations.filter((l) => l.active_ticket_id).length;
    const errors24h = events.filter(
      (e) =>
        e.event_category === "error" &&
        Date.now() - new Date(e.created_at).getTime() < 24 * 3600_000,
    ).length;
    const syncFails = events.filter((e) => e.event_name === "sync_failed").length;
    return { online, onTicket, errors24h, syncFails };
  }, [locations, events]);

  const groupedByEmployee = useMemo(() => {
    const map = new Map<string, TecnicoEvent[]>();
    events.forEach((e) => {
      const key = e.employee_id ?? "unknown";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    });
    return Array.from(map.entries())
      .map(([k, list]) => ({
        employeeId: k,
        employee: list[0]?.employee,
        events: list.slice(0, 25),
        lastEventAt: list[0]?.created_at,
      }))
      .sort((a, b) => (b.lastEventAt ?? "").localeCompare(a.lastEventAt ?? ""));
  }, [events]);

  return (
    <div className="container py-6 space-y-6 max-w-7xl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Activity className="h-6 w-6 text-primary" />
            Attività Tecnici Live
          </h1>
          <p className="text-sm text-muted-foreground">
            Cosa sta facendo ogni tecnico in tempo reale.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1" />}
          Aggiorna
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <Users className="h-3 w-3" /> Tecnici online
            </div>
            <div className="text-2xl font-bold">{kpis.online}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <TicketIcon className="h-3 w-3" /> Su ticket ora
            </div>
            <div className="text-2xl font-bold">{kpis.onTicket}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" /> Errori 24h
            </div>
            <div className="text-2xl font-bold text-destructive">{kpis.errors24h}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <FolderSync className="h-3 w-3" /> Sync falliti
            </div>
            <div className="text-2xl font-bold">{kpis.syncFails}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList>
          <TabsTrigger value="all">Tutti</TabsTrigger>
          <TabsTrigger value="ticket">Ticket</TabsTrigger>
          <TabsTrigger value="session">Sessione</TabsTrigger>
          <TabsTrigger value="signature">Firme</TabsTrigger>
          <TabsTrigger value="sync">Sync</TabsTrigger>
          <TabsTrigger value="errors">Solo errori</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Feed grouped by technician */}
      {isLoading ? (
        <div className="text-center py-10 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mx-auto" />
        </div>
      ) : groupedByEmployee.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Nessuna attività registrata.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {groupedByEmployee.map(({ employeeId, employee, events: list, lastEventAt }) => (
            <Card key={employeeId}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center justify-between">
                  <span>
                    {employee
                      ? `${employee.first_name} ${employee.last_name}`
                      : "Sconosciuto"}
                  </span>
                  {lastEventAt && (
                    <span className="text-xs text-muted-foreground font-normal">
                      {formatDistanceToNow(new Date(lastEventAt), { addSuffix: true, locale: it })}
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 max-h-[420px] overflow-y-auto">
                {list.map((ev) => {
                  const meta = CATEGORY_META[ev.event_category] ?? CATEGORY_META.general;
                  const Icon = meta.icon;
                  return (
                    <div
                      key={ev.id}
                      className="flex items-start gap-2 text-sm border-b pb-2 last:border-0"
                    >
                      <div
                        className={cn(
                          "p-1.5 rounded-md flex-shrink-0",
                          meta.color,
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{eventLabel(ev)}</div>
                        {ev.ticket && (
                          <div className="text-xs text-muted-foreground truncate">
                            {ev.ticket.ticket_number} · {ev.ticket.subject}
                          </div>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {formatDistanceToNow(new Date(ev.created_at), { locale: it })}
                      </span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}