import { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useActiveSession } from "@/hooks/useInterventionSession";
import { useLocation } from "react-router-dom";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

/**
 * GPS Hub centralizzato per l'app tecnico.
 *
 * Obiettivo: un SOLO `watchPosition` per tutta l'app durante il turno.
 * Tutti i consumer (meteo, mappa, ticket detail, ecc.) leggono `lastPosition`
 * dal context invece di chiamare `navigator.geolocation.getCurrentPosition`.
 * Questo risolve il sintomo "icona GPS lampeggiante" e riduce drasticamente
 * il consumo batteria.
 *
 * Privacy:
 *  - Tracking attivo solo se l'utente NON l'ha disabilitato esplicitamente.
 *  - Posizione salvata su DB: solo manager (admin / responsabile tecnico /
 *    responsabile commerciale) possono leggerla via RLS.
 *  - Heartbeat history ogni ~2 minuti per ricostruire i tragitti.
 */

const TRACKING_PREF_KEY = "tecnico_gps_tracking_enabled";
const HEARTBEAT_INTERVAL_MS = 120_000; // 2 min
const UPSERT_THROTTLE_MS = 30_000; // upsert technician_locations max 1x/30s
const MIN_DISTANCE_M_FOR_UPSERT = 50; // o se ti sei spostato di 50m

export interface GPSPosition {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  timestamp: number;
}

interface BatteryInfo {
  level: number | null;
  charging: boolean | null;
}

interface TechnicianGPSContextValue {
  enabled: boolean;
  setEnabled: (v: boolean) => void;
  status: "idle" | "starting" | "tracking" | "denied" | "error" | "unsupported";
  lastPosition: GPSPosition | null;
  battery: BatteryInfo;
  /** Forza un fix sincrono (per timbrature, foto, SOS che richiedono fix fresco). */
  requestFreshFix: (timeoutMs?: number) => Promise<GPSPosition | null>;
}

const TechnicianGPSContext = createContext<TechnicianGPSContextValue | null>(null);

function readPref(): boolean {
  if (typeof window === "undefined") return true;
  const v = localStorage.getItem(TRACKING_PREF_KEY);
  // default: ON per i tecnici (devono essere localizzati durante il turno)
  return v === null ? true : v === "1";
}

function writePref(v: boolean) {
  try {
    localStorage.setItem(TRACKING_PREF_KEY, v ? "1" : "0");
  } catch {
    // ignore
  }
}

