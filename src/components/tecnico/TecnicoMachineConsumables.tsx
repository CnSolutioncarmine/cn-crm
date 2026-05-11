import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, Wrench, Calendar, CheckCircle, FileText, Clock } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface ConsumableEntry {
  id: string;
  material_name: string;
  material_code: string | null;
  quantity: number | null;
  unit_cost: number | null;
  total_cost: number | null;
  from_stock: boolean | null;
  notes: string | null;
  created_at: string | null;
  ticket: {
    id: string;
    subject: string;
    ticket_type: string;
    resolved_at: string | null;
    created_at: string;
  } | null;
}

interface TecnicoMachineConsumablesProps {
  machineId: string;
  currentTicketId?: string;
}

const ticketTypeConfig: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  guasto: { label: "Guasto", icon: Wrench, color: "bg-red-100 text-red-700 border-red-200" },
  manutenzione: { label: "Manutenzione", icon: Calendar, color: "bg-blue-100 text-blue-700 border-blue-200" },
  installazione: { label: "Installazione", icon: CheckCircle, color: "bg-green-100 text-green-700 border-green-200" },
  pm_kit: { label: "PM Kit", icon: Package, color: "bg-purple-100 text-purple-700 border-purple-200" },
};

export function TecnicoMachineConsumables({ machineId, currentTicketId }: TecnicoMachineConsumablesProps) {
  const { data: consumables, isLoading } = useQuery({
    queryKey: ["machine_consumables_history", machineId],
    queryFn: async () => {
      // Prima otteniamo tutti i ticket per questa macchina
      const { data: tickets, error: ticketsError } = await supabase
        .from("tickets")
        .select("id, subject, ticket_type, resolved_at, created_at")
        .eq("machine_id", machineId)
        .order("created_at", { ascending: false });

      if (ticketsError) throw ticketsError;
      if (!tickets || tickets.length === 0) return [];

      // Poi otteniamo i materiali associati a questi ticket
      const ticketIds = tickets.map(t => t.id);
      const { data: materials, error: materialsError } = await supabase
        .from("ticket_materials")
        .select("*")
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: false });

      if (materialsError) throw materialsError;
      if (!materials) return [];

      // Mappiamo i materiali con i dati del ticket
      const ticketMap = new Map(tickets.map(t => [t.id, t]));
      
      return materials.map(m => ({
        ...m,
        ticket: ticketMap.get(m.ticket_id) || null
      })) as ConsumableEntry[];
    },
    enabled: !!machineId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4" />
            Storico Ricambi Sostituiti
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

  if (!consumables || consumables.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4" />
            Storico Ricambi Sostituiti
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-muted-foreground">
            <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Nessun ricambio registrato</p>
            <p className="text-xs mt-1">I materiali usati negli interventi appariranno qui</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Raggruppa per ticket
  const groupedByTicket = consumables.reduce((acc, item) => {
    const ticketId = item.ticket?.id || 'unknown';
    if (!acc[ticketId]) {
      acc[ticketId] = {
        ticket: item.ticket,
        materials: []
      };
    }
    acc[ticketId].materials.push(item);
    return acc;
  }, {} as Record<string, { ticket: ConsumableEntry['ticket']; materials: ConsumableEntry[] }>);

  const ticketGroups = Object.values(groupedByTicket);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4" />
            Storico Ricambi Sostituiti
          </CardTitle>
          <Badge variant="secondary" className="text-xs">
            {consumables.length} ricambi
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[400px]">
          <div className="divide-y">
            {ticketGroups.map((group, groupIndex) => {
              const ticketType = ticketTypeConfig[group.ticket?.ticket_type || ''] || ticketTypeConfig.guasto;
              const TypeIcon = ticketType.icon;
              const isCurrentTicket = group.ticket?.id === currentTicketId;

              return (
                <div 
                  key={group.ticket?.id || groupIndex} 
                  className={cn(
                    "p-3",
                    isCurrentTicket && "bg-primary/5 border-l-2 border-l-primary"
                  )}
                >
                  {/* Header del ticket */}
                  <div className="flex items-center gap-2 mb-2">
                    <div className={cn("p-1 rounded", ticketType.color)}>
                      <TypeIcon className="h-3 w-3" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium line-clamp-1">
                        {group.ticket?.subject || 'Intervento'}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {group.ticket?.resolved_at 
                          ? format(new Date(group.ticket.resolved_at), "dd MMM yyyy", { locale: it })
                          : format(new Date(group.ticket?.created_at || ''), "dd MMM yyyy", { locale: it })
                        }
                        {isCurrentTicket && (
                          <Badge variant="outline" className="text-xs py-0 ml-1">
                            Attuale
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Lista materiali */}
                  <div className="ml-6 space-y-1.5">
                    {group.materials.map((material) => (
                      <div 
                        key={material.id} 
                        className="flex items-center justify-between p-2 bg-muted/50 rounded-lg"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium line-clamp-1">
                            {material.material_name}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            {material.material_code && (
                              <code className="bg-background px-1 rounded">
                                {material.material_code}
                              </code>
                            )}
                            {material.from_stock && (
                              <Badge variant="outline" className="text-xs py-0">
                                Da magazzino
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">
                            x{material.quantity || 1}
                          </p>
                          {material.total_cost != null && material.total_cost > 0 && (
                            <p className="text-xs text-muted-foreground">
                              €{material.total_cost.toFixed(2)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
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
