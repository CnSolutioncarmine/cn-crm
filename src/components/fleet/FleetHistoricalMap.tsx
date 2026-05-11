import { useState, useEffect, useRef, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Map, Calendar, Loader2 } from "lucide-react";
import { format, subDays } from "date-fns";
import { it } from "date-fns/locale";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useVehicles } from "@/hooks/useVehicles";
import { useFleetDailyStats } from "@/hooks/useFleetDailyStats";
import { useVerizonMappings } from "@/hooks/useVerizonConnect";
import { useAppSettingsObject } from "@/hooks/useAppSettings";

export function FleetHistoricalMap() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [mapError, setMapError] = useState<string | null>(null);

  const { data: vehicles } = useVehicles();
  const { data: mappings } = useVerizonMappings();
  const { settings, isLoading: settingsLoading } = useAppSettingsObject();
  const mapboxToken = settings["mapbox_token"];

  // Get cached locations from mappings (current positions)
  const vehiclePositions = useMemo(() => {
    if (!mappings || !vehicles) return [];
    return mappings
      .filter(m => m.last_lat && m.last_lon && m.vehicle_id)
      .map(m => {
        const v = vehicles.find(v => v.id === m.vehicle_id);
        return {
          vehicleId: m.vehicle_id!,
          licensePlate: v?.license_plate || m.verizon_vehicle_number,
          lat: m.last_lat!,
          lon: m.last_lon!,
          lastSync: m.last_sync_at,
          address: m.last_address,
        };
      });
  }, [mappings, vehicles]);

  // Get daily stats for selected date range
  const fromDate = format(subDays(new Date(selectedDate), 7), "yyyy-MM-dd");
  const { data: dailyStats } = useFleetDailyStats(fromDate, selectedDate);

  // Filter stats for selected vehicle
  const vehicleStats = useMemo(() => {
    if (selectedVehicle === 'all' || !dailyStats) return [];
    return dailyStats
      .filter(s => s.vehicle_id === selectedVehicle)
      .sort((a, b) => a.stat_date.localeCompare(b.stat_date));
  }, [selectedVehicle, dailyStats]);

  // Init map
  useEffect(() => {
    if (settingsLoading || !mapboxToken || !mapContainer.current || mapRef.current) return;

    try {
      mapboxgl.accessToken = mapboxToken;
      const map = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: [12.5, 41.9],
        zoom: 6,
      });
      map.addControl(new mapboxgl.NavigationControl(), "top-right");
      mapRef.current = map;
    } catch (e) {
      setMapError("Errore inizializzazione mappa");
    }

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [mapboxToken, settingsLoading]);

  // Update markers when vehicle selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove existing markers
    const existingMarkers = document.querySelectorAll('.fleet-history-marker');
    existingMarkers.forEach(m => m.remove());

    if (selectedVehicle !== 'all') {
      const pos = vehiclePositions.find(p => p.vehicleId === selectedVehicle);
      if (pos) {
        const el = document.createElement('div');
        el.className = 'fleet-history-marker';
        el.style.cssText = 'width:32px;height:32px;background:hsl(var(--primary));border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);cursor:pointer;';

        new mapboxgl.Marker(el)
          .setLngLat([pos.lon, pos.lat])
          .setPopup(new mapboxgl.Popup().setHTML(`
            <strong>${pos.licensePlate}</strong><br/>
            <small>${pos.address || ''}</small><br/>
            <small>Ultimo aggiornamento: ${pos.lastSync ? format(new Date(pos.lastSync), "dd/MM HH:mm", { locale: it }) : 'N/A'}</small>
          `))
          .addTo(map);

        map.flyTo({ center: [pos.lon, pos.lat], zoom: 12 });
      }
    } else {
      // Show all vehicles
      vehiclePositions.forEach(pos => {
        const el = document.createElement('div');
        el.className = 'fleet-history-marker';
        el.style.cssText = 'width:24px;height:24px;background:hsl(var(--primary));border-radius:50%;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.2);cursor:pointer;';

        new mapboxgl.Marker(el)
          .setLngLat([pos.lon, pos.lat])
          .setPopup(new mapboxgl.Popup().setHTML(`<strong>${pos.licensePlate}</strong>`))
          .addTo(map);
      });

      if (vehiclePositions.length > 0) {
        const bounds = new mapboxgl.LngLatBounds();
        vehiclePositions.forEach(p => bounds.extend([p.lon, p.lat]));
        map.fitBounds(bounds, { padding: 50 });
      }
    }
  }, [selectedVehicle, vehiclePositions]);

  if (settingsLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!mapboxToken) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <Map className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">Token Mapbox non configurato</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Select value={selectedVehicle} onValueChange={setSelectedVehicle}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Tutti i veicoli" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i veicoli</SelectItem>
                {vehicles?.map(v => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.license_plate} - {v.brand} {v.model}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <input
                type="date"
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                className="border rounded px-2 py-1 text-sm bg-background"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Map */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Map className="h-4 w-4" />
            Mappa Flotta
            {selectedVehicle !== 'all' && vehicleStats.length > 0 && (
              <span className="text-xs text-muted-foreground font-normal ml-2">
                {vehicleStats.reduce((s, v) => s + Number(v.daily_distance_km || 0), 0).toFixed(0)} km 
                nell'ultima settimana
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {mapError ? (
            <div className="text-center py-12 text-muted-foreground text-sm">{mapError}</div>
          ) : (
            <div ref={mapContainer} className="h-[500px] rounded-b-lg" />
          )}
        </CardContent>
      </Card>

      {/* Daily stats table for selected vehicle */}
      {selectedVehicle !== 'all' && vehicleStats.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Storico Giornaliero</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground text-xs">
                    <th className="text-left py-2">Data</th>
                    <th className="text-right py-2">Km</th>
                    <th className="text-right py-2">Ore Motore</th>
                    <th className="text-right py-2">Ore Sosta</th>
                    <th className="text-right py-2">Costo €</th>
                  </tr>
                </thead>
                <tbody>
                  {vehicleStats.map(s => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-2">{format(new Date(s.stat_date), "dd/MM/yyyy", { locale: it })}</td>
                      <td className="text-right">{Number(s.daily_distance_km || 0).toFixed(1)}</td>
                      <td className="text-right">{((s.engine_minutes || 0) / 60).toFixed(1)}h</td>
                      <td className="text-right">{((s.idle_minutes || 0) / 60).toFixed(1)}h</td>
                      <td className="text-right">{Number(s.estimated_fuel_cost || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
