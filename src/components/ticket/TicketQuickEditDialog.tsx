import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUpdateTicket, type Ticket, type TicketPriority } from "@/hooks/useTickets";
import { useClientLocations } from "@/hooks/useClientLocations";
import { useMachinesByClient } from "@/hooks/useMachines";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, MapPin } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TicketQuickEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: Ticket | null;
}

const priorityOptions: { value: TicketPriority; label: string }[] = [
  { value: "bassa", label: "Bassa" },
  { value: "normale", label: "Normale" },
  { value: "alta", label: "Alta" },
  { value: "fermo_macchina", label: "Fermo Macchina" },
];

export function TicketQuickEditDialog({ open, onOpenChange, ticket }: TicketQuickEditDialogProps) {
  const updateTicket = useUpdateTicket();
  
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("normale");
  const [machineId, setMachineId] = useState<string | null>(null);
  const [contractId, setContractId] = useState<string | null>(null);
  const [clientLocationId, setClientLocationId] = useState<string | null>(null);
  const [requesterName, setRequesterName] = useState("");
  const [requesterPhone, setRequesterPhone] = useState("");
  const [requesterEmail, setRequesterEmail] = useState("");

  const isOnSite = ticket?.intervention_type === "on_site";
  const { data: locations = [] } = useClientLocations(isOnSite ? ticket?.client_id : null);
  const { data: clientMachines = [] } = useMachinesByClient(ticket?.client_id || null);

  // Fetch active contracts for selected machine
  const { data: machineContracts = [] } = useQuery({
    queryKey: ["machine_contracts_edit", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data } = await supabase
        .from("contract_machines")
        .select(`contracts:contracts!inner(id, contract_number, contract_type, status)`)
        .eq("machine_id", machineId)
        .is("end_date", null);
      return (data || [])
        .map((cm: any) => cm.contracts)
        .filter((c: any) => c && ["attivo", "bozza"].includes(c.status));
    },
    enabled: !!machineId && open,
  });

  // Also fetch client-level contracts (carnet, etc.)
  const { data: clientContracts = [] } = useQuery({
    queryKey: ["client_contracts_edit", ticket?.client_id],
    queryFn: async () => {
      if (!ticket?.client_id) return [];
      const { data } = await supabase
        .from("contracts")
        .select("id, contract_number, contract_type, status")
        .eq("client_id", ticket.client_id)
        .in("status", ["attivo", "bozza"]);
      return data || [];
    },
    enabled: !!ticket?.client_id && open,
  });

  // Merge contracts (machine-specific + client-level, deduplicated)
  const allContracts = (() => {
    const map = new Map<string, any>();
    machineContracts.forEach((c: any) => map.set(c.id, c));
    clientContracts.forEach((c: any) => { if (!map.has(c.id)) map.set(c.id, c); });
    return Array.from(map.values());
  })();

  useEffect(() => {
    if (ticket && open) {
      setSubject(ticket.subject);
      setDescription(ticket.description || "");
      setPriority(ticket.priority);
      setMachineId(ticket.machine_id || null);
      setContractId(ticket.contract_id || null);
      setClientLocationId(ticket.client_location_id || null);
      setRequesterName(ticket.requester_name || "");
      setRequesterPhone(ticket.requester_phone || "");
      setRequesterEmail(ticket.requester_email || "");
    }
  }, [ticket, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    
    try {
      const updateData: any = { 
        id: ticket.id, 
        subject,
        description,
        priority,
        machine_id: machineId || null,
        contract_id: contractId || null,
        requester_name: requesterName || null,
        requester_phone: requesterPhone || null,
        requester_email: requesterEmail || null,
      };

      if (isOnSite) {
        updateData.client_location_id = clientLocationId || null;
      }

      await updateTicket.mutateAsync(updateData);
      onOpenChange(false);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0">
          <DialogTitle>Modifica Ticket #{ticket?.ticket_number}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="flex-1 px-6">
          <form id="quick-edit-form" onSubmit={handleSubmit} className="space-y-4 pb-4">
            {/* Oggetto */}
            <div className="space-y-2">
              <Label htmlFor="subject">Oggetto *</Label>
              <Input
                id="subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Descrizione breve del problema"
                required
              />
            </div>

            {/* Descrizione */}
            <div className="space-y-2">
              <Label htmlFor="description">Descrizione</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrivi in dettaglio..."
                rows={3}
              />
            </div>

            {/* Priorità */}
            <div className="space-y-2">
              <Label>Priorità</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as TicketPriority)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorityOptions.map((p) => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Macchina */}
            <div className="space-y-2">
              <Label>Macchina</Label>
              <Select 
                value={machineId || "none"} 
                onValueChange={(v) => {
                  setMachineId(v === "none" ? null : v);
                  // Reset contract when machine changes
                  if (v !== machineId) setContractId(null);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona macchina..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Nessuna macchina —</SelectItem>
                  {clientMachines.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.brand} {m.model} — {m.serial_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Contratto */}
            {allContracts.length > 0 && (
              <div className="space-y-2">
                <Label>Contratto</Label>
                <Select value={contractId || "none"} onValueChange={(v) => setContractId(v === "none" ? null : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona contratto..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Nessun contratto —</SelectItem>
                    {allContracts.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.contract_number} ({c.contract_type?.replace(/_/g, " ")})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Referente */}
            <div className="space-y-3 border-t pt-4">
              <Label className="text-sm font-semibold">Referente / Contatto</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="req-name" className="text-xs text-muted-foreground">Nome</Label>
                  <Input
                    id="req-name"
                    value={requesterName}
                    onChange={(e) => setRequesterName(e.target.value)}
                    placeholder="Nome referente"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="req-phone" className="text-xs text-muted-foreground">Telefono</Label>
                  <Input
                    id="req-phone"
                    value={requesterPhone}
                    onChange={(e) => setRequesterPhone(e.target.value)}
                    placeholder="+39..."
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="req-email" className="text-xs text-muted-foreground">Email</Label>
                <Input
                  id="req-email"
                  type="email"
                  value={requesterEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  placeholder="email@esempio.it"
                />
              </div>
            </div>

            {/* Sede intervento */}
            {isOnSite && (
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Sede intervento
                </Label>
                <Select
                  value={clientLocationId || "none"}
                  onValueChange={(v) => setClientLocationId(v === "none" ? null : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona sede..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Nessuna sede —</SelectItem>
                    {locations.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        {loc.location_name || loc.address || "Sede"} 
                        {loc.city ? ` - ${loc.city}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </form>
        </ScrollArea>
        <div className="px-6 py-4 border-t shrink-0">
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button 
              type="submit" 
              form="quick-edit-form"
              disabled={updateTicket.isPending || !subject.trim()}
            >
              {updateTicket.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salva modifiche
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
