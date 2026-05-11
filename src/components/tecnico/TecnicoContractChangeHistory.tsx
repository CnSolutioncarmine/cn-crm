import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { History, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  ticketId: string;
}

/**
 * Riepilogo dei cambi contratto per il tecnico, letti da ticket_edit_history
 * (field_name = 'contract_id'). Mostra data, contratto precedente → nuovo
 * e motivazione obbligatoria inserita dal tecnico.
 */
export function TecnicoContractChangeHistory({ ticketId }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ["ticket_contract_changes", ticketId],
    enabled: !!ticketId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ticket_edit_history")
        .select("id, old_value, new_value, change_reason, edited_by_email, created_at")
        .eq("ticket_id", ticketId)
        .eq("field_name", "contract_id")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  if (isLoading || !data || data.length === 0) return null;

  return (
    <div className="mt-3 pt-2 border-t border-border/50">
      <div className="flex items-center gap-1.5 mb-1.5">
        <History className="h-3.5 w-3.5 text-amber-600" />
        <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
          Cambi contratto ({data.length})
        </span>
      </div>
      <ul className="space-y-1.5">
        {data.map((row) => (
          <li
            key={row.id}
            className="rounded-md border border-amber-200/60 dark:border-amber-900/40 bg-amber-50/60 dark:bg-amber-950/20 px-2 py-1.5"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium">
              <span className="px-1.5 py-0.5 rounded bg-muted text-foreground/80 tabular-nums">
                {row.old_value || "—"}
              </span>
              <ArrowRight className="h-3 w-3 text-muted-foreground" />
              <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary tabular-nums">
                {row.new_value || "—"}
              </span>
              <span className="ml-auto text-[10px] text-muted-foreground tabular-nums">
                {format(new Date(row.created_at), "dd/MM/yy HH:mm", { locale: it })}
              </span>
            </div>
            {row.change_reason && (
              <p className="text-[11px] text-foreground/80 mt-1 leading-snug">
                <span className="text-muted-foreground">Motivo: </span>
                {row.change_reason}
              </p>
            )}
            {row.edited_by_email && (
              <p className="text-[10px] text-muted-foreground mt-0.5">
                da {row.edited_by_email}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}