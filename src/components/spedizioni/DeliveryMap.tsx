import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Shipment } from '@/hooks/useShipments';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MapPin, Navigation, RefreshCw, Truck, Settings } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAppSettingsObject } from '@/hooks/useAppSettings';
import { Link } from 'react-router-dom';

interface DeliveryMapProps {
  shipments: Shipment[];
}

// Default sede logistica (Napoli)
const DEFAULT_SEDE = {
  lat: 40.8518,
  lon: 14.2681,
  indirizzo: "Napoli",
};

export function DeliveryMap({ shipments }: DeliveryMapProps) {
  const { settings: appSettings, isLoading: isLoadingSettings } = useAppSettingsObject();
  
  const mapboxToken = appSettings?.mapbox_token || "";
  const sedeLogistica = {
    lat: parseFloat(appSettings?.sede_logistica_lat) || DEFAULT_SEDE.lat,
    lon: parseFloat(appSettings?.sede_logistica_lon) || DEFAULT_SEDE.lon,
    indirizzo: appSettings?.sede_logistica_indirizzo 
      ? `${appSettings.sede_logistica_indirizzo}, ${appSettings.sede_logistica_citta || ""}`
      : DEFAULT_SEDE.indirizzo,
  };

  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [routeInfo, setRouteInfo] = useState<{ distance: number; duration: number } | null>(null);

  // Geocode addresses to coordinates
  const geocodeAddress = async (address: string, city: string, provincia: string): Promise<[number, number] | null> => {
    try {
      const query = encodeURIComponent(`${address}, ${city}, ${provincia}, Italy`);
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${mapboxToken}&country=IT&limit=1`
      );
      const data = await response.json();
      if (data.features && data.features.length > 0) {
        return data.features[0].center as [number, number];
      }
      return null;
    } catch (error) {
      console.error('Geocoding error:', error);
      return null;
    }
  };

  // Get optimized route from Mapbox Directions API
  const getRoute = async (coordinates: [number, number][]) => {
    if (coordinates.length < 2) return null;
    
    const coordsString = coordinates.map(c => c.join(',')).join(';');
    try {
      const response = await fetch(
        `https://api.mapbox.com/directions/v5/mapbox/driving/${coordsString}?geometries=geojson&overview=full&access_token=${mapboxToken}`
      );
      const data = await response.json();
      if (data.routes && data.routes.length > 0) {
        return data.routes[0];
      }
      return null;
    } catch (error) {
      console.error('Directions error:', error);
      return null;
    }
  };

  const loadMap = async () => {
    if (!mapContainer.current || !mapboxToken) return;

    setIsLoading(true);

    // Clear existing markers
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    // Initialize map if not already done
    if (!map.current) {
      mapboxgl.accessToken = mapboxToken;
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [sedeLogistica.lon, sedeLogistica.lat],
        zoom: 10,
      });

      map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');
      map.current.addControl(new mapboxgl.FullscreenControl(), 'top-right');
    }

    // Wait for map to load
    if (!map.current.loaded()) {
      await new Promise<void>(resolve => {
        map.current!.on('load', () => resolve());
      });
    }

    // Add sede logistica marker
    const sedeMarker = new mapboxgl.Marker({ color: '#22c55e' })
      .setLngLat([sedeLogistica.lon, sedeLogistica.lat])
      .setPopup(new mapboxgl.Popup().setHTML(`<strong>🏢 Sede Logistica</strong><br/>${sedeLogistica.indirizzo}`))
      .addTo(map.current);
    markersRef.current.push(sedeMarker);

    // Geocode all shipment addresses and add markers
    const coordinates: [number, number][] = [[sedeLogistica.lon, sedeLogistica.lat]];
    
    for (let i = 0; i < shipments.length; i++) {
      const shipment = shipments[i];
      const coords = await geocodeAddress(shipment.indirizzo, shipment.citta, shipment.provincia);
      
      if (coords) {
        coordinates.push(coords);
        
        const color = shipment.priorita === 'urgente' ? '#ef4444' : '#3b82f6';
        const marker = new mapboxgl.Marker({ color })
          .setLngLat(coords)
          .setPopup(
            new mapboxgl.Popup().setHTML(`
              <strong>${i + 1}. ${shipment.cliente}</strong><br/>
              ${shipment.indirizzo}, ${shipment.citta}<br/>
              <span style="color: ${color}">${shipment.priorita === 'urgente' ? '🔴 Urgente' : '🔵 Normale'}</span>
            `)
          )
          .addTo(map.current!);
        markersRef.current.push(marker);
      }
    }

    // Get and draw route if we have at least 2 points
    if (coordinates.length >= 2) {
      const route = await getRoute(coordinates);
      
      if (route) {
        setRouteInfo({
          distance: Math.round(route.distance / 1000 * 10) / 10,
          duration: Math.round(route.duration / 60),
        });

        // Remove existing route layer
        if (map.current.getSource('route')) {
          map.current.removeLayer('route');
          map.current.removeSource('route');
        }

        // Add route layer
        map.current.addSource('route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: route.geometry,
          },
        });

        map.current.addLayer({
          id: 'route',
          type: 'line',
          source: 'route',
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': '#3b82f6',
            'line-width': 4,
            'line-opacity': 0.75,
          },
        });

        // Fit map to route bounds
        const bounds = new mapboxgl.LngLatBounds();
        coordinates.forEach(coord => bounds.extend(coord));
        map.current.fitBounds(bounds, { padding: 50 });
      }
    }

    setIsLoading(false);
  };

  useEffect(() => {
    if (mapboxToken && shipments.length > 0 && !isLoadingSettings) {
      loadMap();
    }

    return () => {
      markersRef.current.forEach(marker => marker.remove());
    };
  }, [shipments, mapboxToken, isLoadingSettings]);

  if (isLoadingSettings) {
    return (
      <Card>
        <CardContent className="p-6 flex items-center justify-center">
          <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!mapboxToken) {
    return (
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="text-center">
            <Settings className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold mb-2">Configura Token Mapbox</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Per visualizzare la mappa, configura il token Mapbox nelle Impostazioni.
            </p>
            <Button asChild>
              <Link to="/impostazioni">
                <Settings className="w-4 h-4 mr-2" />
                Vai alle Impostazioni
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Navigation className="h-5 w-5" />
            Percorso Consegne
          </CardTitle>
          <div className="flex items-center gap-2">
            {routeInfo && (
              <>
                <Badge variant="secondary">
                  <Truck className="h-3 w-3 mr-1" />
                  {routeInfo.distance} km
                </Badge>
                <Badge variant="outline">
                  ⏱️ {routeInfo.duration} min
                </Badge>
              </>
            )}
            <Button variant="outline" size="sm" onClick={loadMap} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div ref={mapContainer} className="h-[500px] w-full" />
      </CardContent>
    </Card>
  );
}
