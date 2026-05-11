import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { TicketStatus } from "@/hooks/useTickets";

const STATUSES: { value: TicketStatus; label: string }[] = [
  { value: "aperto", label: "Aperto" },
  { value: "assegnato", label: "Assegnato" },
  { value: "in_lavorazione", label: "In Lavorazione" },
  { value: "in_attesa_ricambi", label: "Attesa Ricambi" },
  { value: "risolto", label: "Risolto" },
  { value: "chiuso", label: "Chiuso" },
];

interface TicketStatusManagerProps {
  ticketId: string;
  currentStatus: TicketStatus;
  disabled?: boolean;
  onChanged?: (newStatus: TicketStatus) => void;
}

export function TicketStatusManager({ ticketId, currentStatus, disabled, onChanged }: TicketStatusManagerProps) {
  const qc = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (newStatus: TicketStatus) => {
      const patch: Record<string, any> = { status: newStatus };
      if (newStatus === "chiuso") patch.closed_at = new Date().toISOString();
      const { error } = await supabase.from("tickets").update(patch).eq("id", ticketId);
      if (error) throw error;
      return newStatus;
    },
    onSuccess: (newStatus) => {
      toast.success(`Stato aggiornato a "${STATUSES.find(s => s.value === newStatus)?.label}"`);
      qc.invalidateQueries({ queryKey: ["tickets"] });
      qc.invalidateQueries({ queryKey: ["logs"] });
      qc.invalidateQueries({ queryKey: ["ticket-activity-log", ticketId] });
      onChanged?.(newStatus);
    },
    onError: (e: any) => toast.error(e?.message || "Errore aggiornamento stato"),
  });

  return (
    <div className="flex items-center gap-2">
      <Select
        value={currentStatus}
        onValueChange={(v) => mutation.mutate(v as TicketStatus)}
        disabled={disabled || mutation.isPending}
      >
        <SelectTrigger className="h-8 w-[170px] text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {STATUSES.map((s) => (
            <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {mutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
    </div>
  );
}