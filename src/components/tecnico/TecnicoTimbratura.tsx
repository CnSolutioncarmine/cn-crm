import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Square, MapPin, Clock, Loader2, AlertCircle, Navigation, CheckCircle2 } from "lucide-react";
import { useStartIntervention, useEndIntervention, useActiveSession } from "@/hooks/useInterventionSession";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDuration } from "@/lib/geoUtils";
import { cn } from "@/lib/utils";

interface TecnicoTimbraturaProps {
  ticketId: string;
  onSessionStarted?: (sessionId: string) => void;
  onSessionEnded?: () => void;
  hideEndButton?: boolean;
}

interface LocationState {
  loading: boolean;
  error: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  accuracy: number | null;
  timestamp: number | null;
}

export function TecnicoTimbratura({ ticketId, onSessionStarted, onSessionEnded, hideEndButton = false }: TecnicoTimbraturaProps) {
  const { data: employee } = useCurrentEmployee();
  const { data: activeSession, isLoading: isLoadingSession } = useActiveSession(employee?.id);
  const startIntervention = useStartIntervention();
  const endIntervention = useEndIntervention();

  // Verifica se l'eventuale sessione attiva su un altro ticket appartiene
  // in realtà alla stessa coppia LOG ↔ Attività del ticket corrente.
  // Senza questo controllo l'utente vede "Hai già un intervento in corso su un
  // altro ticket" quando la sessione è stata aperta sul LOG e sta visualizzando
  // l'attività figlia (o viceversa).
  const otherSessionTicketId = activeSession && activeSession.ticket_id !== ticketId
    ? activeSession.ticket_id
    : null;

  const { data: isRelatedSession = false } = useQuery({
    queryKey: ["intervention_related_ticket", ticketId, otherSessionTicketId],
    enabled: !!otherSessionTicketId,
    queryFn: async () => {
      const ids = [ticketId, otherSessionTicketId!];
      const { data, error } = await supabase
        .from("tickets")
        .select("id, parent_ticket_id")
        .in("id", ids);
      if (error || !data) return false;
      const current = data.find(t => t.id === ticketId);
      const other = data.find(t => t.id === otherSessionTicketId);
      if (!current || !other) return false;
      // Stesso LOG padre, oppure uno è padre dell'altro
      if (current.parent_ticket_id && current.parent_ticket_id === other.id) return true;
      if (other.parent_ticket_id && other.parent_ticket_id === current.id) return true;
      if (current.parent_ticket_id && current.parent_ticket_id === other.parent_ticket_id) return true;
      return false;
    },
  });
  
  const [location, setLocation] = useState<LocationState>({
    loading: false,
    error: null,
    latitude: null,
    longitude: null,
    address: null,
    accuracy: null,
    timestamp: null,
  });
  const [elapsedTime, setElapsedTime] = useState(0);

  // Calculate elapsed time
  useEffect(() => {
    if (!activeSession?.started_at) return;

    const updateElapsed = () => {
      const start = new Date(activeSession.started_at).getTime();
      const now = Date.now();
      setElapsedTime(Math.floor((now - start) / 1000 / 60)); // minutes
    };

    updateElapsed();
    const interval = setInterval(updateElapsed, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [activeSession?.started_at]);

  const getLocation = async (): Promise<{ latitude: number; longitude: number; accuracy: number } | null> => {
    return new Promise((resolve) => {
      setLocation({ 
        loading: true, 
        error: null, 
        latitude: null, 
        longitude: null, 
        address: null,
        accuracy: null,
        timestamp: null
      });

      if (!navigator.geolocation) {
        setLocation(prev => ({ ...prev, loading: false, error: "Geolocalizzazione non supportata" }));
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          const timestamp = position.timestamp;
          
          setLocation({
            loading: false,
            error: null,
            latitude,
            longitude,
            address: null,
            accuracy,
            timestamp,
          });
          resolve({ latitude, longitude, accuracy });
        },
        (error) => {
          let errorMessage = "Impossibile ottenere la posizione";
          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage = "Permesso di geolocalizzazione negato. Abilita il GPS nelle impostazioni.";
              break;
            case error.POSITION_UNAVAILABLE:
              errorMessage = "GPS non disponibile. Verifica che il dispositivo abbia il GPS attivo.";
              break;
            case error.TIMEOUT:
              errorMessage = "Timeout GPS. Riprova in un'area con migliore copertura.";
              break;
          }
          setLocation(prev => ({ ...prev, loading: false, error: errorMessage }));
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );
    });
  };
  
  const getAccuracyLevel = (accuracy: number | null): { label: string; color: string } => {
    if (!accuracy) return { label: "Sconosciuta", color: "text-muted-foreground" };
    if (accuracy <= 10) return { label: "Ottima", color: "text-green-600" };
    if (accuracy <= 30) return { label: "Buona", color: "text-green-500" };
    if (accuracy <= 100) return { label: "Media", color: "text-yellow-500" };
    return { label: "Bassa", color: "text-red-500" };
  };

  const handleStartIntervention = async () => {
    const loc = await getLocation();
    
    startIntervention.mutate(
      {
        ticket_id: ticketId,
        latitude: loc?.latitude,
        longitude: loc?.longitude,
      },
      {
        onSuccess: (data) => {
          onSessionStarted?.(data.id);
        },
      }
    );
  };

  const handleEndIntervention = async () => {
    if (!activeSession) return;

    const loc = await getLocation();
    
    endIntervention.mutate(
      {
        session_id: activeSession.id,
        latitude: loc?.latitude,
        longitude: loc?.longitude,
      },
      {
        onSuccess: () => {
          onSessionEnded?.();
        },
      }
    );
  };

  const isThisTicketActive =
    activeSession?.ticket_id === ticketId || (!!activeSession && isRelatedSession);
  const hasOtherActiveSession = !!activeSession && !isThisTicketActive;
  const isLoading = startIntervention.isPending || endIntervention.isPending || location.loading;

  if (isLoadingSession) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn(isThisTicketActive && "border-green-500 border-2")}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Intervento
          </span>
          {isThisTicketActive && (
            <Badge variant="default" className="bg-green-500">
              In corso
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Active session info */}
        {isThisTicketActive && (
          <div className="bg-green-50 dark:bg-green-950/20 rounded-lg p-4">
            <div className="text-center mb-3">
              <p className="text-sm text-muted-foreground mb-1">Tempo trascorso</p>
              <p className="text-3xl font-bold text-green-600 dark:text-green-400">
                {formatDuration(elapsedTime)}
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Inizio: {new Date(activeSession!.started_at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
            
            {/* GPS info for active session */}
            {activeSession?.start_latitude && activeSession?.start_longitude && (
              <div className="border-t border-green-200 dark:border-green-800 pt-3 mt-3">
                <div className="flex items-center justify-center gap-2 text-xs text-green-700 dark:text-green-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>GPS registrato all'arrivo</span>
                </div>
                {activeSession.estimated_distance_km && (
                  <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mt-1">
                    <Navigation className="h-3 w-3" />
                    <span>Distanza stimata: {activeSession.estimated_distance_km} km</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Warning for other active session */}
        {hasOtherActiveSession && (
          <div className="bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              Hai già un intervento in corso su un altro ticket. Chiudilo prima di iniziarne uno nuovo.
            </p>
          </div>
        )}

        {/* Location error */}
        {location.error && (
          <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-start gap-2">
            <MapPin className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-800 dark:text-red-200">{location.error}</p>
          </div>
        )}

        {/* Action buttons */}
        {!isThisTicketActive ? (
          <Button
            size="lg"
            className="w-full h-16 text-lg"
            onClick={handleStartIntervention}
            disabled={isLoading || hasOtherActiveSession}
          >
            {isLoading ? (
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
            ) : (
              <Play className="h-6 w-6 mr-2" />
            )}
            Inizia Intervento
          </Button>
        ) : isThisTicketActive && !hideEndButton ? (
          <Button
            size="lg"
            variant="destructive"
            className="w-full h-16 text-lg"
            onClick={handleEndIntervention}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
            ) : (
              <Square className="h-6 w-6 mr-2" />
            )}
            Termina Intervento
          </Button>
        ) : isThisTicketActive ? (
          <div className="text-center text-sm text-muted-foreground py-2">
            Usa "Completa Intervento" nel tab Firma per terminare
          </div>
        ) : null}

        {/* Location info */}
        {location.latitude && (
          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-muted-foreground">
                <MapPin className="h-3 w-3" />
                Posizione GPS
              </span>
              <span className={cn("font-medium", getAccuracyLevel(location.accuracy).color)}>
                Precisione: {getAccuracyLevel(location.accuracy).label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground text-center font-mono">
              {location.latitude.toFixed(6)}, {location.longitude?.toFixed(6)}
            </p>
            {location.accuracy && (
              <p className="text-xs text-muted-foreground text-center">
                ±{Math.round(location.accuracy)}m
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
