import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Wrench, Plus, ExternalLink, Clock, CheckCircle, AlertTriangle, Timer } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface ContractTicketsTabProps {
  contractId: string;
}

const priorityConfig: Record<string, { label: string; className: string }> = {
  bassa: { label: "Bassa", className: "bg-gray-500/10 text-gray-500" },
  media: { label: "Media", className: "bg-blue-500/10 text-blue-500" },
  alta: { label: "Alta", className: "bg-amber-500/10 text-amber-500" },
  critica: { label: "Critica", className: "bg-red-500/10 text-red-500" },
};

const statusConfig: Record<string, { label: string; icon: typeof Clock; className: string }> = {
  aperto: { label: "Aperto", icon: Clock, className: "bg-blue-500/10 text-blue-500" },
  in_lavorazione: { label: "In Lavorazione", icon: Timer, className: "bg-amber-500/10 text-amber-500" },
  in_attesa: { label: "In Attesa", icon: AlertTriangle, className: "bg-orange-500/10 text-orange-500" },
  chiuso: { label: "Chiuso", icon: CheckCircle, className: "bg-emerald-500/10 text-emerald-500" },
};

export function ContractTicketsTab({ contractId }: ContractTicketsTabProps) {
  const navigate = useNavigate();

  // Fetch tickets by contract - we need to add a contract_id reference or use machine_id
  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ["tickets", "contract", contractId],
    queryFn: async () => {
      // First get the contract to find the machine_id
      const { data: contract } = await supabase
        .from("contracts")
        .select("machine_id, client_id")
        .eq("id", contractId)
        .single();

      if (!contract?.machine_id) return [];

      // Then get tickets for that machine
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id, subject, ticket_type, priority, status, created_at, closed_at,
          assigned_employee:employees!tickets_assigned_to_fkey(first_name, last_name)
        `)
        .eq("machine_id", contract.machine_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // Calculate stats
  const openTickets = tickets.filter((t: any) => t.status !== "chiuso").length;
  const closedTickets = tickets.filter((t: any) => t.status === "chiuso").length;
  const avgResolutionDays = closedTickets > 0 
    ? tickets
        .filter((t: any) => t.status === "chiuso" && t.closed_at)
        .reduce((sum: number, t: any) => {
          const days = Math.ceil((new Date(t.closed_at!).getTime() - new Date(t.created_at).getTime()) / (1000 * 60 * 60 * 24));
          return sum + days;
        }, 0) / closedTickets
    : 0;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Totale Interventi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tickets.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Aperti</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{openTickets}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Chiusi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-500">{closedTickets}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Tempo Medio Risoluzione</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgResolutionDays.toFixed(1)} gg</div>
          </CardContent>
        </Card>
      </div>

      {/* Tickets Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Storico Interventi</CardTitle>
          <Button onClick={() => navigate("/ticket")} size="sm" variant="outline">
            <ExternalLink className="h-4 w-4 mr-2" />
            Gestione Ticket
          </Button>
        </CardHeader>
        <CardContent>
          {tickets.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Wrench className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessun intervento registrato</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Priorità</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead>Tecnico</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
              {tickets.slice(0, 20).map((ticket: any) => {
                  const priority = priorityConfig[ticket.priority] || priorityConfig.media;
                  const status = statusConfig[ticket.status] || statusConfig.aperto;
                  const StatusIcon = status.icon;

                  return (
                    <TableRow key={ticket.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium truncate max-w-[200px]">{ticket.subject}</p>
                          <p className="text-xs text-muted-foreground font-mono">#{ticket.id.slice(0, 8)}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{ticket.ticket_type}</Badge>
                      </TableCell>
                      <TableCell>
                        {format(new Date(ticket.created_at), "dd/MM/yyyy", { locale: it })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={priority.className}>
                          {priority.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={status.className}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {ticket.assigned_employee 
                          ? `${ticket.assigned_employee.first_name} ${ticket.assigned_employee.last_name}`
                          : "-"
                        }
                      </TableCell>
                      <TableCell className="text-right">
                        {ticket.hours_worked ? `${ticket.hours_worked}h` : "-"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
