import { useState } from "react";
import { X, MapPin, Phone, User, Wrench, Clock, FileText, AlertTriangle, CheckCircle, MessageSquare, FileBox, History, Droplets, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PlanningNotesInline } from "./PlanningNotesInline";
import { PlanningChecklistTab } from "./PlanningChecklistTab";
import type { PlanningTicket } from "./PlanningGrid";
import { format } from "date-fns";
import { toast } from "sonner";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";
import { cn } from "@/lib/utils";
import { useTicketContactDirectory } from "@/hooks/useTicketContactDirectory";
import { TicketContactsList } from "@/components/shared/TicketContactsList";

interface PlanningTicketPopupProps {
  ticket: PlanningTicket;
  onClose: () => void;
  onViewDetail: (ticket: PlanningTicket) => void;
  companyId: string;
  technicians?: { id: string; name: string }[];
}

const statusLabels: Record<string, string> = {
  aperto: "Aperto",
  assegnato: "Pianificato",
  in_lavorazione: "In Corso",
  in_attesa_ricambi: "Attesa Ricambi",
  chiuso: "Chiuso",
  risolto: "Risolto",
};

const statusOptions = [
  { value: "aperto", label: "Aperto" },
  { value: "assegnato", label: "Pianificato" },
  { value: "in_lavorazione", label: "In Corso" },
  { value: "in_attesa_ricambi", label: "Attesa Ricambi" },
  { value: "chiuso", label: "Chiuso" },
  { value: "risolto", label: "Risolto" },
];

const priorityConfig: Record<string, { label: string; class: string }> = {
  bassa: { label: "Bassa", class: "bg-green-100 text-green-700" },
  normale: { label: "Normale", class: "bg-blue-100 text-blue-700" },
  alta: { label: "Alta", class: "bg-orange-100 text-orange-700" },
  fermo_macchina: { label: "Fermo Macchina", class: "bg-red-100 text-red-700" },
};

function TonerBar({ label, level, color }: { label: string; level: number | null; color: string }) {
  if (level === null || level === undefined) return null;
  const isLow = level < 15;
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] w-8 text-muted-foreground font-medium">{label}</span>
      <div className="flex-1 h-2.5 bg-muted rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", isLow && "animate-pulse")}
          style={{ width: `${Math.max(level, 2)}%`, backgroundColor: color }}
        />
      </div>
      <span className={cn("text-[10px] font-bold w-8 text-right", isLow ? "text-destructive" : "text-muted-foreground")}>
        {level}%
      </span>
    </div>
  );
}

