import { useEffect, useRef, useState } from "react";

const DRIVING_MODE_ENABLED_KEY = "tecnico-driving-mode-enabled";
const SPEED_ENTER_KMH = 25;
const SPEED_EXIT_KMH = 5;
const EXIT_DELAY_MS = 30_000; // resta acceso per 30s sotto soglia

/**
 * Driving Mode: rileva se il tecnico sta guidando (>25 km/h) tramite Geolocation API.
 * Restituisce isDriving, speedKmh, e lo stato attivo dell'opt-in nelle impostazioni.
 *
 * NB: la geolocalizzazione richiede permesso utente. Se assente, isDriving resta false.
 */
export function useDrivingMode() {
  const [enabled, setEnabledState] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(DRIVING_MODE_ENABLED_KEY) === "1";
  });
  const [isDriving, setIsDriving] = useState(false);
  const [speedKmh, setSpeedKmh] = useState(0);
  const watchIdRef = useRef<number | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setEnabled = (v: boolean) => {
    setEnabledState(v);
    try {
      localStorage.setItem(DRIVING_MODE_ENABLED_KEY, v ? "1" : "0");
    } catch {}
  };

  useEffect(() => {
    if (!enabled) {
      setIsDriving(false);
      setSpeedKmh(0);
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!("geolocation" in navigator)) return;

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const speedMs = pos.coords.speed; // m/s, può essere null
        const kmh = speedMs && speedMs > 0 ? speedMs * 3.6 : 0;
        setSpeedKmh(kmh);

        if (kmh >= SPEED_ENTER_KMH) {
          if (exitTimerRef.current) {
            clearTimeout(exitTimerRef.current);
            exitTimerRef.current = null;
          }
          setIsDriving(true);
        } else if (kmh < SPEED_EXIT_KMH) {
          if (!exitTimerRef.current) {
            exitTimerRef.current = setTimeout(() => {
              setIsDriving(false);
              exitTimerRef.current = null;
            }, EXIT_DELAY_MS);
          }
        }
      },
      () => {
        // Permesso negato o errore: spegni driving mode
        setIsDriving(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, [enabled]);

  return { enabled, setEnabled, isDriving, speedKmh };
}