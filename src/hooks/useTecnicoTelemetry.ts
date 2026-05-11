import { useEffect } from "react";
import { useCurrentEmployee } from "./useCurrentEmployee";
import { flushBufferedEvents, logTecnicoEvent } from "@/lib/tecnicoTelemetry";

/**
 * Hook globale: salva employee_id in localStorage per il logger
 * e flush eventi bufferizzati al ritorno online.
 */
export function useTecnicoTelemetry() {
  const { data: employee } = useCurrentEmployee();

  useEffect(() => {
    if (employee?.id) {
      try {
        localStorage.setItem("current_employee_id", employee.id);
      } catch {
        // ignore
      }
    }
  }, [employee?.id]);

  useEffect(() => {
    const handleOnline = () => {
      void flushBufferedEvents();
    };
    window.addEventListener("online", handleOnline);
    // Try a flush on mount too
    if (navigator.onLine) {
      void flushBufferedEvents();
    }
    return () => window.removeEventListener("online", handleOnline);
  }, []);

  return { logEvent: logTecnicoEvent };
}