/** Distanza in metri (Haversine) */
function distanceMeters(a: GPSPosition, b: { latitude: number; longitude: number }): number {
  const R = 6371000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function TechnicianGPSProvider({ children }: { children: ReactNode }) {
  const { data: employee } = useCurrentEmployee();
  const { data: activeSession } = useActiveSession(employee?.id);
  const location = useLocation();

  const [enabled, setEnabledState] = useState<boolean>(readPref);
  const [status, setStatus] = useState<TechnicianGPSContextValue["status"]>("idle");
  const [lastPosition, setLastPosition] = useState<GPSPosition | null>(null);
  const [battery, setBattery] = useState<BatteryInfo>({ level: null, charging: null });

  const watchIdRef = useRef<number | null>(null);
  const lastUpsertAtRef = useRef<number>(0);
  const lastUpsertPosRef = useRef<GPSPosition | null>(null);
  const lastHistoryAtRef = useRef<number>(0);

  const setEnabled = useCallback((v: boolean) => {
    writePref(v);
    setEnabledState(v);
  }, []);

  // --- Battery monitoring (best-effort, opzionale) -----------------------------
  useEffect(() => {
    let detach: (() => void) | undefined;
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (k: string, cb: () => void) => void;
        removeEventListener: (k: string, cb: () => void) => void;
      }>;
    };
    if (typeof nav.getBattery === "function") {
      void nav.getBattery!().then((b) => {
        const update = () => setBattery({ level: b.level, charging: b.charging });
        update();
        b.addEventListener("levelchange", update);
        b.addEventListener("chargingchange", update);
        detach = () => {
          b.removeEventListener("levelchange", update);
          b.removeEventListener("chargingchange", update);
        };
      }).catch(() => {});
    }
    return () => detach?.();
  }, []);

  // --- Persistenza su DB -------------------------------------------------------
  const persistPosition = useCallback(
    async (pos: GPSPosition) => {
      if (!employee?.id) return;
      const now = Date.now();
      const movedFar =
        !lastUpsertPosRef.current ||
        distanceMeters(pos, lastUpsertPosRef.current) >= MIN_DISTANCE_M_FOR_UPSERT;
      const throttleOk = now - lastUpsertAtRef.current >= UPSERT_THROTTLE_MS;
      if (!throttleOk && !movedFar) return;

      lastUpsertAtRef.current = now;
      lastUpsertPosRef.current = pos;

      const payload = {
        employee_id: employee.id,
        company_id: (employee as { company_id?: string }).company_id ?? null,
        latitude: pos.latitude,
        longitude: pos.longitude,
        accuracy: pos.accuracy,
        speed: pos.speed,
        heading: pos.heading,
        battery_level: battery.level,
        is_charging: battery.charging,
        active_ticket_id: activeSession?.ticket_id ?? null,
        current_route: location.pathname,
        app_state: typeof document !== "undefined" ? document.visibilityState : null,
        last_updated: new Date().toISOString(),
      };

      // upsert su technician_locations (UNIQUE su employee_id)
      try {
        const { error: upsertErr } = await supabase
          .from("technician_locations")
          .upsert(payload as never, { onConflict: "employee_id" });
        if (upsertErr) {
          console.warn("[GPS Hub] technician_locations upsert failed:", upsertErr.message);
        }
      } catch (e) {
        console.warn("[GPS Hub] technician_locations upsert exception:", e);
      }

      // history ogni ~HEARTBEAT_INTERVAL_MS
      if (now - lastHistoryAtRef.current >= HEARTBEAT_INTERVAL_MS) {
        lastHistoryAtRef.current = now;
        try {
          await supabase.from("technician_location_history").insert({
            employee_id: employee.id,
            company_id: (employee as { company_id?: string }).company_id ?? null,
            ticket_id: activeSession?.ticket_id ?? null,
            latitude: pos.latitude,
            longitude: pos.longitude,
            accuracy: pos.accuracy,
            speed: pos.speed,
            heading: pos.heading,
            battery_level: battery.level,
            is_charging: battery.charging,
          } as never);
        } catch {
          // best-effort
        }
      }
    },
    [employee, activeSession?.ticket_id, location.pathname, battery],
  );

  // --- Watch unico -------------------------------------------------------------
  useEffect(() => {
    // Stop se disabilitato
    if (!enabled) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setStatus("idle");
      return;
    }
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }

    setStatus("starting");
    void logTecnicoEvent({
      event_name: "gps_hub_start",
      event_category: "session",
      metadata: { route: location.pathname },
    });

    watchIdRef.current = navigator.geolocation.watchPosition(
      (p) => {
        const pos: GPSPosition = {
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy ?? null,
          speed: p.coords.speed ?? null,
          heading: p.coords.heading ?? null,
          timestamp: p.timestamp,
        };
        setLastPosition(pos);
        setStatus("tracking");
        void persistPosition(pos);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus("denied");
        } else {
          setStatus("error");
        }
        void logTecnicoEvent({
          event_name: "gps_hub_error",
          event_category: "error",
          metadata: { code: err.code, message: err.message },
        });
      },
      {
        enableHighAccuracy: true,
        // Riusa fix recenti fino a 30s — riduce on/off del chip GPS
        maximumAge: 30_000,
        timeout: 30_000,
      },
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    // persistPosition cambia spesso; lo prendiamo via ref-style chiamandolo dentro callback
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // Cleanup row a logout / smontaggio: il record resta ma diventa "offline" perché last_updated invecchia.

  // Re-persist quando cambia ticket attivo o route → aggiorna stato live anche senza nuovo fix
  useEffect(() => {
    if (lastPosition) void persistPosition(lastPosition);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession?.ticket_id, location.pathname]);

  const requestFreshFix = useCallback(
    (timeoutMs = 8000): Promise<GPSPosition | null> => {
      return new Promise((resolve) => {
        if (!("geolocation" in navigator)) return resolve(null);
        // Se abbiamo un fix recente (<10s), restituiscilo subito
        if (lastPosition && Date.now() - lastPosition.timestamp < 10_000) {
          return resolve(lastPosition);
        }
        navigator.geolocation.getCurrentPosition(
          (p) => {
            const pos: GPSPosition = {
              latitude: p.coords.latitude,
              longitude: p.coords.longitude,
              accuracy: p.coords.accuracy ?? null,
              speed: p.coords.speed ?? null,
              heading: p.coords.heading ?? null,
              timestamp: p.timestamp,
            };
            setLastPosition(pos);
            void persistPosition(pos);
            resolve(pos);
          },
          () => resolve(lastPosition ?? null),
          { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30_000 },
        );
      });
    },
    [lastPosition, persistPosition],
  );

  return (
    <TechnicianGPSContext.Provider
      value={{ enabled, setEnabled, status, lastPosition, battery, requestFreshFix }}
    >
      {children}
    </TechnicianGPSContext.Provider>
  );
}

/**
 * Hook principale per consumare il GPS Hub.
 * Se chiamato fuori dal provider (es. componenti CRM admin), restituisce uno
 * stub disabilitato senza esplodere — così è safe da importare ovunque.
 */
export function useTechnicianGPS(): TechnicianGPSContextValue {
  const ctx = useContext(TechnicianGPSContext);
  if (ctx) return ctx;
  return {
    enabled: false,
    setEnabled: () => {},
    status: "idle",
    lastPosition: null,
    battery: { level: null, charging: null },
    requestFreshFix: async () => null,
  };
}