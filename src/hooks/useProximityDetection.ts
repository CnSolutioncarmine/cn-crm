import { useState, useEffect, useCallback, useRef } from "react";
import { TechnicianTicket } from "./useTechnicianTickets";
import { useGeocoding } from "./useGeocoding";
import { calculateDistanceKm } from "@/lib/geoUtils";
import { supabase } from "@/integrations/supabase/client";

interface ProximityAlert {
  ticket: TechnicianTicket;
  distance: number; // in meters
  clientAddress: string;
}

interface LeavingAlert {
  ticketId: string;
  ticketSubject: string;
  clientName: string;
  distance: number;
}

export interface MissedStartInfo {
  ticket: TechnicianTicket;
  arrivalTimestamp: number; // ms epoch — first time entered geofence
  minutesInside: number;
  clientAddress: string;
}

export type GpsQuality = 'acquiring' | 'unstable' | 'stable';

const ARRIVAL_LS_KEY = "tecnico_geofence_arrivals_v1";
const ARRIVAL_TTL_MS = 12 * 60 * 60 * 1000; // 12h

// --- GPS stabilization tuning ---
// Rolling buffer length used for the moving-average centroid.
const GPS_BUFFER_SIZE = 5;
// Discard fixes worse than this accuracy (meters). Above this they are kept
// only as "low quality" hints but never trigger a state change.
const GPS_MAX_ACCURACY_M = 100;
// Above this accuracy we consider the GPS still "acquiring".
const GPS_ACQUIRING_ACCURACY_M = 60;
// How long a candidate inside/outside state must persist (ms) before the
// banner state actually flips. Prevents border flapping / oscillation.
const DWELL_TIME_MS = 60 * 1000;

interface GpsSample {
  lat: number;
  lon: number;
  accuracy: number;
  ts: number;
}

type ArrivalsMap = Record<string, number>; // ticketId -> ms timestamp