export function PlanningTicketPopup({ ticket, onClose, onViewDetail, companyId, technicians = [] }: PlanningTicketPopupProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const startTime = ticket.scheduled_time?.slice(0, 5) || "—";
  const endTime = ticket.scheduled_end_time?.slice(0, 5) || "";
  const priority = priorityConfig[ticket.priority] || { label: ticket.priority, class: "bg-gray-100 text-gray-700" };

  // Fetch extra details including machine_id
  const { data: extraData } = useQuery({
    queryKey: ["ticket-popup-extra", ticket.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets")
        .select(`
          id, machine_id, client_id, client_location_id,
          clients(company_name, phone, tech_contact_name, admin_contact_name, installation_address),
          contracts(contract_number, contract_type, status)
        `)
        .eq("id", ticket.id)
        .single();
      return data;
    },
    enabled: !!ticket.id,
  });

  // Fetch MPS toner data if machine is linked
  const machineId = (extraData as any)?.machine_id || null;
  const { data: mpsData } = useQuery({
    queryKey: ["mps-device-cache-by-machine", machineId],
    queryFn: async () => {
      if (!machineId) return null;
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("toner_black, toner_cyan, toner_magenta, toner_yellow, waste_toner, drum_black, device_status, device_status_description, last_update, product_model, is_offline, panel_message, last_error_message")
        .eq("machine_id", machineId)
        .maybeSingle();
      if (error) return null;
      return data;
    },
    enabled: !!machineId,
    staleTime: 2 * 60 * 1000,
  });

  // Fetch consumable stock for this machine
  const { data: consumableStock = [] } = useQuery({
    queryKey: ["machine-consumable-stock", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data } = await supabase
        .from("consumables")
        .select("id, name, sku, quantity")
        .eq("company_id", companyId)
        .gt("quantity", 0)
        .limit(10);
      return data || [];
    },
    enabled: !!machineId && !!companyId,
  });

  // Fetch activity history
  const { data: activityLog = [] } = useQuery({
    queryKey: ["ticket-activity-log", ticket.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("ticket_activity_log")
        .select("*")
        .eq("ticket_id", ticket.id)
        .order("created_at", { ascending: false })
        .limit(20);
      return data || [];
    },
    enabled: !!ticket.id,
  });

  const client = extraData?.clients as any;
  const contract = extraData?.contracts as any;
  const popupClientId = (extraData as any)?.client_id || null;
  const popupLocationId = (extraData as any)?.client_location_id || null;
  const { phoneEntries: popupPhoneEntries } = useTicketContactDirectory({
    clientId: popupClientId,
    locationId: popupLocationId,
    enabled: !!popupClientId,
    inlineFallback: [
      { number: client?.phone, label: "Cliente · Telefono" },
      { number: ticket.client_phone, label: "Cliente · Telefono" },
    ],
  });

  // Inline status change
  const updateMutation = useMutation({
    mutationFn: async (updates: Record<string, any>) => {
      const { error } = await supabase.from("tickets").update(updates).eq("id", ticket.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["planning-tickets"] });
      toast.success("Aggiornato");
    },
  });

  const slaResolution = ticket.sla_due_at ? {
    due: new Date(ticket.sla_due_at),
    breached: ticket.sla_breached,
  } : null;

  const slaResponse = ticket.sla_response_due_at ? {
    due: new Date(ticket.sla_response_due_at),
    breached: ticket.sla_response_breached,
  } : null;

  const hasMPS = mpsData && (mpsData.toner_black !== null || mpsData.toner_cyan !== null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className="bg-popover border rounded-xl shadow-2xl max-w-lg w-full mx-4 animate-in fade-in-0 zoom-in-95 max-h-[85vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b shrink-0">
          <div className="flex items-center gap-2">
            <Badge variant="outline">#{ticket.ticket_number}</Badge>
            <Badge className={priority.class}>{priority.label}</Badge>
            {mpsData?.is_offline && <Badge variant="destructive" className="text-[10px] px-1 py-0">Offline</Badge>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="dettaglio" className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="mx-4 mt-2 shrink-0">
            <TabsTrigger value="dettaglio">Dettaglio</TabsTrigger>
            {hasMPS && <TabsTrigger value="toner">Toner</TabsTrigger>}
            <TabsTrigger value="checklist">Checklist</TabsTrigger>
            <TabsTrigger value="sla">SLA</TabsTrigger>
            <TabsTrigger value="note">Note</TabsTrigger>
            <TabsTrigger value="storico">Storico</TabsTrigger>
          </TabsList>

          <div className="flex-1 overflow-auto">
            {/* DETTAGLIO TAB */}
            <TabsContent value="dettaglio" className="p-4 space-y-3 text-sm m-0">
              {/* Client */}
              <div className="flex items-start gap-2">
                <User className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                <div>
                  <div className="font-semibold">{ticket.client_name}</div>
                  {ticket.client_phone && <div className="text-muted-foreground">Tel: {ticket.client_phone}</div>}
                </div>
              </div>

              {(client?.tech_contact_name || client?.admin_contact_name) && (
                <div className="flex items-start gap-2">
                  <Phone className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                  <div className="text-sm">
                    {client?.tech_contact_name && <div>Rif. Tecnico: <strong>{client.tech_contact_name}</strong></div>}
                    {client?.admin_contact_name && <div>Rif. Amm.: <strong>{client.admin_contact_name}</strong></div>}
                  </div>
                </div>
              )}

              {popupPhoneEntries.length > 0 && (
                <TicketContactsList entries={popupPhoneEntries} />
              )}

              {ticket.installation_address && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                  <div>{ticket.installation_address}</div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                <div>
                  <span className="font-medium">{ticket.scheduled_date}</span>{" "}
                  <span>{startTime}{endTime ? ` - ${endTime}` : ""}</span>
                </div>
              </div>

              {ticket.machine_model && (
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span>{ticket.machine_model}{ticket.machine_serial ? ` (S/N: ${ticket.machine_serial})` : ""}</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Tipo: </span>
                {ticket.ticket_type || "—"}
              </div>

              {/* Quick toner summary if MPS connected */}
              {hasMPS && (
                <div className="border rounded-lg p-2.5 space-y-1.5 bg-muted/30">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Droplets className="h-3.5 w-3.5 text-muted-foreground" />
                    Stato Toner (MPS)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { l: "K", v: mpsData.toner_black, c: "#1e1e1e" },
                      { l: "C", v: mpsData.toner_cyan, c: "#06b6d4" },
                      { l: "M", v: mpsData.toner_magenta, c: "#ec4899" },
                      { l: "Y", v: mpsData.toner_yellow, c: "#eab308" },
                    ].map((t) => t.v !== null && (
                      <div key={t.l} className="text-center">
                        <div className="h-6 w-full bg-muted rounded overflow-hidden relative">
                          <div className="absolute bottom-0 left-0 right-0 rounded-b" style={{ height: `${Math.max(t.v!, 3)}%`, backgroundColor: t.c }} />
                        </div>
                        <span className={cn("text-[9px] font-bold", t.v! < 15 ? "text-destructive" : "text-muted-foreground")}>{t.v}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Inline status change */}
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-sm">Stato:</span>
                <Select
                  defaultValue={ticket.status}
                  onValueChange={(v) => updateMutation.mutate({ status: v })}
                >
                  <SelectTrigger className="h-7 text-xs w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Inline tech change */}
              {technicians.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground text-sm">Tecnico:</span>
                  <Select
                    defaultValue={ticket.assigned_to || ""}
                    onValueChange={(v) => updateMutation.mutate({ assigned_to: v })}
                  >
                    <SelectTrigger className="h-7 text-xs w-40">
                      <SelectValue placeholder="Non assegnato" />
                    </SelectTrigger>
                    <SelectContent>
                      {technicians.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {contract && (
                <div className="flex items-start gap-2 pt-1 border-t">
                  <FileBox className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                  <div className="text-sm">
                    <div>Contratto: <strong>{contract.contract_number}</strong></div>
                    <div className="text-muted-foreground">Tipo: {contract.contract_type} — Stato: {contract.status}</div>
                  </div>
                </div>
              )}

              {ticket.subject && (
                <div className="pt-2 border-t">
                  <div className="text-xs text-muted-foreground mb-1">Oggetto:</div>
                  <div>{ticket.subject}</div>
                </div>
              )}
            </TabsContent>

            {/* TONER TAB */}
            {hasMPS && (
              <TabsContent value="toner" className="p-4 space-y-4 text-sm m-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Droplets className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold">Livelli Consumabili</span>
                  </div>
                  {mpsData.last_update && (
                    <span className="text-[10px] text-muted-foreground">
                      Agg.: {format(new Date(mpsData.last_update), "dd/MM HH:mm")}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <TonerBar label="K" level={mpsData.toner_black} color="#1e1e1e" />
                  <TonerBar label="C" level={mpsData.toner_cyan} color="#06b6d4" />
                  <TonerBar label="M" level={mpsData.toner_magenta} color="#ec4899" />
                  <TonerBar label="Y" level={mpsData.toner_yellow} color="#eab308" />
                </div>

                {(mpsData.waste_toner !== null || mpsData.drum_black !== null) && (
                  <div className="border-t pt-3 space-y-2">
                    <div className="text-xs font-medium text-muted-foreground">Altri componenti</div>
                    <TonerBar label="Waste" level={mpsData.waste_toner} color="#78716c" />
                    <TonerBar label="Drum" level={mpsData.drum_black} color="#6b7280" />
                  </div>
                )}

                {/* Consumable stock */}
                {consumableStock.length > 0 && (
                  <div className="border-t pt-3">
                    <div className="text-xs font-medium text-muted-foreground mb-2">Scorte a magazzino</div>
                    <div className="space-y-1">
                      {consumableStock.slice(0, 6).map((c: any) => (
                        <div key={c.id} className="flex items-center justify-between text-xs">
                          <span className="truncate flex-1">{c.name}</span>
                          <Badge variant={c.quantity > 0 ? "secondary" : "destructive"} className="text-[10px] px-1.5 py-0 ml-2">
                            {c.quantity} pz
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(mpsData.device_status || mpsData.panel_message || mpsData.last_error_message) && (
                  <div className="border-t pt-3 space-y-2">
                    {mpsData.device_status && (
                      <div className="text-xs">
                        <span className="text-muted-foreground">Stato dispositivo: </span>
                        <Badge variant={mpsData.is_offline ? "destructive" : "secondary"} className="text-[10px]">
                          {translateMPSMessage(mpsData.device_status)}
                        </Badge>
                      </div>
                    )}
                    {mpsData.panel_message && (
                      <div className="p-2 rounded bg-muted text-xs font-mono">
                        {translateMPSMessage(mpsData.panel_message)}
                      </div>
                    )}
                    {mpsData.device_status_description && mpsData.device_status_description !== mpsData.device_status && (
                      <div className="p-2 rounded bg-muted text-xs">
                        <span className="text-muted-foreground">Stato: </span>{translateMPSMessage(mpsData.device_status_description)}
                      </div>
                    )}
                    {mpsData.last_error_message && (
                      <div className="p-2 rounded bg-destructive/10 text-xs text-destructive flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>{translateMPSMessage(mpsData.last_error_message)}</span>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>
            )}

            {/* CHECKLIST TAB */}
            <TabsContent value="checklist" className="m-0">
              <PlanningChecklistTab ticketId={ticket.id} companyId={companyId} />
            </TabsContent>

            {/* SLA TAB */}
            <TabsContent value="sla" className="p-4 space-y-3 text-sm m-0">
              {(slaResolution || slaResponse) ? (
                <div className="space-y-3">
                  {slaResponse && (
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-2">
                        {slaResponse.breached
                          ? <AlertTriangle className="h-4 w-4 text-destructive" />
                          : <CheckCircle className="h-4 w-4 text-emerald-500" />}
                        <span className="font-semibold">SLA Risposta</span>
                        {slaResponse.breached && <Badge variant="destructive" className="text-[10px] px-1 py-0">Violato</Badge>}
                      </div>
                      <div className="text-muted-foreground">
                        Scadenza: {format(slaResponse.due, "dd/MM/yyyy HH:mm")}
                      </div>
                    </div>
                  )}
                  {slaResolution && (
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-2">
                        {slaResolution.breached
                          ? <AlertTriangle className="h-4 w-4 text-destructive" />
                          : <CheckCircle className="h-4 w-4 text-emerald-500" />}
                        <span className="font-semibold">SLA Risoluzione</span>
                        {slaResolution.breached && <Badge variant="destructive" className="text-[10px] px-1 py-0">Violato</Badge>}
                      </div>
                      <div className="text-muted-foreground">
                        Scadenza: {format(slaResolution.due, "dd/MM/yyyy HH:mm")}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center text-muted-foreground py-8">Nessun SLA configurato</div>
              )}
            </TabsContent>

            {/* NOTES TAB (inline) */}
            <TabsContent value="note" className="p-4 m-0">
              <PlanningNotesInline ticketId={ticket.id} companyId={companyId} />
            </TabsContent>

            {/* HISTORY TAB */}
            <TabsContent value="storico" className="p-4 m-0">
              <div className="space-y-2">
                {activityLog.length === 0 && (
                  <div className="text-center text-muted-foreground py-8">Nessuna attività registrata</div>
                )}
                {activityLog.map((log: any) => (
                  <div key={log.id} className="flex gap-2 text-xs border-l-2 border-muted pl-3 py-1">
                    <History className="h-3 w-3 mt-0.5 text-muted-foreground shrink-0" />
                    <div className="flex-1">
                      <div className="font-medium">{log.action_type || log.activity_type}</div>
                      {log.description && <div className="text-muted-foreground">{log.description}</div>}
                      {log.old_value && log.new_value && (
                        <div className="text-muted-foreground">
                          {log.old_value} → {log.new_value}
                        </div>
                      )}
                    </div>
                    <div className="text-muted-foreground shrink-0">
                      {format(new Date(log.created_at), "dd/MM HH:mm")}
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
          </div>
        </Tabs>

        {/* Footer */}
        <div className="flex justify-between gap-2 p-4 border-t shrink-0">
          <Button variant="outline" size="sm" onClick={onClose}>Chiudi</Button>
          <Button size="sm" onClick={() => navigate(`/ticket/${ticket.id}`)}>
            <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
            Apri Ticket
          </Button>
        </div>
      </div>
    </div>
  );
}
