import { useState, useEffect, useRef, useCallback } from 'react';
import { MapPin, RefreshCw, Settings2, Gauge, Clock, Plus, Wifi, Navigation, Fuel, Route, User, Timer } from 'lucide-react';
import { useAppSettings } from '@/hooks/useAppSettings';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  useVerizonMappings,
  useVerizonCachedLocations,
  useSyncVerizonLocations,
  useTestVerizonConnection,
  useVerizonEnrichedData,
  formatVerizonAddress,
  getDisplayStateLabel,
  getDisplayStateColor,
  getDisplayStateBadgeClass,
  normalizeDisplayState,
  VerizonVehicleEnriched,
} from '@/hooks/useVerizonConnect';
import { useVehicles } from '@/hooks/useVehicles';
import { VerizonMappingDialog } from './VerizonMappingDialog';

const REFRESH_INTERVAL = 60; // seconds

export function VerizonGPSTab() {
  const { data: appSettings, isLoading: settingsLoading } = useAppSettings();
  const mapboxToken = appSettings?.find(s => s.key === 'mapbox_token')?.value || '';
  const [mapError, setMapError] = useState<string | null>(null);
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<string | null>(null);
  const [detailVehicle, setDetailVehicle] = useState<VerizonVehicleEnriched | null>(null);
  const [mappingOpen, setMappingOpen] = useState(false);
  const [countdown, setCountdown] = useState(REFRESH_INTERVAL);

  const { data: mappings } = useVerizonMappings();
  const hasMappings = !!mappings && mappings.length > 0;
  const { data: enrichedLocations, isLoading: locLoading, error: locError } = useVerizonEnrichedData(hasMappings);
  const cachedLocations = useVerizonCachedLocations();
  const { data: crmVehicles } = useVehicles();
  const syncLocations = useSyncVerizonLocations();
  const testConnection = useTestVerizonConnection();

  const vehicleLocations: VerizonVehicleEnriched[] =
    (enrichedLocations && enrichedLocations.length > 0) ? enrichedLocations : cachedLocations as VerizonVehicleEnriched[];

  // Countdown timer for auto-refresh
  useEffect(() => {
    if (!hasMappings) return;
    const timer = setInterval(() => {
      setCountdown(prev => (prev <= 1 ? REFRESH_INTERVAL : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [hasMappings]);

  const getPlate = useCallback((verizonNumber: string) => {
    const mapping = mappings?.find(m => m.verizon_vehicle_number === verizonNumber);
    if (!mapping?.vehicle_id) return null;
    const vehicle = crmVehicles?.find(v => v.id === mapping.vehicle_id);
    return vehicle?.license_plate || null;
  }, [mappings, crmVehicles]);

  // Initialize map
  useEffect(() => {
    if (settingsLoading) return; // Wait for settings to load
    if (!mapContainer.current || mapRef.current) return;
    if (!mapboxToken) {
      setMapError('Token Mapbox non configurato nelle impostazioni');
      return;
    }

    setMapError(null);
    mapboxgl.accessToken = mapboxToken;
    mapRef.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [12.4964, 41.9028],
      zoom: 6,
    });
    mapRef.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [mapboxToken, settingsLoading]);

  // Update markers with color-coded states and heading rotation
  useEffect(() => {
    if (!mapRef.current || vehicleLocations.length === 0) return;

    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const bounds = new mapboxgl.LngLatBounds();

    vehicleLocations.forEach((loc) => {
      if (!loc.Latitude || !loc.Longitude) return;

      const plate = getPlate(loc.VehicleNumber);
      const label = plate || loc.VehicleName || loc.VehicleNumber;
      const stateColor = getDisplayStateColor(loc.DisplayState);
      const isMoving = normalizeDisplayState(loc.DisplayState) === 1 || loc.Speed > 0;
      const heading = loc.Direction || loc.Heading || 0;

      const el = document.createElement('div');
      el.style.cssText = `
        width: 36px; height: 36px; border-radius: 50%;
        background: ${stateColor};
        border: 3px solid white; box-shadow: 0 2px 12px rgba(0,0,0,0.4);
        display: flex; align-items: center; justify-content: center;
        cursor: pointer; position: relative;
        ${isMoving ? 'animation: pulse 2s infinite;' : ''}
      `;

      // Direction arrow for moving vehicles
      if (isMoving) {
        el.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="white" style="transform: rotate(${heading}deg)"><path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/></svg>`;
      } else {
        el.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C1.4 11.3 1 12.1 1 13v3c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`;
      }

      const statusLabel = getDisplayStateLabel(loc.DisplayState);
      const popup = new mapboxgl.Popup({ offset: 25, closeButton: false }).setHTML(`
        <div style="font-family: system-ui; font-size: 13px; line-height: 1.6;">
          <strong>${label}</strong><br/>
          <span style="color: ${stateColor}; font-weight: 600;">● ${statusLabel}</span><br/>
          <span style="color: #999;">${typeof loc.Address === 'string' ? loc.Address : formatVerizonAddress(loc.Address) || 'N/A'}</span><br/>
          🚗 ${loc.Speed?.toFixed(0) || 0} km/h
          ${loc.StoppedDuration ? `<br/>⏱ Fermo da ${loc.StoppedDuration}` : ''}
          ${loc.DriverName ? `<br/>👤 ${loc.DriverName}` : ''}
        </div>
      `);

      const marker = new mapboxgl.Marker(el)
        .setLngLat([loc.Longitude, loc.Latitude])
        .setPopup(popup)
        .addTo(mapRef.current!);

      el.addEventListener('click', () => {
        setSelectedVehicle(loc.VehicleNumber);
        setDetailVehicle(loc);
      });
      markersRef.current.push(marker);
      bounds.extend([loc.Longitude, loc.Latitude]);
    });

    if (vehicleLocations.length > 1) {
      mapRef.current.fitBounds(bounds, { padding: 60, maxZoom: 14 });
    } else if (vehicleLocations.length === 1) {
      mapRef.current.setCenter([vehicleLocations[0].Longitude, vehicleLocations[0].Latitude]);
      mapRef.current.setZoom(13);
    }
  }, [vehicleLocations, mappings, crmVehicles, getPlate]);

  // Status counts
  const movingCount = vehicleLocations.filter(v => normalizeDisplayState(v.DisplayState) === 1 || v.Speed > 0).length;
  const stoppedCount = vehicleLocations.filter(v => normalizeDisplayState(v.DisplayState) === 2).length;
  const idleCount = vehicleLocations.filter(v => normalizeDisplayState(v.DisplayState) === 4).length;

  if (!hasMappings) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">GPS Live - Verizon Connect</h3>
          <p className="text-muted-foreground mb-4 max-w-md mx-auto">
            Per visualizzare le posizioni GPS, aggiungi i numeri veicolo di Verizon Connect e collegali ai tuoi automezzi.
          </p>
          <div className="flex justify-center gap-2">
            <Button variant="outline" onClick={() => testConnection.mutate()} disabled={testConnection.isPending}>
              <Wifi className="h-4 w-4 mr-1" />
              Test Connessione
            </Button>
            <Button onClick={() => setMappingOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Configura Veicoli
            </Button>
          </div>
          <VerizonMappingDialog open={mappingOpen} onOpenChange={setMappingOpen} />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Pulse animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(34,197,94,0.5); }
          50% { box-shadow: 0 0 0 8px rgba(34,197,94,0); }
        }
      `}</style>

      {/* Controls */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="gap-1">
            <MapPin className="h-3 w-3" />
            {vehicleLocations.length} veicoli
          </Badge>
          <Badge className="bg-green-500/15 text-green-700 border-green-500/30 gap-1" variant="outline">
            {movingCount} in movimento
          </Badge>
          {stoppedCount > 0 && (
            <Badge variant="outline" className="gap-1">
              {stoppedCount} fermi
            </Badge>
          )}
          {idleCount > 0 && (
            <Badge className="bg-orange-500/15 text-orange-700 border-orange-500/30 gap-1" variant="outline">
              {idleCount} motore acceso
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Timer className="h-3 w-3" />
            {countdown}s
          </span>
          <Button variant="outline" size="sm" onClick={() => setMappingOpen(true)}>
            <Settings2 className="h-4 w-4 mr-1" />
            Config
          </Button>
          <Button
            size="sm"
            onClick={() => { syncLocations.mutate(); setCountdown(REFRESH_INTERVAL); }}
            disabled={syncLocations.isPending}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${syncLocations.isPending ? 'animate-spin' : ''}`} />
            Sincronizza
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map */}
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="p-0">
              {settingsLoading ? (
                <div className="flex items-center justify-center h-[550px] text-muted-foreground">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                </div>
              ) : mapError ? (
                <div className="flex items-center justify-center h-[550px] text-muted-foreground">
                  <div className="text-center space-y-2">
                    <MapPin className="h-8 w-8 mx-auto" />
                    <p>{mapError}</p>
                  </div>
                </div>
              ) : locError && vehicleLocations.length === 0 ? (
                <div className="flex items-center justify-center h-[550px] text-muted-foreground">
                  <div className="text-center space-y-2">
                    <p>Errore caricamento posizioni</p>
                    <p className="text-xs">{(locError as Error).message}</p>
                    <Button variant="outline" size="sm" onClick={() => syncLocations.mutate()}>
                      Riprova
                    </Button>
                  </div>
                </div>
              ) : (
                <div ref={mapContainer} className="h-[550px] rounded-lg" />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Vehicle List */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Flotta in Tempo Reale</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[510px]">
              {locLoading && vehicleLocations.length === 0 ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                </div>
              ) : vehicleLocations.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground text-sm">
                  Premi "Sincronizza" per aggiornare le posizioni.
                </div>
              ) : (
                <div className="divide-y">
                  {vehicleLocations.map((loc) => {
                    const plate = getPlate(loc.VehicleNumber);
                    const isSelected = selectedVehicle === loc.VehicleNumber;
                    const stateLabel = getDisplayStateLabel(loc.DisplayState);
                    const badgeClass = getDisplayStateBadgeClass(loc.DisplayState);

                    return (
                      <button
                        key={loc.VehicleNumber}
                        className={`w-full text-left p-3 hover:bg-muted/50 transition-colors ${isSelected ? 'bg-muted' : ''}`}
                        onClick={() => {
                          setSelectedVehicle(loc.VehicleNumber);
                          setDetailVehicle(loc);
                          if (mapRef.current && loc.Latitude && loc.Longitude) {
                            mapRef.current.flyTo({ center: [loc.Longitude, loc.Latitude], zoom: 15 });
                          }
                        }}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ background: getDisplayStateColor(loc.DisplayState) }}
                              />
                              <span className="font-medium text-sm truncate">
                                {plate || loc.VehicleNumber}
                              </span>
                            </div>
                            <Badge variant="outline" className={`text-[10px] px-1.5 py-0 shrink-0 ${badgeClass}`}>
                              {stateLabel}
                            </Badge>
                          </div>

                          <p className="text-xs text-muted-foreground ml-4.5 line-clamp-1">
                            {typeof loc.Address === 'string' ? loc.Address : formatVerizonAddress(loc.Address) || 'Posizione non disponibile'}
                          </p>

                          <div className="flex items-center gap-3 ml-4.5 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Gauge className="h-3 w-3" />
                              {loc.Speed?.toFixed(0) || 0} km/h
                            </span>
                            {loc.StoppedDuration && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {loc.StoppedDuration}
                              </span>
                            )}
                            {loc.DriverName && (
                              <span className="flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {loc.DriverName}
                              </span>
                            )}
                          </div>

                          {loc.DtServer && (
                            <p className="text-[10px] text-muted-foreground/60 ml-4.5">
                              Aggiornato {formatDistanceToNow(new Date(loc.DtServer), { addSuffix: true, locale: it })}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* Vehicle Detail Sheet */}
      <Sheet open={!!detailVehicle} onOpenChange={(open) => { if (!open) setDetailVehicle(null); }}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          {detailVehicle && (
            <>
              <SheetHeader>
                <SheetTitle className="font-mono text-xl">
                  {getPlate(detailVehicle.VehicleNumber) || detailVehicle.VehicleNumber}
                </SheetTitle>
                <Badge variant="outline" className={getDisplayStateBadgeClass(detailVehicle.DisplayState)}>
                  {getDisplayStateLabel(detailVehicle.DisplayState)}
                </Badge>
              </SheetHeader>

              <div className="space-y-4 mt-6">
                {/* Address */}
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                      <MapPin className="h-4 w-4" />
                      Posizione
                    </div>
                    <p className="text-sm">
                      {typeof detailVehicle.Address === 'string' ? detailVehicle.Address : formatVerizonAddress(detailVehicle.Address) || 'Non disponibile'}
                    </p>
                    {detailVehicle.GeofenceName && (
                      <p className="text-xs text-muted-foreground mt-1">📍 {detailVehicle.GeofenceName}</p>
                    )}
                  </CardContent>
                </Card>

                {/* Speed & Direction */}
                <div className="grid grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                        <Gauge className="h-4 w-4" />
                        Velocità
                      </div>
                      <div className="text-2xl font-bold">{detailVehicle.Speed?.toFixed(0) || 0} <span className="text-sm font-normal">km/h</span></div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                        <Navigation className="h-4 w-4" style={{ transform: `rotate(${(detailVehicle.Direction || detailVehicle.Heading || 0)}deg)` }} />
                        Direzione
                      </div>
                      <div className="text-2xl font-bold">{detailVehicle.Direction || detailVehicle.Heading || 0}°</div>
                    </CardContent>
                  </Card>
                </div>

                {/* Stopped Duration */}
                {detailVehicle.StoppedDuration && (
                  <Card>
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                        <Clock className="h-4 w-4" />
                        {normalizeDisplayState(detailVehicle.DisplayState) === 4 ? 'Sosta con motore acceso da' : 'Fermo da'}
                      </div>
                      <div className="text-2xl font-bold">{detailVehicle.StoppedDuration}</div>
                    </CardContent>
                  </Card>
                )}

                {/* Telemetry */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Telemetria</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {detailVehicle.CurrentOdometer != null && detailVehicle.CurrentOdometer > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1"><Route className="h-3.5 w-3.5" /> Contachilometri</span>
                        <span className="font-medium">{detailVehicle.CurrentOdometer.toLocaleString()} km</span>
                      </div>
                    )}
                    {detailVehicle.EngineMinutes != null && detailVehicle.EngineMinutes > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1"><Fuel className="h-3.5 w-3.5" /> Motore oggi</span>
                        <span className="font-medium">{Math.floor(detailVehicle.EngineMinutes / 60)}h {detailVehicle.EngineMinutes % 60}min</span>
                      </div>
                    )}
                    {detailVehicle.IdleTime != null && detailVehicle.IdleTime > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1"><Timer className="h-3.5 w-3.5" /> Tempo in sosta</span>
                        <span className="font-medium">{Math.floor(detailVehicle.IdleTime / 60)}h {detailVehicle.IdleTime % 60}min</span>
                      </div>
                    )}
                    {detailVehicle.DeltaDistance != null && detailVehicle.DeltaDistance > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1"><Route className="h-3.5 w-3.5" /> Distanza percorsa</span>
                        <span className="font-medium">{detailVehicle.DeltaDistance.toFixed(1)} km</span>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Driver */}
                {detailVehicle.DriverName && (
                  <Card>
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                        <User className="h-4 w-4" />
                        Conducente
                      </div>
                      <div className="font-medium">{detailVehicle.DriverName}</div>
                    </CardContent>
                  </Card>
                )}

                {/* Last Update */}
                {detailVehicle.DtServer && (
                  <p className="text-xs text-muted-foreground text-center">
                    Ultimo aggiornamento: {formatDistanceToNow(new Date(detailVehicle.DtServer), { addSuffix: true, locale: it })}
                  </p>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <VerizonMappingDialog open={mappingOpen} onOpenChange={setMappingOpen} />
    </div>
  );
}
