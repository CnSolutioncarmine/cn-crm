import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  getAllQueuedClosureIntents,
  removeClosureIntent,
  updateClosureIntentAttempt,
  getClosureQueueLength,
} from "@/lib/offlineDb";
import { logTecnicoError } from "@/lib/tecnicoErrorLogger";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Replays queued closure intents (from IndexedDB) when the device is online.
 * Used after a network drop mid-closure. Each intent calls close_log_with_otp
 * idempotently — the RPC will no-op if the log is already closed.
 */
export function useClosureQueueReplay() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(0);
  const [replaying, setReplaying] = useState(false);

  const refreshCount = useCallback(async () => {
    try {
      setPending(await getClosureQueueLength());
    } catch {
      /* ignore */
    }
  }, []);

  const replay = useCallback(async () => {
    if (replaying) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    setReplaying(true);
    let success = 0;
    let failed = 0;
    try {
      const items = await getAllQueuedClosureIntents();
      for (const item of items) {
        try {
          await supabase.rpc("close_log_with_otp", {
            p_log_id: item.ticketId,
            p_closure_method: item.closureMethod,
            p_closure_reason_code: null,
            p_closure_notes: item.closureNotes,
            p_closure_session_id: item.closureSessionId,
          } as never);
          await removeClosureIntent(item.id!);
          success++;
        } catch (err) {
          failed++;
          await updateClosureIntentAttempt(item.id!, {
            attempts: (item.attempts || 0) + 1,
            lastError: err instanceof Error ? err.message : String(err),
          });
          await logTecnicoError({
            phase: "closure_replay",
            error: err,
            ticketId: item.ticketId,
            context: { sessionId: item.sessionId, attempts: (item.attempts || 0) + 1 },
          });
        }
      }
      if (success > 0) {
        toast({
          title: "Chiusure sincronizzate",
          description: `${success} chiusura/e replicata/e con successo${failed ? `, ${failed} ancora in coda` : ""}.`,
        });
        queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
        queryClient.invalidateQueries({ queryKey: ["tickets"] });
        queryClient.invalidateQueries({ queryKey: ["logs"] });
      }
    } finally {
      setReplaying(false);
      await refreshCount();
    }
  }, [replaying, toast, queryClient, refreshCount]);

  useEffect(() => {
    refreshCount();
    const onOnline = () => replay();
    window.addEventListener("online", onOnline);
    // Try immediately if we're already online and queue exists
    if (typeof navigator === "undefined" || navigator.onLine) {
      replay();
    }
    // Poll every 30s: if the queue still has items, retry the replay.
    // Previously only refreshCount ran here, so a failed initial replay
    // would only retry on a fresh `online` event — meaning a tech with
    // continuous connectivity but a flaky RPC would keep the closure
    // stuck in the queue forever.
    const interval = setInterval(async () => {
      await refreshCount();
      if (typeof navigator === "undefined" || navigator.onLine) {
        const len = await getClosureQueueLength().catch(() => 0);
        if (len > 0) replay();
      }
    }, 30000);
    return () => {
      window.removeEventListener("online", onOnline);
      clearInterval(interval);
    };
  }, [replay, refreshCount]);

  return { pending, replaying, replay, refreshCount };
}