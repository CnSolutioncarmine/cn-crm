import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';

interface GpsPoint {
  latitude: number;
  longitude: number;
  timestamp: number;
}

interface TravelTimerState {
  isActive: boolean;
  startedAt: string | null;
  elapsedMinutes: number;
  distanceKm: number;
  gpsStatus: 'idle' | 'tracking' | 'error' | 'denied';
  points: GpsPoint[];
}

const TRAVEL_CACHE_KEY = 'tecnico_travel_timer';

// Haversine formula to calculate distance between two GPS points
function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function calculateTotalDistance(points: GpsPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = haversineDistance(
      points[i - 1].latitude, points[i - 1].longitude,
      points[i].latitude, points[i].longitude
    );
    // Ignore jumps > 5km (GPS glitch)
    if (d < 5) total += d;
  }
  // Apply road factor 1.35x
  return Math.round(total * 1.35 * 100) / 100;
}

export function useTravelTimer(ticketId: string, sessionId?: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const watchIdRef = useRef<number | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const [state, setState] = useState<TravelTimerState>(() => {
    // Restore from cache
    try {
      const cached = localStorage.getItem(`${TRAVEL_CACHE_KEY}_${ticketId}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        return { ...parsed, elapsedMinutes: 0 };
      }
    } catch {}
    return {
      isActive: false,
      startedAt: null,
      elapsedMinutes: 0,
      distanceKm: 0,
      gpsStatus: 'idle',
      points: [],
    };
  });

  // Cache state
  useEffect(() => {
    if (state.isActive) {
      localStorage.setItem(`${TRAVEL_CACHE_KEY}_${ticketId}`, JSON.stringify(state));
    }
  }, [state, ticketId]);

  // Update elapsed time
  useEffect(() => {
    if (!state.isActive || !state.startedAt) return;

    const updateElapsed = () => {
      const start = new Date(state.startedAt!).getTime();
      setState(prev => ({
        ...prev,
        elapsedMinutes: Math.floor((Date.now() - start) / 1000 / 60),
      }));
    };

    updateElapsed();
    intervalRef.current = setInterval(updateElapsed, 30000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [state.isActive, state.startedAt]);

  // GPS tracking
  useEffect(() => {
    if (!state.isActive) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!('geolocation' in navigator)) {
      setState(prev => ({ ...prev, gpsStatus: 'error' }));
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const point: GpsPoint = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timestamp: position.timestamp,
        };
        setState(prev => {
          const newPoints = [...prev.points, point];
          return {
            ...prev,
            gpsStatus: 'tracking',
            points: newPoints,
            distanceKm: calculateTotalDistance(newPoints),
          };
        });
      },
      (error) => {
        setState(prev => ({
          ...prev,
          gpsStatus: error.code === error.PERMISSION_DENIED ? 'denied' : 'error',
        }));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 20000,
        timeout: 30000,
      }
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [state.isActive]);

  const startTravel = useCallback(async () => {
    const now = new Date().toISOString();
    setState({
      isActive: true,
      startedAt: now,
      elapsedMinutes: 0,
      distanceKm: 0,
      gpsStatus: 'idle',
      points: [],
    });

    // Save travel_started_at to DB if we have a session
    if (sessionId) {
      await supabase
        .from('intervention_sessions')
        .update({ travel_started_at: now } as any)
        .eq('id', sessionId);
    }

    toast({
      title: "Viaggio iniziato",
      description: "Il GPS sta tracciando il percorso",
    });
  }, [sessionId, toast]);

  const stopTravel = useCallback(async () => {
    const travelEndedAt = new Date().toISOString();
    const distanceKm = state.distanceKm;
    
    setState(prev => ({ ...prev, isActive: false, gpsStatus: 'idle' }));
    localStorage.removeItem(`${TRAVEL_CACHE_KEY}_${ticketId}`);

    // Save to DB
    if (sessionId) {
      await supabase
        .from('intervention_sessions')
        .update({
          travel_ended_at: travelEndedAt,
          travel_distance_km: distanceKm,
        } as any)
        .eq('id', sessionId);
    }

    queryClient.invalidateQueries({ queryKey: ['intervention_sessions'] });

    toast({
      title: "Arrivato dal cliente",
      description: `Viaggio: ${state.elapsedMinutes} min, ${distanceKm} km`,
    });

    return { distanceKm, elapsedMinutes: state.elapsedMinutes };
  }, [sessionId, state.distanceKm, state.elapsedMinutes, ticketId, queryClient, toast]);

  return {
    ...state,
    startTravel,
    stopTravel,
  };
}