function readArrivals(): ArrivalsMap {
  try {
    const raw = localStorage.getItem(ARRIVAL_LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ArrivalsMap;
    const now = Date.now();
    const cleaned: ArrivalsMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "number" && now - v < ARRIVAL_TTL_MS) cleaned[k] = v;
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeArrivals(map: ArrivalsMap) {
  try {
    localStorage.setItem(ARRIVAL_LS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getGeofenceArrival(ticketId: string): number | null {
  const m = readArrivals();
  return m[ticketId] ?? null;
}

export function clearGeofenceArrival(ticketId: string) {
  const m = readArrivals();
  if (ticketId in m) {
    delete m[ticketId];
    writeArrivals(m);
  }
}

interface UseProximityDetectionOptions {
  tickets: TechnicianTicket[] | undefined;
  enabled: boolean;
  radiusMeters?: number; // Default 100m
  checkIntervalMs?: number; // Default 30 seconds
  activeTicketId?: string | null; // Current active intervention ticket
  activeTicketClientAddress?: string | null; // Address of active ticket's client
  activeTicketSubject?: string | null;
  activeTicketClientName?: string | null;
  leavingRadiusMeters?: number; // Default 50m
  onGeofenceEvent?: (event: { type: 'arrival' | 'departure'; ticketId: string; ticketSubject: string; clientName: string; distance: number }) => void;
}

export function useProximityDetection({
  tickets,
  enabled,
  radiusMeters = 100,
  checkIntervalMs = 30000,
  activeTicketId,
  activeTicketClientAddress,
  activeTicketSubject,
  activeTicketClientName,
  leavingRadiusMeters = 50,
  onGeofenceEvent,
}: UseProximityDetectionOptions) {
  const [proximityAlert, setProximityAlert] = useState<ProximityAlert | null>(null);
  const [leavingAlert, setLeavingAlert] = useState<LeavingAlert | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [lastPosition, setLastPosition] = useState<GeolocationPosition | null>(null);
  const [missedStartInfo, setMissedStartInfo] = useState<MissedStartInfo | null>(null);
  const [gpsQuality, setGpsQuality] = useState<GpsQuality>('acquiring');
  const { geocodeAddress } = useGeocoding();
  
  // Cache geocoded addresses to avoid repeated API calls
  const geocodeCacheRef = useRef<Map<string, { lat: number; lon: number }>>(new Map());
  // Cache resolved primary-location addresses per client_id, to avoid
  // re-fetching them every cycle when ticket/client carries no address.
  const primaryLocationCacheRef = useRef<Map<string, string | null>>(new Map());
  const dismissedTicketsRef = useRef<Set<string>>(new Set());
  const dismissedLeavingRef = useRef<Set<string>>(new Set());
  const watchIdRef = useRef<number | null>(null);
  // Track if technician was inside the client radius (for leaving detection)
  const wasInsideRef = useRef<boolean>(false);
  // Rolling buffer of recent GPS samples used to smooth jitter.
  const gpsBufferRef = useRef<GpsSample[]>([]);
  // Per-ticket dwell tracking: when did we *first* see a candidate state
  // (inside/outside). The state only flips after DWELL_TIME_MS.
  const candidateStateRef = useRef<Map<string, { state: 'inside' | 'outside'; since: number }>>(new Map());
  // Confirmed state per ticket — what we currently believe.
  const confirmedInsideRef = useRef<Map<string, boolean>>(new Map());

  // Get the best available address for a ticket, with fallback chain:
  //  1. Machine installation address (most specific)
  //  2. Client installation address
  //  3. Client primary location (fetched on-demand from client_locations)
  const getClientAddress = useCallback(
    async (ticket: TechnicianTicket): Promise<string | null> => {
      const m: any = (ticket as any).machine;
      if (m?.installation_address) {
        return [m.installation_address, m.installation_city].filter(Boolean).join(", ");
      }
      const c: any = ticket.client;
      if (c?.installation_address) {
        return [c.installation_address, c.installation_city].filter(Boolean).join(", ");
      }
      const clientId: string | undefined = c?.id;
      if (!clientId) return null;
      if (primaryLocationCacheRef.current.has(clientId)) {
        return primaryLocationCacheRef.current.get(clientId) ?? null;
      }
      try {
        const { data } = await supabase
          .from("client_locations")
          .select("address, city, is_primary")
          .eq("client_id", clientId)
          .order("is_primary", { ascending: false })
          .limit(1)
          .maybeSingle();
        const addr = data?.address
          ? [data.address, data.city].filter(Boolean).join(", ")
          : null;
        primaryLocationCacheRef.current.set(clientId, addr);
        return addr;
      } catch {
        primaryLocationCacheRef.current.set(clientId, null);
        return null;
      }
    },
    [],
  );

  // Geocode address and cache result
  const getCoordinates = useCallback(async (address: string): Promise<{ lat: number; lon: number } | null> => {
    if (geocodeCacheRef.current.has(address)) {
      return geocodeCacheRef.current.get(address)!;
    }

    const result = await geocodeAddress(address);
    if (result) {
      const coords = { lat: result.lat, lon: result.lon };
      geocodeCacheRef.current.set(address, coords);
      return coords;
    }
    return null;
  }, [geocodeAddress]);

  // Check proximity to all assigned tickets + leaving detection
  const checkProximity = useCallback(async (position: GeolocationPosition) => {
    if (isChecking) return;

    setIsChecking(true);
    setLastPosition(position);

    const rawAccuracy = position.coords.accuracy ?? 9999;

    // --- GPS quality gate + moving average ---
    // Always update the quality indicator from the *raw* fix so the UI
    // can show "acquiring" / "unstable" while we wait for good samples.
    if (rawAccuracy > GPS_MAX_ACCURACY_M) {
      setGpsQuality('unstable');
      // Skip this fix entirely — too noisy to reason about geofence state.
      setIsChecking(false);
      return;
    }
    if (rawAccuracy > GPS_ACQUIRING_ACCURACY_M) {
      setGpsQuality('acquiring');
    } else {
      setGpsQuality('stable');
    }

    // Push into rolling buffer, then compute centroid.
    const buf = gpsBufferRef.current;
    buf.push({
      lat: position.coords.latitude,
      lon: position.coords.longitude,
      accuracy: rawAccuracy,
      ts: Date.now(),
    });
    if (buf.length > GPS_BUFFER_SIZE) buf.shift();

    // Need at least 3 samples before we trust the average for state changes.
    if (buf.length < 3) {
      setIsChecking(false);
      return;
    }

    const userLat = buf.reduce((s, p) => s + p.lat, 0) / buf.length;
    const userLon = buf.reduce((s, p) => s + p.lon, 0) / buf.length;
    const now = Date.now();

    // Helper: given a raw inside/outside observation, return true only when
    // that state has persisted for at least DWELL_TIME_MS (with hysteresis
    // already baked in by the caller's `exitMargin`).
    const confirmState = (
      ticketId: string,
      observed: 'inside' | 'outside',
    ): { confirmed: boolean; state: 'inside' | 'outside' } => {
      const current = candidateStateRef.current.get(ticketId);
      if (!current || current.state !== observed) {
        candidateStateRef.current.set(ticketId, { state: observed, since: now });
        // Not yet confirmed: keep previous confirmed state.
        const wasInside = confirmedInsideRef.current.get(ticketId) ?? false;
        return { confirmed: false, state: wasInside ? 'inside' : 'outside' };
      }
      if (now - current.since >= DWELL_TIME_MS) {
        confirmedInsideRef.current.set(ticketId, observed === 'inside');
        return { confirmed: true, state: observed };
      }
      const wasInside = confirmedInsideRef.current.get(ticketId) ?? false;
      return { confirmed: false, state: wasInside ? 'inside' : 'outside' };
    };

    // --- Leaving detection for active ticket ---
    if (activeTicketId && activeTicketClientAddress && !dismissedLeavingRef.current.has(activeTicketId)) {
      const activeCoords = await getCoordinates(activeTicketClientAddress);
      if (activeCoords) {
        const distKm = calculateDistanceKm(userLat, userLon, activeCoords.lat, activeCoords.lon);
        const distMeters = distKm * 1000;

        if (distMeters <= leavingRadiusMeters) {
          // Technician is inside radius — mark as "was inside"
          wasInsideRef.current = true;
        } else if (wasInsideRef.current && distMeters > leavingRadiusMeters) {
          // Was inside, now outside → trigger leaving alert
          setLeavingAlert({
            ticketId: activeTicketId,
            ticketSubject: activeTicketSubject || "Intervento in corso",
            clientName: activeTicketClientName || "",
            distance: Math.round(distMeters),
          });
          // Fire geofence departure event
          onGeofenceEvent?.({
            type: 'departure',
            ticketId: activeTicketId,
            ticketSubject: activeTicketSubject || "Intervento in corso",
            clientName: activeTicketClientName || "",
            distance: Math.round(distMeters),
          });
        }
      }
    }

    // --- Approach detection (only when no active session) ---
    if (!activeTicketId && tickets && tickets.length > 0) {
      // Track first ticket the technician is currently inside (for missed-start banner)
      let firstInsideTicket: { ticket: TechnicianTicket; address: string } | null = null;
      const arrivals = readArrivals();
      const exitMargin = (radiusMeters + 50); // hysteresis to avoid flicker

      for (const ticket of tickets) {
        if (ticket.status === 'in_progress' || ticket.status === 'resolved' || ticket.status === 'closed') continue;

        const clientAddress = await getClientAddress(ticket);
        if (!clientAddress) continue;

        const coords = await getCoordinates(clientAddress);
        if (!coords) continue;

        const distanceKm = calculateDistanceKm(userLat, userLon, coords.lat, coords.lon);
        const distanceMeters = distanceKm * 1000;

        // Raw observation with hysteresis on the exit edge.
        const wasInside = confirmedInsideRef.current.get(ticket.id) ?? false;
        const rawObserved: 'inside' | 'outside' =
          distanceMeters <= radiusMeters
            ? 'inside'
            : (wasInside && distanceMeters <= exitMargin)
              ? 'inside' // still in hysteresis band → stay inside
              : 'outside';

        const { state: confirmed } = confirmState(ticket.id, rawObserved);

        if (confirmed === 'inside') {
          // Persist arrival timestamp the first time we see the tech inside
          if (!arrivals[ticket.id]) {
            arrivals[ticket.id] = Date.now();
            writeArrivals(arrivals);
          }

          if (!firstInsideTicket) {
            firstInsideTicket = { ticket, address: clientAddress };
          }

          if (!dismissedTicketsRef.current.has(ticket.id) && !proximityAlert) {
            setProximityAlert({
              ticket,
              distance: Math.round(distanceMeters),
              clientAddress,
            });
            onGeofenceEvent?.({
              type: 'arrival',
              ticketId: ticket.id,
              ticketSubject: ticket.subject || "",
              clientName: ticket.client?.company_name || "",
              distance: Math.round(distanceMeters),
            });
          }
        } else if (confirmed === 'outside' && distanceMeters > exitMargin && arrivals[ticket.id]) {
          // Technician has clearly left (confirmed by dwell + hysteresis)
          // — clear stored arrival so re-arrival re-triggers banner.
          delete arrivals[ticket.id];
          writeArrivals(arrivals);
          dismissedTicketsRef.current.delete(ticket.id);
          confirmedInsideRef.current.delete(ticket.id);
          candidateStateRef.current.delete(ticket.id);
        }
      }

      // Update missed-start banner state
      if (firstInsideTicket) {
        const arrivalTs = arrivals[firstInsideTicket.ticket.id];
        if (arrivalTs) {
          const minutesInside = Math.floor((Date.now() - arrivalTs) / 60000);
          setMissedStartInfo({
            ticket: firstInsideTicket.ticket,
            arrivalTimestamp: arrivalTs,
            minutesInside,
            clientAddress: firstInsideTicket.address,
          });
        }
      } else {
        setMissedStartInfo(null);
      }
    }

    setIsChecking(false);
  }, [tickets, isChecking, getClientAddress, getCoordinates, radiusMeters, activeTicketId, activeTicketClientAddress, activeTicketSubject, activeTicketClientName, leavingRadiusMeters, onGeofenceEvent, proximityAlert]);

  // Dismiss approach alert
  const dismissAlert = useCallback(() => {
    if (proximityAlert) {
      dismissedTicketsRef.current.add(proximityAlert.ticket.id);
    }
    setProximityAlert(null);
  }, [proximityAlert]);

  // Dismiss leaving alert
  const dismissLeavingAlert = useCallback(() => {
    if (leavingAlert) {
      dismissedLeavingRef.current.add(leavingAlert.ticketId);
    }
    setLeavingAlert(null);
  }, [leavingAlert]);

  // Clear a specific ticket from dismissed list
  const clearDismissed = useCallback((ticketId: string) => {
    dismissedTicketsRef.current.delete(ticketId);
    dismissedLeavingRef.current.delete(ticketId);
  }, []);

  // Reset wasInside when active ticket changes
  useEffect(() => {
    wasInsideRef.current = false;
    // If there's an active ticket, assume technician started inside
    if (activeTicketId) {
      wasInsideRef.current = true;
    }
  }, [activeTicketId]);

  // Start/stop watching position
  useEffect(() => {
    const shouldWatch = enabled || !!activeTicketId;
    
    if (!shouldWatch) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!navigator.geolocation) {
      console.warn("Geolocation not available");
      return;
    }

    let highAccuracy = true;
    let lastWarnTs = 0;
    let timeoutCount = 0;

    const startWatch = () => {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          timeoutCount = 0;
          checkProximity(position);
        },
        (error) => {
          // Throttle noisy warnings (one every 5 minutes max).
          const now = Date.now();
          if (now - lastWarnTs > 5 * 60_000) {
            console.warn("Geolocation error:", error.message);
            lastWarnTs = now;
          }
          // After repeated TIMEOUTs (code 3) on high-accuracy (typical on
          // desktop browsers without GPS), downgrade to low accuracy to stop
          // the loop and still get coarse coords.
          if (error.code === 3 && highAccuracy) {
            timeoutCount += 1;
            if (timeoutCount >= 2) {
              highAccuracy = false;
              if (watchIdRef.current !== null) {
                navigator.geolocation.clearWatch(watchIdRef.current);
                watchIdRef.current = null;
              }
              startWatch();
            }
          }
        },
        {
          enableHighAccuracy: highAccuracy,
          timeout: 30000,
          maximumAge: checkIntervalMs,
        }
      );
    };

    startWatch();

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [enabled, activeTicketId, checkProximity, checkIntervalMs]);

  return {
    proximityAlert,
    leavingAlert,
    dismissAlert,
    dismissLeavingAlert,
    clearDismissed,
    isChecking,
    lastPosition,
    missedStartInfo,
    gpsQuality,
  };
}
