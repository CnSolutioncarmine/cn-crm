import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, TrendingUp, Box, Ticket, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useAnomalyReasons } from "@/hooks/useAnomalyReasons";
import { useNavigate } from "react-router-dom";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

type Period = "7" | "30" | "90";

export function DeliveryAnomaliesPanel() {
  const [period, setPeriod] = useState<Period>("90");
  const [reasonFilter, setReasonFilter] = useState<string>("all");
  const { reasons } = useAnomalyReasons();
  const navigate = useNavigate();
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const sinceDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - parseInt(period));
    return d.toISOString();
  }, [period]);

  const { data: anomalies = [], isLoading } = useQuery({
    queryKey: ["delivery-anomalies", period],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_supply_deliveries")
        .select("id, created_at, client_name, device_brand, device_model, serial_number, mps_device_id, supply_type, supply_name, anomaly_reason, anomaly_reason_code, toner_installed, created_by, status, ticket_id, quantity, ddt_number, ddt_date, notes, tickets:ticket_id(id, ticket_number)")
        .eq("is_anomaly", true)
        .gte("created_at", sinceDate)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: totalDeliveries = 0 } = useQuery({
    queryKey: ["delivery-total-count", period],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("agent_supply_deliveries")
        .select("id", { count: "exact", head: true })
        .gte("created_at", sinceDate);
      if (error) throw error;
      return count || 0;
    },
  });

  const createTicketMutation = useMutation({
    mutationFn: async (delivery: any) => {
      if (!currentCompany?.id) throw new Error("Company non selezionata");

      // Risolvi machine + client da mps_device_id o seriale
      let resolvedClientId: string | null = null;
      let resolvedMachineId: string | null = null;

      if (delivery.mps_device_id) {
        const { data: dev } = await supabase
          .from("mps_devices" as any)
          .select("client_id, machine_id, serial_number")
          .eq("id", delivery.mps_device_id)
          .maybeSingle();
        if (dev) {
          resolvedClientId = (dev as any).client_id || null;
          resolvedMachineId = (dev as any).machine_id || null;
        }
      }
      if (!resolvedMachineId && delivery.serial_number) {
        const { data: m } = await supabase
          .from("machines")
          .select("id, client_id")
          .eq("serial_number", delivery.serial_number)
          .maybeSingle();
        if (m) {
          resolvedMachineId = m.id;
          resolvedClientId = resolvedClientId || m.client_id;
        }
      }
      if (!resolvedClientId) {
        throw new Error("Cliente non risolvibile dal dispositivo");
      }

      const subject = `Consegna ${delivery.supply_name || delivery.supply_type} — ${delivery.device_brand || ""} ${delivery.device_model || ""} (S/N ${delivery.serial_number || "n/d"})`.trim();
      const description = [
        `Tipo materiale: ${delivery.supply_type}`,
        delivery.supply_name ? `Codice/Nome: ${delivery.supply_name}` : null,
        `Quantità: ${delivery.quantity}`,
        delivery.ddt_number ? `DDT: ${delivery.ddt_number}${delivery.ddt_date ? " del " + delivery.ddt_date : ""}` : null,
        delivery.anomaly_reason ? `Motivazione anomalia: ${delivery.anomaly_reason}` : null,
        delivery.notes ? `Note: ${delivery.notes}` : null,
      ].filter(Boolean).join("\n");

      const lastAssigned = typeof window !== "undefined" ? localStorage.getItem("delivery_last_assigned_to") : null;

      const { data: rpcRes, error: rpcErr } = await supabase.rpc("create_log_with_activity", {
        p_company_id: currentCompany.id,
        p_client_id: resolvedClientId,
        p_machine_id: resolvedMachineId,
        p_ticket_type: "installazione",
        p_priority: "normale",
        p_subject: subject,
        p_description: description,
        p_assigned_to: lastAssigned || null,
        p_intervention_type: "on_site",
        p_notes: `[Auto] Generato a posteriori da consegna anomala #${delivery.id}`,
        p_status: "aperto",
      } as any);
      if (rpcErr) throw rpcErr;
      const result = rpcRes as any;
      if (!result?.log_id) throw new Error("RPC non ha restituito log_id");

      await supabase.from("agent_supply_deliveries")
        .update({ ticket_id: result.log_id } as any)
        .eq("id", delivery.id);

      return { ticketNumber: result.log_number };
    },
    onSuccess: ({ ticketNumber }) => {
      toast.success(`Ticket ${ticketNumber} creato`);
      queryClient.invalidateQueries({ queryKey: ["delivery-anomalies"] });
      queryClient.invalidateQueries({ queryKey: ["agent-deliveries"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
    onError: (e: any) => toast.error(e?.message || "Errore creazione ticket"),
  });

  const filtered = useMemo(() => {
    if (reasonFilter === "all") return anomalies;
    return anomalies.filter((a: any) => a.anomaly_reason_code === reasonFilter);
  }, [anomalies, reasonFilter]);

  const topReasons = useMemo(() => {
    const counts = new Map<string, number>();
    anomalies.forEach((a: any) => {
      const k = a.anomaly_reason_code || "unknown";
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([code, count]) => ({
        code,
        count,
        label: reasons.find(r => r.code === code)?.label || code,
      }));
  }, [anomalies, reasons]);

  const anomalyPct = totalDeliveries > 0 ? Math.round((anomalies.length / totalDeliveries) * 100) : 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Anomalie Consegne
          </CardTitle>
          <div className="flex items-center gap-2">
            <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
              <SelectTrigger className="w-[130px] h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Ultimi 7gg</SelectItem>
                <SelectItem value="30">Ultimi 30gg</SelectItem>
                <SelectItem value="90">Ultimi 90gg</SelectItem>
              </SelectContent>
            </Select>
            <Select value={reasonFilter} onValueChange={setReasonFilter}>
              <SelectTrigger className="w-[200px] h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte le motivazioni</SelectItem>
                {reasons.map(r => (
                  <SelectItem key={r.code} value={r.code}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* KPI */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <Card className="bg-warning/5 border-warning/20">
            <CardContent className="pt-4 pb-3">
              <div className="text-2xl font-bold text-warning">{anomalies.length}</div>
              <div className="text-xs text-muted-foreground">Anomalie totali</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-2xl font-bold">{totalDeliveries}</div>
              <div className="text-xs text-muted-foreground">Consegne nel periodo</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-2xl font-bold flex items-center gap-1">
                <TrendingUp className="h-5 w-5 text-muted-foreground" />
                {anomalyPct}%
              </div>
              <div className="text-xs text-muted-foreground">% anomalie/totale</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-xs text-muted-foreground mb-1">Top motivazioni</div>
              {topReasons.length === 0 ? (
                <div className="text-xs">—</div>
              ) : (
                <div className="space-y-1">
                  {topReasons.map(r => (
                    <div key={r.code} className="flex items-center justify-between text-xs">
                      <span className="truncate">{r.label}</span>
                      <Badge variant="secondary" className="ml-2 h-4 px-1 text-[10px]">{r.count}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Tabella */}
        {isLoading ? (
          <p className="text-muted-foreground text-sm">Caricamento...</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Box className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p>Nessuna anomalia nel periodo selezionato.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Dispositivo</TableHead>
                <TableHead>Materiale</TableHead>
                <TableHead>Motivazione</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Installato</TableHead>
                <TableHead>Ticket</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d: any) => {
                const reasonLabel = reasons.find(r => r.code === d.anomaly_reason_code)?.label || d.anomaly_reason_code;
                const isCreating = createTicketMutation.isPending && createTicketMutation.variables?.id === d.id;
                return (
                  <TableRow key={d.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {format(new Date(d.created_at), "dd/MM/yyyy", { locale: it })}
                    </TableCell>
                    <TableCell className="text-sm">{d.client_name || "—"}</TableCell>
                    <TableCell className="text-sm">{d.device_model || d.serial_number || "—"}</TableCell>
                    <TableCell className="text-sm">{d.supply_name || d.supply_type}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <Badge variant="outline" className="w-fit text-xs">{reasonLabel}</Badge>
                        {d.anomaly_reason && d.anomaly_reason !== reasonLabel && (
                          <span className="text-[11px] text-muted-foreground italic">"{d.anomaly_reason}"</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={d.status === "delivered" ? "default" : "secondary"} className="text-xs">
                        {d.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {d.toner_installed ? (
                        <Badge className="bg-success text-success-foreground text-xs">✓</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {d.ticket_id && d.tickets?.ticket_number ? (
                        <Badge
                          variant="outline"
                          className="cursor-pointer hover:bg-accent text-xs gap-1"
                          onClick={() => navigate(`/ticket/${d.ticket_id}`)}
                        >
                          🎫 {d.tickets.ticket_number}
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1"
                          disabled={isCreating}
                          onClick={() => createTicketMutation.mutate(d)}
                        >
                          {isCreating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Ticket className="h-3 w-3" />}
                          Crea ticket
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
