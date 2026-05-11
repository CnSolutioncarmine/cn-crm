import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { History, CheckCircle, Clock, AlertTriangle, Wrench, FileText } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface MachineHistoryEntry {
  id: string;
  subject: string;
  description: string | null;
  status: string;
  ticket_type: string;
  priority: string;
  created_at: string;
  resolved_at: string | null;
  assigned_employee: {
    first_name: string;
    last_name: string;
  } | null;
}

interface TecnicoMachineHistoryProps {
  machineId: string;
  currentTicketId?: string;
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  risolto: { label: "Risolto", color: "bg-green-500", icon: CheckCircle },
  chiuso: { label: "Chiuso", color: "bg-gray-500", icon: CheckCircle },
  aperto: { label: "Aperto", color: "bg-blue-500", icon: Clock },
  in_lavorazione: { label: "In Lavorazione", color: "bg-yellow-500", icon: Wrench },
  in_attesa_ricambi: { label: "Attesa Ricambi", color: "bg-orange-500", icon: AlertTriangle },
};

const ticketTypeConfig: Record<string, { label: string }> = {
  guasto: { label: "Guasto" },
  manutenzione: { label: "Manutenzione" },
  installazione: { label: "Installazione" },
  consulenza: { label: "Consulenza" },
  ritiro_toner: { label: "Ritiro Toner" },
  consegna_toner: { label: "Consegna Toner" },
};

export function TecnicoMachineHistory({ machineId, currentTicketId }: TecnicoMachineHistoryProps) {
  const { data: history, isLoading } = useQuery({
    queryKey: ["machine_history", machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id,
          subject,
          description,
          status,
          ticket_type,
          priority,
          created_at,
          resolved_at,
          assigned_employee:employees!tickets_assigned_to_fkey(first_name, last_name)
        `)
        .eq("machine_id", machineId)
        .neq("id", currentTicketId || "")
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return data as unknown as MachineHistoryEntry[];
    },
    enabled: !!machineId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4" />
            Storico Interventi
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!history || history.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4" />
            Storico Interventi
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-muted-foreground">
            <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Nessun intervento precedente</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <History className="h-4 w-4" />
          Storico Interventi ({history.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[300px]">
          <div className="divide-y">
            {history.map((entry) => {
              const status = statusConfig[entry.status] || statusConfig.aperto;
              const ticketType = ticketTypeConfig[entry.ticket_type] || { label: entry.ticket_type };
              const StatusIcon = status.icon;

              return (
                <div key={entry.id} className="p-3 hover:bg-muted/50 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className={cn("p-1.5 rounded-full text-white", status.color)}>
                      <StatusIcon className="h-3 w-3" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-sm font-medium line-clamp-1">{entry.subject}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="text-xs py-0">
                          {ticketType.label}
                        </Badge>
                        <Badge variant="secondary" className="text-xs py-0">
                          {status.label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{format(new Date(entry.created_at), "dd MMM yyyy", { locale: it })}</span>
                        {entry.assigned_employee && (
                          <>
                            <span>•</span>
                            <span>
                              {entry.assigned_employee.first_name} {entry.assigned_employee.last_name}
                            </span>
                          </>
                        )}
                      </div>
                      {entry.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                          {entry.description}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
