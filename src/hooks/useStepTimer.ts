import { useEffect, useRef } from "react";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

/**
 * Misura il tempo speso su ogni step di un wizard / flow e logga
 * un evento `flow.step.duration` su `tecnico_app_events` quando lo step
 * cambia o il componente viene smontato. Usato per identificare punti
 * di frizione (es. step "Firma cliente" che richiede 5 minuti).
 */
export function useStepTimer(opts: {
  flow: string;
  step: string;
  ticketId?: string | null;
  enabled?: boolean;
}) {
  const { flow, step, ticketId, enabled = true } = opts;
  const startedAt = useRef<number>(Date.now());
  const lastStep = useRef<string>(step);

  useEffect(() => {
    if (!enabled) return;
    if (lastStep.current === step) return;
    const elapsedMs = Date.now() - startedAt.current;
    void logTecnicoEvent({
      event_name: "flow.step.duration",
      event_category: "navigation",
      ticket_id: ticketId ?? null,
      metadata: { flow, step: lastStep.current, elapsed_ms: elapsedMs },
    });
    lastStep.current = step;
    startedAt.current = Date.now();
  }, [step, flow, ticketId, enabled]);

  useEffect(() => {
    return () => {
      if (!enabled) return;
      const elapsedMs = Date.now() - startedAt.current;
      if (elapsedMs < 500) return; // ignore very short transitions
      void logTecnicoEvent({
        event_name: "flow.step.duration",
        event_category: "navigation",
        ticket_id: ticketId ?? null,
        metadata: { flow, step: lastStep.current, elapsed_ms: elapsedMs, on_unmount: true },
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}