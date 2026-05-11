import { useEffect } from "react";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

/**
 * Hook globale: cattura errori non gestiti (window.error e unhandledrejection)
 * e li logga nella tabella di telemetria.
 */
export function useGlobalErrorTracker() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      void logTecnicoEvent({
        event_name: "window.error",
        event_category: "error",
        metadata: {
          message: e.message,
          source: e.filename,
          line: e.lineno,
          col: e.colno,
          stack: e.error?.stack?.slice(0, 2000),
        },
      });
    };

    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason;
      void logTecnicoEvent({
        event_name: "promise.unhandled_rejection",
        event_category: "error",
        metadata: {
          reason:
            typeof reason === "string"
              ? reason
              : reason?.message ?? JSON.stringify(reason).slice(0, 500),
          stack: reason?.stack?.slice(0, 2000),
        },
      });
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
}