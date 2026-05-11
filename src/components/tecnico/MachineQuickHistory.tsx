import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { History, Wrench, Package } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface MachineQuickHistoryProps {
  machineId: string;
  currentTicketId?: string;
}

/**
 * Box compatto in cima al ticket: ultimi 3 interventi sulla stessa macchina
 * + ultimi ricambi installati. Riduce le richieste telefoniche al
 * back-office ("cosa è stato fatto l'ultima volta?").
 */
export function MachineQuickHistory({ machineId, currentTicketId }: MachineQuickHistoryProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["machine_quick_history", machineId, currentTicketId],
    queryFn: async () => {
      const [ticketsRes, materialsRes] = await Promise.all([
        supabase
          .from("tickets")
          .select("id, ticket_number, subject, closed_at, intervention_type")
          .eq("machine_id", machineId)
          .neq("id", currentTicketId ?? "00000000-0000-0000-0000-000000000000")
          .in("status", ["chiuso", "risolto"])
          .order("closed_at", { ascending: false, nullsFirst: false })
          .limit(3),
        supabase
          .from("ticket_materials")
          .select("id, material_name, quantity, created_at, ticket:tickets!inner(machine_id)")
          .eq("ticket.machine_id", machineId)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      return {
        tickets: ticketsRes.data ?? [],
        materials: materialsRes.data ?? [],
      };
    },
    enabled: !!machineId,
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-3 space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </CardContent>
      </Card>
    );
  }

  const tickets = data?.tickets ?? [];
  const materials = data?.materials ?? [];

  if (tickets.length === 0 && materials.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-3 flex items-center gap-2 text-xs text-muted-foreground">
          <History className="h-3.5 w-3.5" />
          Nessun intervento precedente su questa macchina
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-3 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          <History className="h-3.5 w-3.5" />
          Memoria macchina
        </div>

        {tickets.length > 0 && (
          <div className="space-y-1.5">
            {tickets.map((t: any) => (
              <div key={t.id} className="flex items-start gap-2 text-xs">
                <Wrench className="h-3 w-3 mt-0.5 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-medium">#{t.ticket_number}</span>
                    {t.intervention_type && (
                      <Badge variant="outline" className="h-4 text-[10px] px-1">
                        {t.intervention_type}
                      </Badge>
                    )}
                    {t.closed_at && (
                      <span className="text-muted-foreground">
                        {formatDistanceToNow(new Date(t.closed_at), { addSuffix: true, locale: it })}
                      </span>
                    )}
                  </div>
                  {t.subject && (
                    <p className="text-muted-foreground line-clamp-1">
                      {t.subject}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {materials.length > 0 && (
          <div className="pt-2 border-t border-border/50 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Package className="h-3 w-3" />
              Ricambi recenti
            </div>
            <div className="flex flex-wrap gap-1">
              {materials.map((m: any) => (
                <Badge key={m.id} variant="secondary" className="h-5 text-[10px] font-normal">
                  {m.quantity}× {m.material_name}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}