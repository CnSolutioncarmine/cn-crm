import { useState } from "react";
import { useTechnicianTickets } from "@/hooks/useTechnicianTickets";
import { usePlanningRouteOptimizer } from "@/hooks/usePlanningRouteOptimizer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Navigation, MapPin, Clock, Route, ExternalLink, Copy, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import { isToday, parseISO } from "date-fns";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";

const statusBadge: Record<string, { label: string; className: string }> = {
  assegnato: { label: "Da fare", className: "bg-destructive/10 text-destructive" },
  in_lavorazione: { label: "In corso", className: "bg-yellow-500/10 text-yellow-600" },
  chiuso: { label: "Fatto", className: "bg-green-500/10 text-green-600" },
  risolto: { label: "Fatto", className: "bg-green-500/10 text-green-600" },
};

export function TecnicoRouteOptimizer() {
  const { data: allTickets, isLoading } = useTechnicianTickets();
  const { optimize, optimizedRoute, isOptimizing, hasToken } = usePlanningRouteOptimizer();
  const [userPosition, setUserPosition] = useState<{ lat: number; lon: number } | null>(null);
  const gps = useTechnicianGPS();

  const todayTickets = (allTickets ?? []).filter(t => {
    if (t.status === "chiuso" || t.status === "risolto") return false;
    if (t.scheduled_date) return isToday(parseISO(t.scheduled_date));
    return t.status === "assegnato" || t.status === "in_lavorazione";
  });

  const handleOptimize = async () => {
    try {
      const fix = await gps.requestFreshFix(10000);
      if (!fix) {
        toast.error("Impossibile rilevare la posizione GPS");
        return;
      }
      const origin = { lat: fix.latitude, lon: fix.longitude };
      setUserPosition(origin);
      const waypoints = todayTickets
        .filter(t => t.client?.installation_address)
        .map(t => ({ id: t.id, lat: 0, lon: 0, label: t.client?.company_name ?? t.subject }));
      if (waypoints.length === 0) { toast.error("Nessun ticket con indirizzo"); return; }
      const result = await optimize(origin, waypoints);
      if (result) toast.success("Percorso ottimizzato!");
      else toast.error("Impossibile ottimizzare");
    } catch { toast.error("Impossibile rilevare la posizione GPS"); }
  };

  const openGoogleMaps = (address?: string) => {
    if (!address) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=driving`;
    window.open(url, "_blank");
  };

  const copyAddress = (address?: string) => {
    if (!address) return;
    navigator.clipboard.writeText(address);
    toast.success("Indirizzo copiato");
  };

  const openFullRoute = () => {
    if (!optimizedRoute || !userPosition) return;
    const origin = `${userPosition.lat},${userPosition.lon}`;
    const waypoints = optimizedRoute.order.map(p => `${p.lat},${p.lon}`).join("|");
    const dest = optimizedRoute.order.length > 0
      ? `${optimizedRoute.order[optimizedRoute.order.length - 1].lat},${optimizedRoute.order[optimizedRoute.order.length - 1].lon}`
      : origin;
    window.open(`https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&waypoints=${waypoints}&travelmode=driving`, "_blank");
  };

  if (isLoading) return <div className="p-4"><Skeleton className="h-40" /></div>;

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Route className="h-5 w-5" /> Visite di Oggi
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-3">{todayTickets.length} ticket da visitare</p>
          <Button className="w-full" onClick={handleOptimize} disabled={isOptimizing || todayTickets.length === 0 || !hasToken}>
            <Navigation className="h-4 w-4 mr-2" />
            {isOptimizing ? "Calcolo..." : "Calcola Percorso Ottimale"}
          </Button>
          {!hasToken && <p className="text-xs text-muted-foreground mt-2">Token Mapbox non configurato</p>}
        </CardContent>
      </Card>

      {/* Optimized Route */}
      {optimizedRoute && (
        <>
          <div className="flex gap-2">
            <Badge variant="outline" className="flex-1 justify-center py-2">
              <MapPin className="h-3 w-3 mr-1" /> {optimizedRoute.totalDistanceKm} km
            </Badge>
            <Badge variant="outline" className="flex-1 justify-center py-2">
              <Clock className="h-3 w-3 mr-1" /> {optimizedRoute.totalDurationMin} min
            </Badge>
          </div>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Ordine Ottimizzato</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {optimizedRoute.order.map((point, idx) => (
                <div key={point.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                  <div className="h-7 w-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold shrink-0">{idx + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{point.label}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Button className="w-full" variant="outline" onClick={openFullRoute}>
            <ExternalLink className="h-4 w-4 mr-2" /> Apri in Google Maps
          </Button>
        </>
      )}

      {/* Current order with enhancements */}
      {!optimizedRoute && todayTickets.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Ordine Attuale</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {todayTickets.map((t, idx) => {
              const badge = statusBadge[t.status];
              return (
                <div key={t.id} className="border-b border-border last:border-0 pb-3 last:pb-0">
                  <div className="flex items-start gap-3">
                    <div className="h-7 w-7 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-sm font-bold shrink-0">{idx + 1}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{t.client?.company_name ?? t.subject}</p>
                        {badge && <Badge variant="outline" className={`text-[10px] shrink-0 ${badge.className}`}>{badge.label}</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{t.client?.installation_address || "Indirizzo N/D"}</p>
                      {t.scheduled_time && <p className="text-xs text-muted-foreground">🕐 {t.scheduled_time}</p>}
                    </div>
                  </div>
                  {t.client?.installation_address && (
                    <div className="flex gap-2 mt-2 ml-10">
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => openGoogleMaps(t.client?.installation_address)}>
                        <Navigation className="h-3 w-3 mr-1" /> Naviga
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => copyAddress(t.client?.installation_address)}>
                        <Copy className="h-3 w-3 mr-1" /> Copia
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
