import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useClients } from "@/hooks/useClients";
import { useMachines } from "@/hooks/useMachines";
import { useEmployees } from "@/hooks/useEmployees";
import { useContractsByClient, type Contract } from "@/hooks/useContracts";
import { useUpdateTicket, type Ticket, type CreateTicketData, type TicketType, type TicketPriority } from "@/hooks/useTickets";
import { useCreateLog } from "@/hooks/useLogs";
import { useClientLocations } from "@/hooks/useClientLocations";
import { BillingClassInfo } from "@/components/ticket/BillingClassInfo";
import { InterventionLocationSelect, type InterventionLocation } from "@/components/ticket/InterventionLocationSelect";
import { ClientBlockAlert } from "@/components/clienti/ClientBlockAlert";
import { Loader2, Clock, AlertCircle, MapPin, CalendarClock } from "lucide-react";

interface TicketFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket?: Ticket | null;
  prefill?: {
    machineId?: string | null;
    clientId?: string | null;
    serialNumber?: string | null;
    subject?: string;
    description?: string;
  };
}

export function TicketFormDialog({ open, onOpenChange, ticket, prefill }: TicketFormDialogProps) {
  const { data: clients = [] } = useClients();
  const { data: machines = [] } = useMachines();
  const { data: employees = [] } = useEmployees();
  const createLog = useCreateLog();
  const updateTicket = useUpdateTicket();
  const [isDirty, setIsDirty] = useState(false);
  const [clientLocationId, setClientLocationId] = useState<string | null>(null);
  const [scheduledDate, setScheduledDate] = useState<string>("");
  const [scheduledTime, setScheduledTime] = useState<string>("");
  const [formData, setFormDataRaw] = useState<CreateTicketData & { intervention_location: InterventionLocation }>({
    client_id: "",
    machine_id: null,
    contract_id: null,
    ticket_type: "guasto",
    priority: "normale",
    subject: "",
    description: "",
    requester_name: "",
    requester_phone: "",
    requester_email: "",
    assigned_to: null,
    notes: "",
    intervention_location: "on_site",
  });

  // Wrap setFormData to auto-track dirty state
  const setFormData: typeof setFormDataRaw = (...args) => {
    setIsDirty(true);
    return setFormDataRaw(...args);
  };

  // Fetch contracts for selected client
  const { data: clientContracts = [] } = useContractsByClient(formData.client_id || null);
  const isOnSite = formData.intervention_location === "on_site";
  const { data: clientLocations = [] } = useClientLocations(isOnSite && formData.client_id ? formData.client_id : null);

  // Filter carnet contracts
  const carnetContracts = clientContracts.filter(c => c.contract_type === "carnet_ore" && c.status === "attivo");
  const selectedContract = clientContracts.find(c => c.id === formData.contract_id);
  const isCarnetContract = selectedContract?.contract_type === "carnet_ore";

  useEffect(() => {
    if (ticket) {
      setFormDataRaw({
        client_id: ticket.client_id,
        machine_id: ticket.machine_id,
        contract_id: ticket.contract_id,
        ticket_type: ticket.ticket_type,
        priority: ticket.priority,
        subject: ticket.subject,
        description: ticket.description || "",
        requester_name: ticket.requester_name || "",
        requester_phone: ticket.requester_phone || "",
        requester_email: ticket.requester_email || "",
        assigned_to: ticket.assigned_to,
        notes: ticket.notes || "",
        intervention_location: (ticket as any).intervention_location || "on_site",
      });
      setClientLocationId(ticket.client_location_id || null);
      setScheduledDate((ticket as any).scheduled_date || "");
      setScheduledTime(((ticket as any).scheduled_time || "").slice(0, 5));
    } else {
      setFormDataRaw({
        client_id: "",
        machine_id: null,
        contract_id: null,
        ticket_type: "guasto",
        priority: "normale",
        subject: "",
        description: "",
        requester_name: "",
        requester_phone: "",
        requester_email: "",
        assigned_to: null,
        notes: "",
        intervention_location: "on_site",
      });
      setScheduledDate("");
      setScheduledTime("");
    }
    setClientLocationId(null);
    setIsDirty(false);
  }, [ticket, open]);

  // Apply prefill (e.g. from device detail "Nuovo ticket")
  useEffect(() => {
    if (!open || ticket || !prefill) return;
    const matchedMachine = prefill.machineId
      ? machines.find(m => m.id === prefill.machineId)
      : prefill.serialNumber
        ? machines.find(m => m.serial_number === prefill.serialNumber)
        : null;
    const resolvedClientId = prefill.clientId || matchedMachine?.client_id || "";
    const resolvedMachineId = matchedMachine?.id || prefill.machineId || null;
    if (!resolvedClientId && !resolvedMachineId && !prefill.subject) return;
    setFormDataRaw(prev => ({
      ...prev,
      client_id: resolvedClientId || prev.client_id,
      machine_id: resolvedMachineId,
      subject: prefill.subject ?? prev.subject,
      description: prefill.description ?? prev.description,
    }));
  }, [open, ticket, prefill, machines]);

  const clientMachines = machines.filter(m => m.client_id === formData.client_id);
  const technicians = employees.filter(
    e => (e.is_technician === true || e.company_role === "tecnico") && e.status === "attivo"
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const locationData = isOnSite ? { client_location_id: clientLocationId || null } : {};
      const schedulingData = scheduledDate
        ? {
            scheduled_date: scheduledDate,
            scheduled_time: scheduledTime || undefined,
            appointment_confirmed: true,
            appointment_notes: `Appuntamento ${scheduledDate}${scheduledTime ? ` ore ${scheduledTime}` : ''}`,
          }
        : {};
      if (ticket) {
        await updateTicket.mutateAsync({ id: ticket.id, ...formData, ...locationData, ...schedulingData });
      } else {
        // Create LOG (not regular ticket)
        await createLog.mutateAsync({ ...formData, intervention_type: formData.intervention_location, ...locationData, ...schedulingData });
      }
      onOpenChange(false);
    } catch (error) {
      console.error(error);
    }
  };

  const isLoading = createLog.isPending || updateTicket.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" isDirty={isDirty}>
        <DialogHeader>
          <DialogTitle>{ticket ? "Modifica LOG" : "Nuovo LOG"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Client Block Warning */}
          {formData.client_id && (() => {
            const selectedClient = clients.find(c => c.id === formData.client_id);
            if (selectedClient?.block_type && selectedClient.block_type !== 'none') {
              return (
                <ClientBlockAlert 
                  blockInfo={{
                    block_type: selectedClient.block_type,
                    block_reason: selectedClient.block_reason,
                    block_amount: selectedClient.block_amount,
                    blocked_at: selectedClient.blocked_at,
                  }}
                />
              );
            }
            return null;
          })()}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="client_id">Cliente *</Label>
              <Select
                value={formData.client_id}
                onValueChange={(value) => setFormData(prev => ({ ...prev, client_id: value, machine_id: null, contract_id: null }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clients.map(client => (
                    <SelectItem key={client.id} value={client.id}>
                      <div className="flex items-center gap-2">
                        {client.company_name}
                        {client.block_type && client.block_type !== 'none' && (
                          <Badge variant="destructive" className="ml-2 text-xs">
                            Bloccato
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="machine_id">Macchina</Label>
              <Select
                value={formData.machine_id || "none"}
                onValueChange={(value) => setFormData(prev => ({ ...prev, machine_id: value === "none" ? null : value }))}
                disabled={!formData.client_id}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona macchina" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nessuna macchina</SelectItem>
                  {clientMachines.map(machine => (
                    <SelectItem key={machine.id} value={machine.id}>
                      {machine.brand} {machine.model} - {machine.serial_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Contract Selection */}
            <div className="space-y-2 col-span-2">
              <Label htmlFor="contract_id">Contratto</Label>
              <Select
                value={formData.contract_id || "none"}
                onValueChange={(value) => setFormData(prev => ({ ...prev, contract_id: value === "none" ? null : value }))}
                disabled={!formData.client_id}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona contratto" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nessun contratto</SelectItem>
                  {clientContracts.map(contract => (
                    <SelectItem key={contract.id} value={contract.id}>
                      <div className="flex items-center gap-2">
                        {contract.contract_number}
                        {contract.contract_type === "carnet_ore" && (
                          <Badge variant="outline" className="ml-2">
                            <Clock className="h-3 w-3 mr-1" />
                            {contract.carnet_hours_remaining}h
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Carnet Info Banner */}
            {isCarnetContract && selectedContract && (
              <div className="col-span-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 p-3 rounded-lg">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                  <Clock className="h-4 w-4" />
                  <span className="font-medium">Contratto Carnet</span>
                </div>
                <div className="text-sm text-amber-600 dark:text-amber-400 mt-1">
                  Ore disponibili: <strong>{selectedContract.carnet_hours_remaining}h</strong> su {selectedContract.carnet_hours}h
                </div>
                <div className="text-xs text-amber-600/80 dark:text-amber-400/80 mt-1">
                  Diritto di chiamata: Napoli e prov. esente / Fuori prov. 1 min/km (A + ½R)
                </div>
                {selectedContract.carnet_hours_remaining <= 2 && (
                  <div className="flex items-center gap-1 text-red-600 mt-1 text-sm">
                    <AlertCircle className="h-3 w-3" />
                    Attenzione: ore in esaurimento!
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="ticket_type">Tipo *</Label>
              <Select
                value={formData.ticket_type}
                onValueChange={(value) => setFormData(prev => ({ ...prev, ticket_type: value as TicketType }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="guasto">Guasto</SelectItem>
                  <SelectItem value="manutenzione">Manutenzione</SelectItem>
                  <SelectItem value="installazione">Installazione</SelectItem>
                  <SelectItem value="consegna_toner">Consegna toner</SelectItem>
                  <SelectItem value="ritiro">Ritiro</SelectItem>
                  <SelectItem value="formazione">Formazione</SelectItem>
                  <SelectItem value="altro">Altro</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="priority">Priorità *</Label>
              <Select
                value={formData.priority}
                onValueChange={(value) => setFormData(prev => ({ ...prev, priority: value as TicketPriority }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bassa">Bassa</SelectItem>
                  <SelectItem value="normale">Normale</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                  <SelectItem value="fermo_macchina">🔴 Fermo Macchina</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject">Oggetto *</Label>
            <Input
              id="subject"
              value={formData.subject}
              onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
              placeholder="Descrizione breve del problema"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrizione dettagliata</Label>
            <Textarea
              id="description"
              value={formData.description || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Descrivi in dettaglio il problema o la richiesta..."
              rows={4}
            />
          </div>

          <div className="border-t pt-4">
            <h4 className="font-medium mb-3">Richiedente</h4>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="requester_name">Nome</Label>
                <Input
                  id="requester_name"
                  value={formData.requester_name || ""}
                  onChange={(e) => setFormData(prev => ({ ...prev, requester_name: e.target.value }))}
                  placeholder="Nome richiedente"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="requester_phone">Telefono</Label>
                <Input
                  id="requester_phone"
                  value={formData.requester_phone || ""}
                  onChange={(e) => setFormData(prev => ({ ...prev, requester_phone: e.target.value }))}
                  placeholder="Telefono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="requester_email">Email</Label>
                <Input
                  id="requester_email"
                  type="email"
                  value={formData.requester_email || ""}
                  onChange={(e) => setFormData(prev => ({ ...prev, requester_email: e.target.value }))}
                  placeholder="Email"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="assigned_to">Assegna a tecnico</Label>
            <Select
              value={formData.assigned_to || "none"}
              onValueChange={(value) => setFormData(prev => ({ ...prev, assigned_to: value === "none" ? null : value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Non assegnato" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Non assegnato</SelectItem>
                {technicians.map(tech => (
                  <SelectItem key={tech.id} value={tech.id}>
                    {tech.first_name} {tech.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Intervention Location */}
          <InterventionLocationSelect
            value={formData.intervention_location}
            onChange={(location) => {
              setFormData(prev => ({ ...prev, intervention_location: location }));
              if (location !== "on_site") setClientLocationId(null);
            }}
          />

          {/* Client Location for on-site */}
          {isOnSite && formData.client_id && clientLocations.length > 0 && (
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Sede intervento
              </Label>
              <Select
                value={clientLocationId || "none"}
                onValueChange={(v) => { setClientLocationId(v === "none" ? null : v); setIsDirty(true); }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona sede..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Nessuna sede —</SelectItem>
                  {clientLocations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.location_name || loc.address || "Sede"}
                      {loc.city ? ` - ${loc.city}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Billing Class Info */}
          {formData.client_id && (
            <BillingClassInfo
              contracts={clientContracts}
              machine={clientMachines.find(m => m.id === formData.machine_id)}
              selectedContractId={formData.contract_id}
              onContractSelect={(id) => setFormData(prev => ({ ...prev, contract_id: id }))}
              compact
            />
          )}

          {/* Pianificazione (opzionale) */}
          <div className="border-t pt-4">
            <div className="flex items-center gap-2 mb-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              <h4 className="font-medium">Pianificazione (opzionale)</h4>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Imposta data e ora dell'intervento se è già stato preso un appuntamento con il cliente.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="scheduled_date">Data intervento</Label>
                <Input
                  id="scheduled_date"
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => { setScheduledDate(e.target.value); setIsDirty(true); }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="scheduled_time">Ora intervento</Label>
                <Input
                  id="scheduled_time"
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => { setScheduledTime(e.target.value); setIsDirty(true); }}
                  disabled={!scheduledDate}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Note interne</Label>
            <Textarea
              id="notes"
              value={formData.notes || ""}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Note visibili solo internamente..."
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={isLoading || !formData.client_id || !formData.subject}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {ticket ? "Salva modifiche" : "Crea LOG"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
