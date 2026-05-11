import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Navigation, MapPin, Clock, Car, ExternalLink } from "lucide-react";
import { useGeocoding } from "@/hooks/useGeocoding";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";

interface TecnicoNavigationProps {
  address: string;
  clientName?: string;
  onStartNavigation?: () => void;
  ticketId?: string;
  ticketStatus?: string;
}

export function TecnicoNavigation({ address, clientName, onStartNavigation, ticketId, ticketStatus }: TecnicoNavigationProps) {
  const { geocodeAddress, hasToken } = useGeocoding();
  const { lastPosition } = useTechnicianGPS();
  const [coordinates, setCoordinates] = useState<{ lat: number; lon: number } | null>(null);
  const [distance, setDistance] = useState<string | null>(null);
  const [duration, setDuration] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchCoordinates = async () => {
      if (!address) return;
      if (!hasToken) return; // Coordinates optional — address fallback still works
      
      setIsLoading(true);
      try {
        const result = await geocodeAddress(address);
        if (result) {
          setCoordinates({ lat: result.lat, lon: result.lon });
          // Use centralized GPS hub instead of triggering own getCurrentPosition.
          if (lastPosition) {
            const { latitude, longitude } = lastPosition;
            const R = 6371;
            const dLat = (result.lat - latitude) * Math.PI / 180;
            const dLon = (result.lon - longitude) * Math.PI / 180;
            const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(latitude * Math.PI / 180) * Math.cos(result.lat * Math.PI / 180) *
              Math.sin(dLon / 2) ** 2;
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
            const d = R * c;
            setDistance(d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);
            const estimatedMinutes = Math.round((d / 40) * 60 * 1.3);
            setDuration(estimatedMinutes < 60 ? `${estimatedMinutes} min` : `${Math.floor(estimatedMinutes / 60)}h ${estimatedMinutes % 60}min`);
          }
        }
      } catch (error) {
        console.error("Error geocoding address:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCoordinates();
  }, [address, geocodeAddress, hasToken, lastPosition?.latitude, lastPosition?.longitude]);

  const openNavigation = (app: 'google' | 'apple' | 'waze') => {
    let url = '';
    
    if (coordinates) {
      switch (app) {
        case 'google':
          url = `https://www.google.com/maps/dir/?api=1&destination=${coordinates.lat},${coordinates.lon}`;
          break;
        case 'apple':
          url = `maps://maps.apple.com/?daddr=${coordinates.lat},${coordinates.lon}`;
          break;
        case 'waze':
          url = `https://waze.com/ul?ll=${coordinates.lat},${coordinates.lon}&navigate=yes`;
          break;
      }
    } else {
      // Fallback to address-based navigation
      const encodedAddress = encodeURIComponent(address);
      switch (app) {
        case 'google':
          url = `https://www.google.com/maps/dir/?api=1&destination=${encodedAddress}`;
          break;
        case 'apple':
          url = `maps://maps.apple.com/?daddr=${encodedAddress}`;
          break;
        case 'waze':
          url = `https://waze.com/ul?q=${encodedAddress}&navigate=yes`;
          break;
      }
    }

    window.open(url, '_blank');
    
    // Auto-transition to 'in_viaggio' if currently 'assegnato' (E)
    if (ticketId && ticketStatus === 'assegnato') {
      import("@/integrations/supabase/client").then(({ supabase }) => {
        supabase
          .from("tickets")
          .update({ status: 'in_viaggio' } as never)
          .eq("id", ticketId)
          .then(() => {
            console.log("Auto-set ticket to in_viaggio");
          });
      });
    }
    
    onStartNavigation?.();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Navigation className="h-4 w-4" />
          Navigazione
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Address info */}
        <div className="flex items-start gap-3 p-3 bg-muted rounded-lg">
          <MapPin className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            {clientName && (
              <p className="font-medium text-sm mb-1">{clientName}</p>
            )}
            <p className="text-sm text-muted-foreground">{address}</p>
          </div>
        </div>

        {/* Distance and duration */}
        {(distance || duration) && (
          <div className="flex gap-3">
            {distance && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <Car className="h-3 w-3" />
                {distance}
              </Badge>
            )}
            {duration && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                ~{duration}
              </Badge>
            )}
          </div>
        )}

        {/* Navigation buttons */}
        <div className="grid grid-cols-1 gap-2">
          <Button
            size="lg"
            className="w-full h-14 text-base"
            onClick={() => openNavigation('google')}
          >
            <Navigation className="h-5 w-5 mr-2" />
            Naviga con Google Maps
            <ExternalLink className="h-4 w-4 ml-2" />
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={() => openNavigation('apple')}
            >
              Apple Maps
            </Button>
            <Button
              variant="outline"
              onClick={() => openNavigation('waze')}
            >
              Waze
            </Button>
          </div>
        </div>

        {isLoading && (
          <p className="text-xs text-muted-foreground text-center">
            Calcolo distanza in corso...
          </p>
        )}
      </CardContent>
    </Card>
  );
}
