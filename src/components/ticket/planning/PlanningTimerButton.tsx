import { useState } from "react";
import { Play, Square, X } from "lucide-react";
import { usePlanningTimer } from "@/hooks/usePlanningTimer";
import { cn } from "@/lib/utils";
import { CancelInterventionDialog } from "@/components/tecnico/CancelInterventionDialog";
import { supabase } from "@/integrations/supabase/client";

interface PlanningTimerButtonProps {
  ticketId: string;
  employeeId: string | null;
  compact?: boolean;
}

export function PlanningTimerButton({ ticketId, employeeId, compact }: PlanningTimerButtonProps) {
  const { isRunning, elapsedFormatted, start, stop } = usePlanningTimer(ticketId, employeeId);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (isRunning) stop();
    else start();
  };

  const handleCancelClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!ticketId || !employeeId) return;
    // Recupera l'id della sessione in corso per questa coppia ticket/employee
    const { data } = await supabase
      .from("intervention_sessions")
      .select("id")
      .eq("ticket_id", ticketId)
      .eq("employee_id", employeeId)
      .eq("status", "in_progress")
      .maybeSingle();
    if (data?.id) {
      setActiveSessionId(data.id);
      setCancelOpen(true);
    }
  };

  return (
    <>
      <div className="inline-flex items-center gap-0.5">
        <button
          onClick={handleClick}
          className={cn(
            "flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-mono transition-colors",
            isRunning
              ? "bg-red-500/30 text-red-200 hover:bg-red-500/50"
              : "bg-emerald-500/30 text-emerald-200 hover:bg-emerald-500/50"
          )}
          title={isRunning ? "Ferma timer (completa)" : "Avvia timer"}
        >
          {isRunning ? (
            <>
              <Square className="h-2.5 w-2.5" />
              {!compact && <span>{elapsedFormatted}</span>}
            </>
          ) : (
            <Play className="h-2.5 w-2.5" />
          )}
        </button>
        {isRunning && (
          <button
            onClick={handleCancelClick}
            className="flex items-center justify-center rounded px-1 py-0.5 bg-amber-500/30 text-amber-200 hover:bg-amber-500/50 transition-colors"
            title="Annulla intervento (richiede motivo)"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        )}
      </div>
      {activeSessionId && (
        <CancelInterventionDialog
          open={cancelOpen}
          onOpenChange={(o) => {
            setCancelOpen(o);
            if (!o) setActiveSessionId(null);
          }}
          sessionId={activeSessionId}
          isStartCancellation
        />
      )}
    </>
  );
}
