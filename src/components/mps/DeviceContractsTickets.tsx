import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  FileText,
  AlertTriangle,
  Clock,
  CheckCircle,
  ExternalLink,
  Wrench,
  Calendar,
  Euro,
  Plus,
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { supabase } from "@/integrations/supabase/client";
import { format, formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";

interface DeviceContractsTicketsProps {
  device: FleetDevice;
}

export function DeviceContractsTickets({ device }: DeviceContractsTicketsProps) {
  const navigate = useNavigate();

  // Fetch contracts linked to the machine
  const { data: contracts, isLoading: isLoadingContracts } = useQuery({
    queryKey: ["device-contracts", device.machine_id],
    queryFn: async () => {
      if (!device.machine_id) return [];
      
      const { data, error } = await supabase
        .from("contract_machines")
        .select(`
          *,
          contracts:contract_id (
            id,
            contract_number,
            contract_type,
            status,
            start_date,
            end_date,
            monthly_fee,
            clients:client_id (
              company_name
            )
          )
        `)
        .eq("machine_id", device.machine_id)
        .is("end_date", null);

      if (error) throw error;
      return data || [];
    },
    enabled: !!device.machine_id,
  });

  // Fetch tickets linked to the machine
  const { data: tickets, isLoading: isLoadingTickets } = useQuery({
    queryKey: ["device-tickets", device.machine_id],
    queryFn: async () => {
      if (!device.machine_id) return [];
      
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id,
          ticket_number,
          title,
          status,
          priority,
          created_at,
          resolved_at,
          employees:assigned_to (
            full_name
          )
        `)
        .eq("machine_id", device.machine_id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data || [];
    },
    enabled: !!device.machine_id,
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "open":
      case "aperto":
        return <Badge variant="destructive">Aperto</Badge>;
      case "in_progress":
      case "in_lavorazione":
        return <Badge className="bg-amber-500">In Lavorazione</Badge>;
      case "resolved":
      case "risolto":
        return <Badge className="bg-green-500">Risolto</Badge>;
      case "closed":
      case "chiuso":
        return <Badge variant="secondary">Chiuso</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "critical":
      case "critica":
        return <Badge variant="destructive">Critica</Badge>;
      case "high":
      case "alta":
        return <Badge className="bg-orange-500">Alta</Badge>;
      case "medium":
      case "media":
        return <Badge className="bg-amber-500">Media</Badge>;
      case "low":
      case "bassa":
        return <Badge variant="secondary">Bassa</Badge>;
      default:
        return <Badge variant="outline">{priority}</Badge>;
    }
  };

  const getContractStatusBadge = (status: string) => {
    switch (status) {
      case "active":
      case "attivo":
        return <Badge className="bg-green-500">Attivo</Badge>;
      case "expired":
      case "scaduto":
        return <Badge variant="destructive">Scaduto</Badge>;
      case "draft":
      case "bozza":
        return <Badge variant="secondary">Bozza</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (!device.machine_id) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertTriangle className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>Dispositivo non collegato a MIF</p>
          <p className="text-sm">Collega il dispositivo per visualizzare contratti e ticket</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Contracts Section */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Contratti Attivi
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate("/contratti")}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingContracts ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : contracts && contracts.length > 0 ? (
            <ScrollArea className="h-[150px]">
              <div className="space-y-2">
                {contracts.map((cm: any) => (
                  <div
                    key={cm.id}
                    className="p-3 rounded-lg border hover:border-primary/50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/contratti/${cm.contracts?.id}`)}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-sm">{cm.contracts?.contract_number}</p>
                        <p className="text-xs text-muted-foreground">
                          {cm.contracts?.contract_type}
                        </p>
                      </div>
                      {cm.contracts?.status && getContractStatusBadge(cm.contracts.status)}
                    </div>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      {cm.contracts?.start_date && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(cm.contracts.start_date), "dd/MM/yyyy")}
                        </span>
                      )}
                      {cm.contracts?.monthly_fee && (
                        <span className="flex items-center gap-1">
                          <Euro className="h-3 w-3" />
                          {cm.contracts.monthly_fee.toFixed(2)}/mese
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-4 text-muted-foreground text-sm">
              Nessun contratto attivo per questo dispositivo
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tickets Section */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Wrench className="h-4 w-4" />
              Ticket Recenti
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate("/ticket")}>
              Vedi tutti
              <ExternalLink className="h-3 w-3 ml-1" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingTickets ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : tickets && tickets.length > 0 ? (
            <ScrollArea className="h-[200px]">
              <div className="space-y-2">
                {tickets.map((ticket: any) => (
                  <div
                    key={ticket.id}
                    className="p-3 rounded-lg border hover:border-primary/50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/ticket/${ticket.id}`)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-mono text-xs text-muted-foreground">
                            #{ticket.ticket_number}
                          </p>
                          {getPriorityBadge(ticket.priority)}
                        </div>
                        <p className="font-medium text-sm truncate mt-1">
                          {ticket.title}
                        </p>
                      </div>
                      {getStatusBadge(ticket.status)}
                    </div>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDistanceToNow(new Date(ticket.created_at), {
                          addSuffix: true,
                          locale: it,
                        })}
                      </span>
                      {ticket.employees?.full_name && (
                        <span>Assegnato a: {ticket.employees.full_name}</span>
                      )}
                      {ticket.resolved_at && (
                        <span className="flex items-center gap-1 text-green-600">
                          <CheckCircle className="h-3 w-3" />
                          Risolto
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-4 text-muted-foreground text-sm">
              Nessun ticket per questo dispositivo
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
