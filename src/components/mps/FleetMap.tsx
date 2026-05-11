import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Map, Maximize2, Minimize2 } from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";

// Mapbox token from env
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || "";

interface FleetMapProps {
  devices: FleetDevice[];
  onDeviceClick?: (device: FleetDevice) => void;
}

export function FleetMap({ devices, onDeviceClick }: FleetMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  // Filter devices with valid coordinates
  const devicesWithLocation = devices.filter(
    (d) => d.latitude && d.longitude
  );

  useEffect(() => {
    if (!mapContainer.current || map.current) return;
    if (!mapboxgl.accessToken) {
      setMapError("Token Mapbox non configurato");
      return;
    }

    try {
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/light-v11",
        center: [12.4964, 41.9028], // Rome as default center
        zoom: 5,
      });

      map.current.addControl(new mapboxgl.NavigationControl(), "top-right");
    } catch (error) {
      setMapError("Errore inizializzazione mappa");
      console.error("Map init error:", error);
    }

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Update markers when devices change
  useEffect(() => {
    if (!map.current) return;

    // Remove existing markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Add new markers
    devicesWithLocation.forEach((device) => {
      const el = document.createElement("div");
      el.className = "fleet-marker";
      
      // Determine marker color based on status
      let color = "#22c55e"; // green - online
      if (device.is_offline) {
        color = "#ef4444"; // red - offline
      } else {
        const minToner = Math.min(
          device.toner_black ?? 100,
          device.toner_cyan ?? 100,
          device.toner_magenta ?? 100,
          device.toner_yellow ?? 100
        );
        if (minToner < 10) {
          color = "#ef4444"; // red - critical toner
        } else if (minToner < 20) {
          color = "#f59e0b"; // amber - low toner
        }
      }

      el.style.cssText = `
        width: 24px;
        height: 24px;
        background-color: ${color};
        border: 3px solid white;
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 2px 4px rgba(0,0,0,0.3);
      `;

      // Create popup content
      const popupContent = `
        <div style="font-family: system-ui; font-size: 12px; max-width: 200px;">
          <strong>${device.product_brand || ""} ${device.product_model || "Dispositivo"}</strong>
          <p style="margin: 4px 0; color: #666;">${device.serial_number || ""}</p>
          <p style="margin: 4px 0;">${device.customer_description || ""}</p>
          <p style="margin: 4px 0; color: ${device.is_offline ? "#ef4444" : "#22c55e"};">
            ${device.is_offline ? "● Offline" : "● Online"}
          </p>
          ${device.toner_black !== null ? `
            <div style="margin-top: 8px; display: flex; gap: 4px;">
              <span style="padding: 2px 6px; background: #000; color: white; border-radius: 4px; font-size: 10px;">K ${device.toner_black}%</span>
              ${device.toner_cyan !== null ? `<span style="padding: 2px 6px; background: #06b6d4; color: white; border-radius: 4px; font-size: 10px;">C ${device.toner_cyan}%</span>` : ""}
              ${device.toner_magenta !== null ? `<span style="padding: 2px 6px; background: #ec4899; color: white; border-radius: 4px; font-size: 10px;">M ${device.toner_magenta}%</span>` : ""}
              ${device.toner_yellow !== null ? `<span style="padding: 2px 6px; background: #eab308; color: white; border-radius: 4px; font-size: 10px;">Y ${device.toner_yellow}%</span>` : ""}
            </div>
          ` : ""}
        </div>
      `;

      const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(popupContent);

      const marker = new mapboxgl.Marker(el)
        .setLngLat([device.longitude!, device.latitude!])
        .setPopup(popup)
        .addTo(map.current!);

      el.addEventListener("click", () => {
        onDeviceClick?.(device);
      });

      markersRef.current.push(marker);
    });

    // Fit bounds to show all markers
    if (devicesWithLocation.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      devicesWithLocation.forEach((d) => {
        bounds.extend([d.longitude!, d.latitude!]);
      });
      map.current.fitBounds(bounds, { padding: 50, maxZoom: 12 });
    }
  }, [devicesWithLocation, onDeviceClick]);

  if (mapError) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Map className="h-5 w-5" />
            Mappa Flotta
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center bg-muted rounded-lg">
            <p className="text-muted-foreground">{mapError}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (devicesWithLocation.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Map className="h-5 w-5" />
            Mappa Flotta
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center bg-muted rounded-lg">
            <div className="text-center text-muted-foreground">
              <Map className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>Nessun dispositivo con coordinate disponibili</p>
              <p className="text-sm">Collega le macchine ai dispositivi MPS per visualizzarle sulla mappa</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={isExpanded ? "fixed inset-4 z-50" : ""}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Map className="h-5 w-5" />
            Mappa Flotta
            <span className="text-sm font-normal text-muted-foreground">
              ({devicesWithLocation.length} dispositivi)
            </span>
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div
          ref={mapContainer}
          className={`w-full rounded-b-lg ${isExpanded ? "h-[calc(100vh-120px)]" : "h-[400px]"}`}
        />
      </CardContent>
    </Card>
  );
}
