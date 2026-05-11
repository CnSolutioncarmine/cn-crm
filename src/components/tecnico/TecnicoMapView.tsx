import { useRef, useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, MapPin, Navigation, Loader2, LocateFixed } from "lucide-react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useAppSettingsObject } from "@/hooks/useAppSettings";
import { useTechnicianTickets } from "@/hooks/useTechnicianTickets";
import { useGeocoding } from "@/hooks/useGeocoding";
import { isToday, parseISO, format } from "date-fns";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";

interface TecnicoMapViewProps {
  onBack: () => void;
}

const statusColors: Record<string, string> = {
  assegnato: "#ef4444",
  in_lavorazione: "#eab308",
  chiuso: "#22c55e",
  risolto: "#22c55e",
};

export function TecnicoMapView({ onBack }: TecnicoMapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  const { settings } = useAppSettingsObject();
  const mapboxToken = settings?.mapbox_token || "";
  const { data: allTickets = [] } = useTechnicianTickets();
  const { geocodeMultiple, isGeocoding } = useGeocoding();
  const { lastPosition, requestFreshFix } = useTechnicianGPS();

  const [userPos, setUserPos] = useState<{ lat: number; lon: number } | null>(null);
  const [geocoded, setGeocoded] = useState<Map<string, { lat: number; lon: number }>>(new Map());

  const todayTickets = allTickets.filter((t) => t.scheduled_date && isToday(parseISO(t.scheduled_date)));
  const tickets = todayTickets.length > 0 ? todayTickets : allTickets.filter((t) => t.status !== "chiuso" && t.status !== "risolto");

  // Read from centralized GPS hub (no own watcher → no flickering)
  useEffect(() => {
    if (lastPosition) {
      setUserPos({ lat: lastPosition.latitude, lon: lastPosition.longitude });
    } else {
      // hub not ready yet → ask for a one-shot fresh fix
      void requestFreshFix(8000).then((p) => {
        if (p) setUserPos({ lat: p.latitude, lon: p.longitude });
      });
    }
  }, [lastPosition, requestFreshFix]);

  useEffect(() => {
    if (!mapboxToken || tickets.length === 0) return;
    const addresses = tickets
      .map((t) => ({ id: t.id, address: t.client?.installation_address || null }))
      .filter((a) => a.address);
    if (addresses.length === 0) return;
    geocodeMultiple(addresses).then((results) => {
      const map = new Map<string, { lat: number; lon: number }>();
      results.forEach((val, key) => map.set(key, { lat: val.lat, lon: val.lon }));
      setGeocoded(map);
    });
  }, [mapboxToken, tickets.length]);

  useEffect(() => {
    if (!mapRef.current || !mapboxToken || mapInstance.current) return;
    mapboxgl.accessToken = mapboxToken;
    const map = new mapboxgl.Map({
      container: mapRef.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: userPos ? [userPos.lon, userPos.lat] : [12.4964, 41.9028],
      zoom: 10,
    });
    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    mapInstance.current = map;
    return () => { map.remove(); mapInstance.current = null; };
  }, [mapboxToken]);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (userPos) {
      const el = document.createElement("div");
      el.style.cssText = "width:16px;height:16px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 8px rgba(59,130,246,0.5)";
      markersRef.current.push(new mapboxgl.Marker(el).setLngLat([userPos.lon, userPos.lat]).addTo(map));
    }

    const bounds = new mapboxgl.LngLatBounds();
    let hasPoints = false;

    tickets.forEach((ticket) => {
      const coords = geocoded.get(ticket.id);
      if (!coords) return;
      const color = statusColors[ticket.status] || "#6b7280";
      const el = document.createElement("div");
      el.style.cssText = `width:24px;height:24px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);cursor:pointer`;

      const addr = ticket.client?.installation_address || "";
      const scheduled = ticket.scheduled_date ? format(parseISO(ticket.scheduled_date), "HH:mm") : "";
      const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`;

      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(
        `<div style="font-family:system-ui;padding:4px">
          <strong style="font-size:13px">${ticket.client?.company_name || "Cliente"}</strong><br/>
          <span style="font-size:12px;color:#666">${ticket.subject}</span><br/>
          <span style="font-size:11px;color:#999">${addr}</span><br/>
          ${scheduled ? `<span style="font-size:11px;color:#3b82f6">🕐 ${scheduled}</span><br/>` : ""}
          <a href="${navUrl}" target="_blank" style="font-size:12px;color:#2563eb;text-decoration:underline;font-weight:600">🧭 Naviga</a>
        </div>`
      );

      markersRef.current.push(new mapboxgl.Marker(el).setLngLat([coords.lon, coords.lat]).setPopup(popup).addTo(map));
      bounds.extend([coords.lon, coords.lat]);
      hasPoints = true;
    });

    if (userPos) { bounds.extend([userPos.lon, userPos.lat]); hasPoints = true; }
    if (hasPoints) map.fitBounds(bounds, { padding: 60, maxZoom: 14 });
  }, [geocoded, userPos, tickets]);

  const showAll = useCallback(() => {
    const map = mapInstance.current;
    if (!map) return;
    const bounds = new mapboxgl.LngLatBounds();
    let has = false;
    geocoded.forEach(c => { bounds.extend([c.lon, c.lat]); has = true; });
    if (userPos) { bounds.extend([userPos.lon, userPos.lat]); has = true; }
    if (has) map.fitBounds(bounds, { padding: 60, maxZoom: 14 });
  }, [geocoded, userPos]);

  const centerOnUser = () => {
    if (userPos && mapInstance.current) mapInstance.current.flyTo({ center: [userPos.lon, userPos.lat], zoom: 14 });
  };

  if (!mapboxToken) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="p-4 border-b border-border bg-card">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
            <MapPin className="h-5 w-5 text-primary" />
            <h1 className="font-semibold">Mappa Clienti</h1>
          </div>
        </div>
        <div className="p-4 text-center text-muted-foreground py-20">
          <MapPin className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>Token Mapbox non configurato</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
            <MapPin className="h-5 w-5 text-primary" />
            <h1 className="font-semibold">Mappa Clienti</h1>
          </div>
          <div className="flex items-center gap-2">
            {isGeocoding && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            <Badge variant="secondary">{tickets.length} ticket</Badge>
          </div>
        </div>
      </div>

      <div className="px-4 py-2 flex items-center gap-3 border-b text-xs">
        <div className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-red-500 inline-block" /> Da fare</div>
        <div className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-yellow-500 inline-block" /> In corso</div>
        <div className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-green-500 inline-block" /> Completato</div>
        <div className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-blue-500 inline-block" /> Tu</div>
      </div>

      <div className="flex-1 relative">
        <div ref={mapRef} className="absolute inset-0" />
        <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-2">
          <Button size="icon" variant="secondary" className="shadow-lg" onClick={showAll}>
            <LocateFixed className="h-5 w-5" />
          </Button>
          {userPos && (
            <Button size="icon" variant="secondary" className="shadow-lg" onClick={centerOnUser}>
              <Navigation className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
