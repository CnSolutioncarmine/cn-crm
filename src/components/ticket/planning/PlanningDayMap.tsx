import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useAppSettingsObject } from "@/hooks/useAppSettings";
import { useGeocoding } from "@/hooks/useGeocoding";
import { usePlanningRouteOptimizer } from "@/hooks/usePlanningRouteOptimizer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, Navigation, Clock, MapPin, Route, ExternalLink, Loader2 } from "lucide-react";
import type { PlanningTicket, PlanningTechnician } from "./PlanningGrid";
import { calculateDistanceKm } from "@/lib/geoUtils";

interface PlanningDayMapProps {
  tickets: PlanningTicket[];
  technicians: PlanningTechnician[];
  selectedTechId?: string;
  hqLat?: number;
  hqLon?: number;
  onClose: () => void;
}

const priorityColors: Record<string, string> = {
  bassa: "#4ade80",
  normale: "#60a5fa",
  alta: "#fb923c",
  fermo_macchina: "#ef4444",
};

interface GeocodedCoord {
  lat: number;
  lon: number;
}

export function PlanningDayMap({ tickets, technicians, selectedTechId, hqLat, hqLon, onClose }: PlanningDayMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const { settings } = useAppSettingsObject();
  const token = settings?.mapbox_token || "";
  const { geocodeAddress } = useGeocoding();
  const { optimize, optimizedRoute, isOptimizing } = usePlanningRouteOptimizer();
  const [activeTech, setActiveTech] = useState(selectedTechId || technicians[0]?.id || "");
  const [geocodedCoords, setGeocodedCoords] = useState<Map<string, GeocodedCoord>>(new Map());
  const [isGeocoding, setIsGeocoding] = useState(false);

  const techTickets = useMemo(() =>
    tickets.filter(t => t.assigned_to === activeTech && t.scheduled_time)
      .sort((a, b) => (a.scheduled_time || "").localeCompare(b.scheduled_time || "")),
    [tickets, activeTech]
  );

  // Geocode tickets on tech change
  useEffect(() => {
    if (!token || techTickets.length === 0) return;
    let cancelled = false;
    
    const doGeocode = async () => {
      setIsGeocoding(true);
      const newCoords = new Map<string, GeocodedCoord>(geocodedCoords);
      
      for (const ticket of techTickets) {
        if (cancelled) break;
        if (newCoords.has(ticket.id)) continue;
        
        // Try existing coords first
        const existingLat = (ticket as any).client_latitude;
        const existingLon = (ticket as any).client_longitude;
        if (existingLat && existingLon) {
          newCoords.set(ticket.id, { lat: existingLat, lon: existingLon });
          continue;
        }
        
        // Geocode from address
        const address = ticket.installation_address;
        if (!address) continue;
        
        const result = await geocodeAddress(address);
        if (result && !cancelled) {
          newCoords.set(ticket.id, { lat: result.lat, lon: result.lon });
        }
      }
      
      if (!cancelled) {
        setGeocodedCoords(newCoords);
        setIsGeocoding(false);
      }
    };
    
    doGeocode();
    return () => { cancelled = true; };
  }, [token, techTickets, geocodeAddress]);

  // Build points from geocoded coords
  const points = useMemo(() =>
    techTickets
      .map(t => {
        const coord = geocodedCoords.get(t.id);
        if (!coord) return null;
        return {
          id: t.id,
          lat: coord.lat,
          lon: coord.lon,
          label: t.client_name,
          time: t.scheduled_time?.slice(0, 5),
        };
      })
      .filter(Boolean) as Array<{ id: string; lat: number; lon: number; label: string; time?: string }>,
    [techTickets, geocodedCoords]
  );

  // Calculate distances between consecutive stops
  const legDistances = useMemo(() => {
    const legs: Array<{ fromId: string; toId: string; distanceKm: number; durationMin: number }> = [];
    const orderedPoints = optimizedRoute?.order || points;
    
    // HQ to first point
    if (hqLat && hqLon && orderedPoints.length > 0) {
      const first = orderedPoints[0];
      const km = calculateDistanceKm(hqLat, hqLon, first.lat, first.lon) * 1.35;
      legs.push({ fromId: "hq", toId: first.id, distanceKm: Math.round(km * 10) / 10, durationMin: Math.round(km * 1.2) });
    }
    
    for (let i = 0; i < orderedPoints.length - 1; i++) {
      const from = orderedPoints[i];
      const to = orderedPoints[i + 1];
      const km = calculateDistanceKm(from.lat, from.lon, to.lat, to.lon) * 1.35;
      legs.push({ fromId: from.id, toId: to.id, distanceKm: Math.round(km * 10) / 10, durationMin: Math.round(km * 1.2) });
    }
    
    return legs;
  }, [points, optimizedRoute, hqLat, hqLon]);

  // Initialize map
  useEffect(() => {
    if (!mapRef.current || !token) return;
    mapboxgl.accessToken = token;

    const map = new mapboxgl.Map({
      container: mapRef.current,
      style: "mapbox://styles/mapbox/light-v11",
      center: [hqLon || 11.25, hqLat || 43.77],
      zoom: 10,
    });
    mapInstance.current = map;
    map.addControl(new mapboxgl.NavigationControl(), "top-right");

    return () => map.remove();
  }, [token]);

  // Update markers when geocoded coords change
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    // Clear old markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const bounds = new mapboxgl.LngLatBounds();

    // HQ marker
    if (hqLat && hqLon) {
      const hqMarker = new mapboxgl.Marker({ color: "#6366f1" })
        .setLngLat([hqLon, hqLat])
        .setPopup(new mapboxgl.Popup().setHTML("<strong>Sede</strong>"))
        .addTo(map);
      markersRef.current.push(hqMarker);
      bounds.extend([hqLon, hqLat]);
    }

    // Ticket markers
    const displayOrder = optimizedRoute?.order || points;
    techTickets.forEach((ticket) => {
      const coord = geocodedCoords.get(ticket.id);
      if (!coord) return;

      const orderIdx = displayOrder.findIndex(p => p.id === ticket.id);
      const displayNum = orderIdx >= 0 ? orderIdx + 1 : "?";
      
      bounds.extend([coord.lon, coord.lat]);
      const color = priorityColors[ticket.priority] || "#9ca3af";

      const el = document.createElement("div");
      el.className = "flex items-center justify-center";
      el.style.cssText = `width:28px;height:28px;border-radius:50%;background:${color};color:white;font-size:11px;font-weight:bold;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);cursor:pointer;`;
      el.textContent = `${displayNum}`;

      const marker = new mapboxgl.Marker(el)
        .setLngLat([coord.lon, coord.lat])
        .setPopup(
          new mapboxgl.Popup({ offset: 15 }).setHTML(
            `<div style="font-size:12px">
              <strong>${ticket.client_name}</strong><br/>
              ${ticket.scheduled_time?.slice(0, 5) || ""} - ${ticket.ticket_type || ""}<br/>
              <em>${ticket.installation_address || ""}</em>
            </div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    });

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, { padding: 60, maxZoom: 14 });
    }
  }, [geocodedCoords, techTickets, hqLat, hqLon, optimizedRoute, points]);

  // Draw route line on map
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    const drawRoute = () => {
      // Remove existing route
      if (map.getLayer("route-line")) map.removeLayer("route-line");
      if (map.getSource("route-source")) map.removeSource("route-source");

      if (!optimizedRoute?.geometry) return;

      map.addSource("route-source", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: optimizedRoute.geometry,
        },
      });

      map.addLayer({
        id: "route-line",
        type: "line",
        source: "route-source",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#6366f1",
          "line-width": 4,
          "line-opacity": 0.7,
        },
      });
    };

    if (map.isStyleLoaded()) {
      drawRoute();
    } else {
      map.on("style.load", drawRoute);
    }
  }, [optimizedRoute]);

  // Handle optimize click
  const handleOptimize = useCallback(() => {
    if (!hqLat || !hqLon || points.length === 0) return;
    optimize({ lat: hqLat, lon: hqLon }, points);
  }, [hqLat, hqLon, points, optimize]);

  // Open Google Maps with the route
  const openGoogleMaps = useCallback(() => {
    const orderedPoints = optimizedRoute?.order || points;
    if (orderedPoints.length === 0) return;

    const allCoords: string[] = [];
    if (hqLat && hqLon) allCoords.push(`${hqLat},${hqLon}`);
    orderedPoints.forEach(p => allCoords.push(`${p.lat},${p.lon}`));

    const origin = allCoords[0];
    const destination = allCoords[allCoords.length - 1];
    const waypoints = allCoords.slice(1, -1).join("|");

    let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
    if (waypoints) url += `&waypoints=${waypoints}`;
    url += `&travelmode=driving`;

    window.open(url, "_blank");
  }, [optimizedRoute, points, hqLat, hqLon]);

  // Get the display order for sidebar
  const displayTickets = useMemo(() => {
    if (optimizedRoute?.order) {
      return optimizedRoute.order
        .map(p => techTickets.find(t => t.id === p.id))
        .filter(Boolean) as PlanningTicket[];
    }
    return techTickets;
  }, [optimizedRoute, techTickets]);

  if (!token) {
    return (
      <div className="border rounded-lg p-8 text-center text-muted-foreground">
        <MapPin className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p>Token Mapbox non configurato. Configura il token nelle impostazioni.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={onClose}>Chiudi</Button>
      </div>
    );
  }

  return (
    <div className="border rounded-lg overflow-hidden bg-card mb-4">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary" />
          <span className="font-semibold text-sm">Mappa Giornaliera</span>
          <div className="flex gap-1 ml-2">
            {technicians.map(tech => (
              <Button
                key={tech.id}
                variant={activeTech === tech.id ? "default" : "ghost"}
                size="sm"
                className="h-6 text-xs px-2"
                onClick={() => setActiveTech(tech.id)}
              >
                {tech.name.split(" ")[0]}
              </Button>
            ))}
          </div>
          {isGeocoding && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground ml-2">
              <Loader2 className="h-3 w-3 animate-spin" />
              Geocoding...
            </div>
          )}
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex">
        {/* Map */}
        <div ref={mapRef} className="flex-1 h-[400px]" />

        {/* Sidebar with route info */}
        <div className="w-60 border-l p-3 overflow-auto h-[400px] space-y-3">
          {/* Optimize button */}
          <Button
            size="sm"
            className="w-full"
            onClick={handleOptimize}
            disabled={isOptimizing || points.length < 2 || !hqLat || !hqLon}
          >
            {isOptimizing ? (
              <><Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />Calcolo...</>
            ) : (
              <><Route className="h-3.5 w-3.5 mr-1" />Ottimizza Percorso</>
            )}
          </Button>

          {/* Route summary */}
          {optimizedRoute && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Navigation className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs font-semibold">Percorso ottimale</span>
              </div>
              <div className="flex gap-2 text-xs">
                <Badge variant="secondary">{optimizedRoute.totalDistanceKm} km</Badge>
                <Badge variant="secondary">{optimizedRoute.totalDurationMin} min</Badge>
              </div>
            </div>
          )}

          {/* Google Maps button */}
          {points.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full text-xs"
              onClick={openGoogleMaps}
            >
              <ExternalLink className="h-3 w-3 mr-1" />
              Apri in Google Maps
            </Button>
          )}

          {/* Ticket list with distance badges */}
          <div className="space-y-0">
            {/* HQ to first leg */}
            {legDistances.length > 0 && legDistances[0]?.fromId === "hq" && (
              <>
                <div className="border rounded p-1.5 text-xs bg-primary/5 text-center font-medium">
                  🏢 Sede
                </div>
                <LegBadge km={legDistances[0].distanceKm} min={legDistances[0].durationMin} />
              </>
            )}

            {displayTickets.map((ticket, idx) => {
              const coord = geocodedCoords.get(ticket.id);
              const hasCoord = !!coord;
              // Find leg distance AFTER this ticket
              const legIdx = legDistances.findIndex(l => l.fromId === ticket.id);
              const leg = legIdx >= 0 ? legDistances[legIdx] : null;

              return (
                <div key={ticket.id}>
                  <div className={`border rounded p-2 text-xs space-y-0.5 ${!hasCoord ? "opacity-50" : ""}`}>
                    <div className="flex items-center gap-1">
                      <div
                        className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[9px] font-bold shrink-0"
                        style={{ background: priorityColors[ticket.priority] || "#9ca3af" }}
                      >
                        {idx + 1}
                      </div>
                      <span className="font-medium truncate">{ticket.client_name}</span>
                    </div>
                    <div className="text-muted-foreground flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {ticket.scheduled_time?.slice(0, 5)}
                    </div>
                    {ticket.installation_address && (
                      <div className="text-muted-foreground truncate">{ticket.installation_address}</div>
                    )}
                    {!hasCoord && (
                      <div className="text-destructive text-[10px]">Indirizzo non geocodificato</div>
                    )}
                  </div>
                  {leg && <LegBadge km={leg.distanceKm} min={leg.durationMin} />}
                </div>
              );
            })}
          </div>

          {techTickets.length === 0 && (
            <div className="text-xs text-muted-foreground text-center py-4">
              Nessun ticket programmato
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LegBadge({ km, min }: { km: number; min: number }) {
  return (
    <div className="flex items-center justify-center gap-1 text-[9px] text-muted-foreground py-0.5">
      <Navigation className="h-2.5 w-2.5" />
      <span>{km} km</span>
      <span>·</span>
      <span>{min} min</span>
    </div>
  );
}
