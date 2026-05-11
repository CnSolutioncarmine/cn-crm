import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Navigation, ExternalLink, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSettingsObject } from "@/hooks/useAppSettings";
import { getRouteInfo, formatDistance } from "@/lib/geoUtils";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

interface DeviceLocationMapProps {
  machineId: string | null;
  clientId: string | null;
}

interface LocationData {
  lat: number;
  lon: number;
  address: string;
  city: string | null;
  source: "machine" | "client_location" | "client";
  locationName?: string | null;
}

export function DeviceLocationMap({ machineId, clientId }: DeviceLocationMapProps) {
  const { settings } = useAppSettingsObject();
  const mapboxToken = settings?.mapbox_token || "";
  const warehouseAddress = settings?.warehouse_address || "";
  const warehouseLat = settings?.warehouse_lat ? parseFloat(settings.warehouse_lat) : null;
  const warehouseLon = settings?.warehouse_lon ? parseFloat(settings.warehouse_lon) : null;
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: number; durationFormatted: string } | null>(null);

  const { data: location, isLoading } = useQuery({
    queryKey: ["device-location", machineId, clientId],
    queryFn: async (): Promise<LocationData | null> => {
      if (machineId) {
        const { data: machine } = await supabase
          .from("machines")
          .select("latitude, longitude, installation_address, client_location_id")
          .eq("id", machineId)
          .maybeSingle();

        if (machine?.latitude && machine?.longitude) {
          return {
            lat: machine.latitude,
            lon: machine.longitude,
            address: machine.installation_address || "",
            city: null,
            source: "machine",
          };
        }

        if (machine?.client_location_id) {
          const { data: loc } = await supabase
            .from("client_locations")
            .select("latitude, longitude, address, city, location_name")
            .eq("id", machine.client_location_id)
            .maybeSingle();
          if (loc?.latitude && loc?.longitude) {
            return {
              lat: loc.latitude,
              lon: loc.longitude,
              address: loc.address,
              city: loc.city,
              source: "client_location",
              locationName: loc.location_name,
            };
          }
        }
      }

      if (clientId) {
        const { data: client } = await supabase
          .from("clients")
          .select("latitude, longitude, installation_address, legal_address, city")
          .eq("id", clientId)
          .maybeSingle();
        if (client?.latitude && client?.longitude) {
          const lat = typeof client.latitude === "string" ? parseFloat(client.latitude) : client.latitude;
          const lon = typeof client.longitude === "string" ? parseFloat(client.longitude) : client.longitude;
          if (!isNaN(lat) && !isNaN(lon)) {
            return {
              lat,
              lon,
              address: client.installation_address || client.legal_address || "",
              city: client.city,
              source: "client",
            };
          }
        }
      }

      return null;
    },
  });

  // Initialize Mapbox map
  useEffect(() => {
    if (!mapContainer.current || !location || !mapboxToken) return;
    if (map.current) {
      map.current.remove();
      map.current = null;
    }

    mapboxgl.accessToken = mapboxToken;
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: [location.lon, location.lat],
      zoom: 13,
      attributionControl: false,
    });

    new mapboxgl.Marker({ color: "hsl(var(--primary))" })
      .setLngLat([location.lon, location.lat])
      .setPopup(new mapboxgl.Popup({ offset: 20 }).setHTML(`<strong>${location.locationName || "Sede installazione"}</strong><br/>${location.address}`))
      .addTo(map.current);

    if (warehouseLat && warehouseLon) {
      new mapboxgl.Marker({ color: "hsl(var(--muted-foreground))" })
        .setLngLat([warehouseLon, warehouseLat])
        .setPopup(new mapboxgl.Popup({ offset: 20 }).setHTML(`<strong>Magazzino tecnico</strong><br/>${warehouseAddress}`))
        .addTo(map.current);

      const bounds = new mapboxgl.LngLatBounds()
        .extend([location.lon, location.lat])
        .extend([warehouseLon, warehouseLat]);
      map.current.fitBounds(bounds, { padding: 50, maxZoom: 13 });
    }

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, [location, mapboxToken, warehouseLat, warehouseLon, warehouseAddress]);

  // Calculate distance/duration from warehouse
  useEffect(() => {
    if (!location || !warehouseLat || !warehouseLon || !mapboxToken) return;
    getRouteInfo(warehouseLat, warehouseLon, location.lat, location.lon, mapboxToken).then((info) => {
      if (info) setRouteInfo({ distanceKm: info.distanceKm, durationFormatted: info.durationFormatted });
    });
  }, [location, warehouseLat, warehouseLon, mapboxToken]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><MapPin className="h-4 w-4" />Posizione</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-48 w-full" /></CardContent>
      </Card>
    );
  }

  if (!location) {
    return (
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><MapPin className="h-4 w-4" />Posizione</CardTitle></CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">Nessuna coordinata disponibile per questa macchina o cliente.</p>
        </CardContent>
      </Card>
    );
  }

  const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lon}`;
  const wazeUrl = `https://waze.com/ul?ll=${location.lat},${location.lon}&navigate=yes`;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center gap-2"><MapPin className="h-4 w-4" />Posizione installazione</span>
          {routeInfo && (
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-[10px] font-normal gap-1">
                <Navigation className="h-3 w-3" />{formatDistance(routeInfo.distanceKm)}
              </Badge>
              <Badge variant="secondary" className="text-[10px] font-normal gap-1">
                <Clock className="h-3 w-3" />{routeInfo.durationFormatted}
              </Badge>
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {!mapboxToken ? (
          <div className="h-48 rounded-md bg-muted flex items-center justify-center text-xs text-muted-foreground">
            Token Mapbox non configurato
          </div>
        ) : (
          <div ref={mapContainer} className="h-48 w-full rounded-md overflow-hidden border" />
        )}
        <div className="text-xs space-y-1">
          {location.locationName && <div className="font-medium">{location.locationName}</div>}
          <div className="text-muted-foreground">
            {location.address}{location.city ? `, ${location.city}` : ""}
          </div>
        </div>
        <div className="flex gap-2 pt-1">
          <Button size="sm" variant="outline" className="flex-1 gap-1" asChild>
            <a href={gmapsUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3 w-3" />Google Maps
            </a>
          </Button>
          <Button size="sm" variant="outline" className="flex-1 gap-1" asChild>
            <a href={wazeUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3 w-3" />Waze
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
