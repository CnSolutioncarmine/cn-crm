import { useEffect, useMemo, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useAppSettingsObject } from "@/hooks/useAppSettings";
import {
  useTeamLiveLocations,
  technicianLiveStatus,
  useTechniciansRoster,
  type LiveTechnicianLocation,
} from "@/hooks/useTeamLiveLocations";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  MapPin,
  Users,
  Phone,
  Battery,
  BatteryCharging,
  Clock,
  Search,
  Loader2,
  Wifi,
  WifiOff,
  AlertCircle,
  HelpCircle,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  online: "#10b981",
  moving: "#3b82f6",
  onsite: "#8b5cf6",
  idle: "#f59e0b",
  offline: "#6b7280",
};

export default function TeamMappaLive() {
  const { settings } = useAppSettingsObject();
  const mapboxToken = settings?.mapbox_token || "";
  const { data: locations = [], isLoading } = useTeamLiveLocations();
  const { data: roster = [] } = useTechniciansRoster();

  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());

  const [search, setSearch] = useState("");
  const [hideOffline, setHideOffline] = useState(false);
  const [selected, setSelected] = useState<LiveTechnicianLocation | null>(null);

  const filtered = useMemo(() => {
    return locations.filter((l) => {
      if (!l.employee) return false;
      const status = technicianLiveStatus(l);
      if (hideOffline && status.variant === "offline") return false;
      if (search) {
        const q = search.toLowerCase();
        const name = `${l.employee.first_name} ${l.employee.last_name}`.toLowerCase();
        if (!name.includes(q)) return false;
      }
      return true;
    });
  }, [locations, search, hideOffline]);

  // init map
  useEffect(() => {
    if (!mapboxToken || !mapContainer.current || mapRef.current) return;
    mapboxgl.accessToken = mapboxToken;
    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: [12.4964, 41.9028],
      zoom: 5,
    });
    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, [mapboxToken]);

  // update markers when locations change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const seen = new Set<string>();
    filtered.forEach((loc) => {
      const status = technicianLiveStatus(loc);
      const color = STATUS_COLORS[status.variant];
      const initials = loc.employee
        ? `${loc.employee.first_name[0] ?? ""}${loc.employee.last_name[0] ?? ""}`
        : "?";

      seen.add(loc.id);
      let marker = markersRef.current.get(loc.id);
      if (!marker) {
        const el = document.createElement("div");
        el.className =
          "rounded-full w-10 h-10 flex items-center justify-center text-white font-semibold text-sm shadow-lg border-2 border-background cursor-pointer";
        el.style.background = color;
        el.textContent = initials;
        marker = new mapboxgl.Marker({ element: el })
          .setLngLat([Number(loc.longitude), Number(loc.latitude)])
          .addTo(map);
        el.addEventListener("click", () => setSelected(loc));
        markersRef.current.set(loc.id, marker);
      } else {
        marker.setLngLat([Number(loc.longitude), Number(loc.latitude)]);
        const el = marker.getElement();
        el.style.background = color;
      }
    });

    // remove stale markers
    markersRef.current.forEach((marker, id) => {
      if (!seen.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    });

    // fit bounds on first load
    if (filtered.length > 0 && map.getZoom() < 6) {
      const bounds = new mapboxgl.LngLatBounds();
      filtered.forEach((l) => bounds.extend([Number(l.longitude), Number(l.latitude)]));
      map.fitBounds(bounds, { padding: 80, maxZoom: 12, duration: 0 });
    }
  }, [filtered]);

  const counts = useMemo(() => {
    const c = { online: 0, moving: 0, onsite: 0, idle: 0, offline: 0 };
    locations.forEach((l) => {
      const s = technicianLiveStatus(l);
      c[s.variant] += 1;
    });
    return c;
  }, [locations]);

  // Tecnici che non hanno MAI inviato posizione (diagnostica)
  const neverSeen = useMemo(() => {
    const tracked = new Set(locations.map((l) => l.employee_id));
    return roster.filter((r) => r.has_account && !tracked.has(r.id));
  }, [roster, locations]);

  if (!mapboxToken) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Token Mapbox non configurato. Inseriscilo in Impostazioni → Generali per visualizzare la mappa live.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="border-b bg-card px-4 py-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-semibold">Mappa Tecnici Live</h1>
        </div>
        <div className="flex items-center gap-2 text-xs ml-auto flex-wrap">
          <Badge style={{ background: STATUS_COLORS.online, color: "white" }}>Online {counts.online}</Badge>
          <Badge style={{ background: STATUS_COLORS.moving, color: "white" }}>In viaggio {counts.moving}</Badge>
          <Badge style={{ background: STATUS_COLORS.onsite, color: "white" }}>Su ticket {counts.onsite}</Badge>
          <Badge style={{ background: STATUS_COLORS.idle, color: "white" }}>Inattivi {counts.idle}</Badge>
          <Badge style={{ background: STATUS_COLORS.offline, color: "white" }}>Offline {counts.offline}</Badge>
        </div>
      </div>

      {/* Filters */}
      <div className="border-b bg-card px-4 py-2 flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca tecnico…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9"
          />
        </div>
        <Button
          variant={hideOffline ? "default" : "outline"}
          size="sm"
          onClick={() => setHideOffline((v) => !v)}
        >
          {hideOffline ? <Wifi className="h-4 w-4 mr-1" /> : <WifiOff className="h-4 w-4 mr-1" />}
          {hideOffline ? "Solo online" : "Tutti"}
        </Button>
        {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>

      {/* Map + Side list */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-[280px_1fr] min-h-0">
        <aside className="hidden md:block border-r bg-card overflow-y-auto">
          {/* Tecnici tracciati */}
          {filtered.length === 0 && !isLoading && (
            <div className="p-4 text-sm text-muted-foreground text-center">
              Nessun tecnico da mostrare
            </div>
          )}
          {filtered.map((loc) => {
            const status = technicianLiveStatus(loc);
            return (
              <button
                key={loc.id}
                onClick={() => {
                  setSelected(loc);
                  mapRef.current?.flyTo({
                    center: [Number(loc.longitude), Number(loc.latitude)],
                    zoom: 14,
                  });
                }}
                className={cn(
                  "w-full text-left px-3 py-2 border-b hover:bg-accent transition-colors",
                  selected?.id === loc.id && "bg-accent",
                )}
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ background: STATUS_COLORS[status.variant] }}
                  />
                  <span className="font-medium text-sm truncate">
                    {loc.employee?.first_name} {loc.employee?.last_name}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5 ml-4.5 flex items-center gap-2">
                  <Clock className="h-3 w-3" />
                  {formatDistanceToNow(new Date(loc.last_updated), { addSuffix: true, locale: it })}
                </div>
              </button>
            );
          })}

          {/* Diagnostica: tecnici mai visti */}
          {neverSeen.length > 0 && (
            <div className="border-t-2 border-amber-500/30 bg-amber-500/5">
              <div className="px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-500 flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                Non tracciati ({neverSeen.length})
              </div>
              {neverSeen.map((t) => (
                <div
                  key={t.id}
                  className="px-3 py-2 border-b border-amber-500/10 text-sm"
                  title="Il tecnico non ha mai inviato la posizione. Verifica che abbia aperto la PWA, concesso i permessi GPS e attivato il tracking."
                >
                  <div className="flex items-center gap-2">
                    <HelpCircle className="h-3.5 w-3.5 text-amber-600 flex-shrink-0" />
                    <span className="truncate">
                      {t.first_name} {t.last_name}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground ml-5">
                    Mai visto
                  </div>
                </div>
              ))}
              <div className="px-3 py-2 text-[11px] text-muted-foreground">
                Suggerimento: chiedi al tecnico di chiudere e riaprire la PWA,
                concedere il permesso GPS e verificare il toggle "Tracking
                posizione" in Impostazioni.
              </div>
            </div>
          )}
        </aside>
        <div ref={mapContainer} className="w-full h-full" />
      </div>

      {/* Drawer */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="w-[360px] sm:w-[400px]">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>
                  {selected.employee?.first_name} {selected.employee?.last_name}
                </SheetTitle>
              </SheetHeader>
              <div className="space-y-3 mt-4">
                {(() => {
                  const s = technicianLiveStatus(selected);
                  return (
                    <Badge style={{ background: STATUS_COLORS[s.variant], color: "white" }}>
                      {s.label}
                    </Badge>
                  );
                })()}

                <div className="text-sm space-y-2">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="h-4 w-4" />
                    <span>
                      {Number(selected.latitude).toFixed(5)}, {Number(selected.longitude).toFixed(5)}
                      {selected.accuracy && ` (±${Math.round(Number(selected.accuracy))}m)`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>
                      Aggiornato {formatDistanceToNow(new Date(selected.last_updated), { addSuffix: true, locale: it })}
                    </span>
                  </div>
                  {selected.battery_level !== null && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      {selected.is_charging ? <BatteryCharging className="h-4 w-4" /> : <Battery className="h-4 w-4" />}
                      <span>{Math.round(Number(selected.battery_level) * 100)}%</span>
                    </div>
                  )}
                </div>

                {selected.active_ticket && (
                  <Card>
                    <CardContent className="pt-4">
                      <div className="text-xs text-muted-foreground">Ticket attivo</div>
                      <div className="font-medium">
                        {selected.active_ticket.ticket_number ?? "—"}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {selected.active_ticket.subject ?? ""}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {(selected.employee?.mobile || selected.employee?.phone) && (
                  <Button asChild className="w-full">
                    <a href={`tel:${selected.employee?.mobile || selected.employee?.phone}`}>
                      <Phone className="h-4 w-4 mr-2" />
                      Chiama {selected.employee?.first_name}
                    </a>
                  </Button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}