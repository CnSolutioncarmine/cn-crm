import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ActiveSession {
  id: string;
  started_at: string;
  ticket_id: string;
  employee_id: string;
}

export function usePlanningTimer(ticketId: string, employeeId: string | null) {
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Check for existing active session on mount
  useEffect(() => {
    if (!ticketId || !employeeId) return;
    const check = async () => {
      const { data } = await supabase
        .from("intervention_sessions")
        .select("id, started_at, ticket_id, employee_id")
        .eq("ticket_id", ticketId)
        .eq("employee_id", employeeId)
        .eq("status", "in_progress")
        .maybeSingle();
      if (data) {
        setActiveSession(data as ActiveSession);
      }
    };
    check();
  }, [ticketId, employeeId]);

  // Update elapsed time every second when session is active
  useEffect(() => {
    if (activeSession) {
      const startTime = new Date(activeSession.started_at).getTime();
      const update = () => setElapsed(Math.floor((Date.now() - startTime) / 1000));
      update();
      intervalRef.current = setInterval(update, 1000);
      return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
    } else {
      setElapsed(0);
    }
  }, [activeSession]);

  const start = useCallback(async () => {
    if (!employeeId) { toast.error("Tecnico non assegnato"); return; }
    const { data, error } = await supabase
      .from("intervention_sessions")
      .insert({
        ticket_id: ticketId,
        employee_id: employeeId,
        started_at: new Date().toISOString(),
        status: "in_progress",
      })
      .select("id, started_at, ticket_id, employee_id")
      .single();
    if (error) { toast.error("Errore avvio timer"); return; }
    setActiveSession(data as ActiveSession);
    // Update ticket status to in_lavorazione
    await supabase.from("tickets").update({ status: "in_lavorazione" }).eq("id", ticketId);
    toast.success("Timer avviato");
  }, [ticketId, employeeId]);

  const stop = useCallback(async () => {
    if (!activeSession) return;
    const { error } = await supabase
      .from("intervention_sessions")
      .update({ ended_at: new Date().toISOString(), status: "completed" })
      .eq("id", activeSession.id);
    if (error) { toast.error("Errore stop timer"); return; }
    setActiveSession(null);
    toast.success("Timer fermato");
  }, [activeSession]);

  const formatElapsed = useCallback((secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
  }, []);

  return {
    isRunning: !!activeSession,
    elapsed,
    elapsedFormatted: formatElapsed(elapsed),
    start,
    stop,
  };
}
