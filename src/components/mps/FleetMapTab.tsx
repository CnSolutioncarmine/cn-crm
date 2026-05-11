import { useState, useEffect, useRef, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Map as MapIcon, 
  MapPin, 
  Maximize2, 
  Minimize2, 
  Navigation, 
  Layers,
  Filter,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Crosshair,
  Search,
  Building2,
  Printer,
  MapPinned
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN || "";

interface FleetMapTabProps {
  devices: FleetDevice[];
  isLoading: boolean;
}

interface DeviceCluster {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  devices: FleetDevice[];
  onlineCount: number;
  offlineCount: number;
  criticalCount: number;
}

export function FleetMapTab({ devices, isLoading }: FleetMapTabProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [selectedCluster, setSelectedCluster] = useState<DeviceCluster | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [mapStyle, setMapStyle] = useState<"light" | "dark" | "satellite">("light");
  const [filterStatus, setFilterStatus] = useState<"all" | "online" | "offline" | "critical">("all");
  const [geocodedDevices, setGeocodedDevices] = useState<Map<string, { lat: number; lon: number }>>(new Map());
  const [isGeocoding, setIsGeocoding] = useState(false);
  const { toast } = useToast();

  // Cluster devices by location
  const deviceClusters = useCallback((): DeviceCluster[] => {
    const clusters: Map<string, DeviceCluster> = new Map();

    devices.forEach((device) => {
      // Try to get coordinates from device, geocoded cache, or skip
      let lat = device.latitude;
      let lon = device.longitude;
      
      if (!lat || !lon) {
        const geocoded = geocodedDevices.get(device.id);
        if (geocoded) {
          lat = geocoded.lat;
          lon = geocoded.lon;
        }
      }

      if (!lat || !lon) return;

      // Create cluster key based on approximate location (grid-based)
      const key = `${Math.round(lat * 100) / 100}_${Math.round(lon * 100) / 100}`;
      
      const existing = clusters.get(key);
      const isOffline = device.is_offline;
      const minToner = Math.min(
        device.toner_black ?? 100,
        device.toner_cyan ?? 100,
        device.toner_magenta ?? 100,
        device.toner_yellow ?? 100
      );
      const isCritical = minToner < 10 || isOffline;

      if (existing) {
        existing.devices.push(device);
        if (isOffline) existing.offlineCount++;
        else existing.onlineCount++;
        if (isCritical) existing.criticalCount++;
      } else {
        clusters.set(key, {
          id: key,
          name: device.customer_description || device.client_name || "Sede",
          address: device.address || device.office_description || "",
          latitude: lat,
          longitude: lon,
          devices: [device],
          onlineCount: isOffline ? 0 : 1,
          offlineCount: isOffline ? 1 : 0,
          criticalCount: isCritical ? 1 : 0,
        });
      }
    });

    return Array.from(clusters.values());
  }, [devices, geocodedDevices]);

  // Filter clusters based on status
  const filteredClusters = useCallback(() => {
    const clusters = deviceClusters();
    if (filterStatus === "all") return clusters;
    
    return clusters.filter((cluster) => {
      if (filterStatus === "online") return cluster.onlineCount > 0;
      if (filterStatus === "offline") return cluster.offlineCount > 0;
      if (filterStatus === "critical") return cluster.criticalCount > 0;
      return true;
    });
  }, [deviceClusters, filterStatus]);

  // Search filter
  const searchedClusters = useCallback(() => {
    const clusters = filteredClusters();
    if (!searchQuery) return clusters;
    
    const query = searchQuery.toLowerCase();
    return clusters.filter((cluster) => 
      cluster.name.toLowerCase().includes(query) ||
      cluster.address.toLowerCase().includes(query) ||
      cluster.devices.some(d => 
        d.serial_number?.toLowerCase().includes(query) ||
        d.product_model?.toLowerCase().includes(query)
      )
    );
  }, [filteredClusters, searchQuery]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;
    if (!mapboxgl.accessToken) {
      setMapError("Token Mapbox non configurato. Aggiungi VITE_MAPBOX_TOKEN nelle variabili d'ambiente.");
      return;
    }

    try {
      const styleUrl = mapStyle === "dark" 
        ? "mapbox://styles/mapbox/dark-v11"
        : mapStyle === "satellite"
        ? "mapbox://styles/mapbox/satellite-streets-v12"
        : "mapbox://styles/mapbox/light-v11";

      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: styleUrl,
        center: [12.4964, 41.9028], // Italy center
        zoom: 6,
      });

      map.current.addControl(new mapboxgl.NavigationControl(), "top-right");
      map.current.addControl(new mapboxgl.FullscreenControl(), "top-right");
      map.current.addControl(
        new mapboxgl.GeolocateControl({
          positionOptions: { enableHighAccuracy: true },
          trackUserLocation: true,
        }),
        "top-right"
      );

      map.current.on("load", () => {
        setMapLoaded(true);
      });
    } catch (error) {
      setMapError("Errore inizializzazione mappa");
      console.error("Map init error:", error);
    }

    return () => {
      map.current?.remove();
      map.current = null;
      setMapLoaded(false);
    };
  }, []);

  // Update map style
  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    const styleUrl = mapStyle === "dark" 
      ? "mapbox://styles/mapbox/dark-v11"
      : mapStyle === "satellite"
      ? "mapbox://styles/mapbox/satellite-streets-v12"
      : "mapbox://styles/mapbox/light-v11";

    map.current.setStyle(styleUrl);
  }, [mapStyle, mapLoaded]);

  // Update markers
  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    // Clear existing markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const clusters = searchedClusters();

    clusters.forEach((cluster) => {
      // Create custom marker element
      const el = document.createElement("div");
      el.className = "fleet-cluster-marker";
      
      // Determine color
      let bgColor = "#22c55e"; // green
      if (cluster.criticalCount > 0) {
        bgColor = "#ef4444"; // red
      } else if (cluster.offlineCount > 0) {
        bgColor = "#f59e0b"; // amber
      }

      const size = Math.min(48, 24 + cluster.devices.length * 4);

      el.style.cssText = `
        width: ${size}px;
        height: ${size}px;
        background-color: ${bgColor};
        border: 3px solid white;
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: white;
        font-size: ${cluster.devices.length > 9 ? '10px' : '12px'};
        transition: transform 0.2s;
      `;
      el.textContent = cluster.devices.length.toString();
      el.addEventListener("mouseenter", () => {
        el.style.transform = "scale(1.2)";
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "scale(1)";
      });

      // Create popup
      const popupContent = `
        <div style="font-family: system-ui; font-size: 12px; min-width: 200px;">
          <strong style="font-size: 14px;">${cluster.name}</strong>
          <p style="margin: 4px 0; color: #666;">${cluster.address}</p>
          <div style="display: flex; gap: 8px; margin-top: 8px;">
            <span style="color: #22c55e;">● ${cluster.onlineCount} Online</span>
            ${cluster.offlineCount > 0 ? `<span style="color: #ef4444;">● ${cluster.offlineCount} Offline</span>` : ''}
          </div>
          <div style="margin-top: 8px; max-height: 150px; overflow-y: auto;">
            ${cluster.devices.slice(0, 5).map(d => `
              <div style="padding: 4px 0; border-top: 1px solid #eee;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <span>${d.product_model || d.serial_number || 'Dispositivo'}</span>
                  <span style="width: 8px; height: 8px; border-radius: 50%; background: ${d.is_offline ? '#ef4444' : '#22c55e'};"></span>
                </div>
              </div>
            `).join('')}
            ${cluster.devices.length > 5 ? `<p style="text-align: center; color: #666; margin-top: 4px;">+${cluster.devices.length - 5} altri</p>` : ''}
          </div>
        </div>
      `;

      const popup = new mapboxgl.Popup({ 
        offset: 25,
        closeButton: true,
        closeOnClick: false
      }).setHTML(popupContent);

      const marker = new mapboxgl.Marker(el)
        .setLngLat([cluster.longitude, cluster.latitude])
        .setPopup(popup)
        .addTo(map.current!);

      el.addEventListener("click", () => {
        setSelectedCluster(cluster);
      });

      markersRef.current.push(marker);
    });

    // Fit bounds
    if (clusters.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      clusters.forEach((c) => {
        bounds.extend([c.longitude, c.latitude]);
      });
      map.current.fitBounds(bounds, { padding: 80, maxZoom: 14 });
    }
  }, [searchedClusters, mapLoaded]);

  // Geocode addresses for devices without coordinates
  const geocodeDevices = async () => {
    if (!mapboxgl.accessToken) return;
    
    setIsGeocoding(true);
    const newGeocoded = new Map(geocodedDevices);
    let geocodedCount = 0;

    for (const device of devices) {
      if (device.latitude && device.longitude) continue;
      if (newGeocoded.has(device.id)) continue;

      const address = device.address || device.office_description || device.customer_description;
      if (!address) continue;

      try {
        const response = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${mapboxgl.accessToken}&country=IT&limit=1`
        );
        const data = await response.json();
        
        if (data.features && data.features.length > 0) {
          const [lon, lat] = data.features[0].center;
          newGeocoded.set(device.id, { lat, lon });
          geocodedCount++;

          // Update database with coordinates
          if (device.machine_id) {
            await supabase
              .from("machines")
              .update({ latitude: lat, longitude: lon })
              .eq("id", device.machine_id);
          }
        }

        // Rate limiting
        await new Promise((r) => setTimeout(r, 200));
      } catch (error) {
        console.error("Geocoding error:", error);
      }
    }

    setGeocodedDevices(newGeocoded);
    setIsGeocoding(false);

    if (geocodedCount > 0) {
      toast({
        title: "Geocoding completato",
        description: `${geocodedCount} indirizzi geolocalizzati`,
      });
    }
  };

  // Fly to cluster
  const flyToCluster = (cluster: DeviceCluster) => {
    if (!map.current) return;
    map.current.flyTo({
      center: [cluster.longitude, cluster.latitude],
      zoom: 15,
      duration: 1500,
    });
    setSelectedCluster(cluster);
  };

  // Stats
  const allClusters = deviceClusters();
  const devicesWithCoords = allClusters.reduce((sum, c) => sum + c.devices.length, 0);
  const devicesWithoutCoords = devices.length - devicesWithCoords;

  if (mapError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapIcon className="h-5 w-5" />
            Mappa Geografica Fleet
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[400px] flex items-center justify-center bg-muted rounded-lg">
            <div className="text-center">
              <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-yellow-500" />
              <p className="text-muted-foreground">{mapError}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={cn(
      "grid gap-4",
      isExpanded ? "fixed inset-0 z-50 bg-background p-4" : "grid-cols-1 lg:grid-cols-4"
    )}>
      {/* Sidebar */}
      <Card className={cn(isExpanded && "hidden")}>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <MapPinned className="h-5 w-5" />
            Sedi & Dispositivi
          </CardTitle>
          <CardDescription>
            {devicesWithCoords} dispositivi mappati, {devicesWithoutCoords} senza coordinate
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca sede o dispositivo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>

          {/* Filter buttons */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant={filterStatus === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterStatus("all")}
            >
              Tutti ({allClusters.length})
            </Button>
            <Button
              variant={filterStatus === "critical" ? "destructive" : "outline"}
              size="sm"
              onClick={() => setFilterStatus("critical")}
            >
              <AlertTriangle className="h-3 w-3 mr-1" />
              Critici
            </Button>
            <Button
              variant={filterStatus === "offline" ? "secondary" : "outline"}
              size="sm"
              onClick={() => setFilterStatus("offline")}
            >
              <XCircle className="h-3 w-3 mr-1" />
              Offline
            </Button>
          </div>

          {/* Geocode button */}
          {devicesWithoutCoords > 0 && (
            <Button 
              variant="outline" 
              className="w-full"
              onClick={geocodeDevices}
              disabled={isGeocoding}
            >
              {isGeocoding ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Geocoding...
                </>
              ) : (
                <>
                  <Crosshair className="h-4 w-4 mr-2" />
                  Geolocalizza {devicesWithoutCoords} indirizzi
                </>
              )}
            </Button>
          )}

          {/* Cluster list */}
          <ScrollArea className="h-[400px]">
            <div className="space-y-2">
              {searchedClusters().map((cluster) => (
                <button
                  key={cluster.id}
                  className={cn(
                    "w-full text-left p-3 rounded-lg border transition-colors",
                    selectedCluster?.id === cluster.id
                      ? "border-primary bg-primary/5"
                      : "hover:border-primary/50"
                  )}
                  onClick={() => flyToCluster(cluster)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{cluster.name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {cluster.address}
                      </p>
                    </div>
                    <Badge variant="secondary" className="shrink-0">
                      {cluster.devices.length}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-xs">
                    <span className="flex items-center gap-1 text-green-600">
                      <CheckCircle className="h-3 w-3" />
                      {cluster.onlineCount}
                    </span>
                    {cluster.offlineCount > 0 && (
                      <span className="flex items-center gap-1 text-red-500">
                        <XCircle className="h-3 w-3" />
                        {cluster.offlineCount}
                      </span>
                    )}
                    {cluster.criticalCount > 0 && (
                      <span className="flex items-center gap-1 text-yellow-600">
                        <AlertTriangle className="h-3 w-3" />
                        {cluster.criticalCount}
                      </span>
                    )}
                  </div>
                </button>
              ))}
              {searchedClusters().length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <MapPin className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Nessuna sede trovata</p>
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Map */}
      <Card className={cn(isExpanded ? "col-span-1" : "lg:col-span-3")}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <MapIcon className="h-5 w-5" />
                Mappa Fleet
              </CardTitle>
              {/* Style selector */}
              <div className="flex items-center gap-1">
                <Button
                  variant={mapStyle === "light" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setMapStyle("light")}
                >
                  Chiaro
                </Button>
                <Button
                  variant={mapStyle === "dark" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setMapStyle("dark")}
                >
                  Scuro
                </Button>
                <Button
                  variant={mapStyle === "satellite" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setMapStyle("satellite")}
                >
                  Satellite
                </Button>
              </div>
            </div>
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
            className={cn(
              "w-full rounded-b-lg",
              isExpanded ? "h-[calc(100vh-140px)]" : "h-[600px]"
            )}
          />
        </CardContent>
      </Card>

      {/* Selected cluster panel */}
      {selectedCluster && !isExpanded && (
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  {selectedCluster.name}
                </CardTitle>
                <CardDescription>{selectedCluster.address}</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedCluster(null)}>
                Chiudi
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {selectedCluster.devices.map((device) => (
                <Card key={device.id} className="bg-muted/50">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Printer className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium text-sm">
                            {device.product_model || "Dispositivo"}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {device.serial_number}
                        </p>
                      </div>
                      <div className={cn(
                        "w-2 h-2 rounded-full",
                        device.is_offline ? "bg-red-500" : "bg-green-500"
                      )} />
                    </div>
                    {/* Toner bars */}
                    <div className="flex gap-1 mt-3">
                      {[
                        { color: "bg-gray-800", level: device.toner_black },
                        { color: "bg-cyan-500", level: device.toner_cyan },
                        { color: "bg-pink-500", level: device.toner_magenta },
                        { color: "bg-yellow-400", level: device.toner_yellow },
                      ].map((toner, idx) => (
                        toner.level !== null && toner.level !== undefined && (
                          <div key={idx} className="flex-1">
                            <div className="h-1.5 bg-muted-foreground/20 rounded-full overflow-hidden">
                              <div 
                                className={cn(toner.color, "h-full transition-all")}
                                style={{ width: `${toner.level}%` }}
                              />
                            </div>
                            <p className="text-[10px] text-center text-muted-foreground mt-0.5">
                              {toner.level}%
                            </p>
                          </div>
                        )
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
