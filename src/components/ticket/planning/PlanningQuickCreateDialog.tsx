import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import type { EmptySlotPreset } from "./PlanningEmptySlotMenu";

interface PlanningQuickCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  techId: string;
  techName: string;
  date: string;
  time: string;
  preset: EmptySlotPreset | null;
  companyId: string;
  onCreated: () => void;
}

export function PlanningQuickCreateDialog({
  open, onOpenChange, techId, techName, date, time, preset, companyId, onCreated,
}: PlanningQuickCreateDialogProps) {
  const [subject, setSubject] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [ticketType, setTicketType] = useState("guasto");
  const [priority, setPriority] = useState("normale");
  const [duration, setDuration] = useState("60");
  const [saving, setSaving] = useState(false);

  const { data: clientsByName = [] } = useQuery({
    queryKey: ["quick-create-clients", companyId, clientSearch],
    queryFn: async () => {
      let q = supabase.from("clients").select("id, company_name").eq("company_id", companyId).limit(20);
      if (clientSearch.length >= 2) q = q.or(`company_name.ilike.%${clientSearch}%,business_sign.ilike.%${clientSearch}%`);
      const { data } = await q;
      return data || [];
    },
    enabled: open && !!companyId,
  });

  const { data: machineMatches = [] } = useQuery({
    queryKey: ["quick-create-machines", companyId, clientSearch],
    queryFn: async () => {
      const { data } = await supabase
        .from("machines")
        .select("id, serial_number, brand, model, client_id, client:clients!machines_client_id_fkey(id, company_name)")
        .eq("company_id", companyId)
        .ilike("serial_number", `%${clientSearch}%`)
        .limit(10);
      return (data || []).filter((m: any) => m.client);
    },
    enabled: open && !!companyId && clientSearch.length >= 2,
  });

  const clients = useMemo(() => {
    const byName = clientsByName.map(c => ({ ...c, matchedMachine: null as null | { id: string; serial_number: string; brand: string; model: string } }));
    const nameIds = new Set(byName.map(c => c.id));
    const bySerial: typeof byName = [];
    for (const m of machineMatches) {
      const client = (m as any).client;
      if (client && !nameIds.has(client.id)) {
        nameIds.add(client.id);
        bySerial.push({
          id: client.id,
          company_name: client.company_name,
          matchedMachine: { id: m.id, serial_number: m.serial_number, brand: m.brand || '', model: m.model || '' },
        });
      }
    }
    return [...byName, ...bySerial];
  }, [clientsByName, machineMatches]);

  const handleSave = async () => {
    if (!clientId || !subject) return;
    setSaving(true);

    const durationMin = parseInt(duration) || 60;
    const [h, m] = time.split(":").map(Number);
    const endMin = h * 60 + m + durationMin;
    const endTime = `${String(Math.floor(endMin / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;

    const status = preset?.type === "log_evadere" ? "assegnato" : "aperto";
    const category = preset?.type === "disponibilita" ? "attivita" : "log";

    const { error } = await supabase.from("tickets").insert({
      company_id: companyId,
      client_id: clientId,
      subject,
      status: status as any,
      priority: priority as any,
      ticket_type: ticketType as any,
      ticket_category: category as any,
      assigned_to: techId,
      scheduled_date: date,
      scheduled_time: time,
      scheduled_end_time: endTime,
      estimated_duration_minutes: durationMin,
      channel: "planning",
      ticket_number: "",
    } as any);

    setSaving(false);
    if (!error) {
      onCreated();
      onOpenChange(false);
      resetForm();
    }
  };

  const resetForm = () => {
    setSubject("");
    setClientId("");
    setClientSearch("");
    setTicketType("on_site");
    setPriority("normale");
    setDuration("60");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{preset?.label || "Nuovo Ticket"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Tecnico</Label>
              <Input value={techName} disabled />
            </div>
            <div>
              <Label>Data / Ora</Label>
              <Input value={`${date} ${time}`} disabled />
            </div>
          </div>

          <div>
            <Label>Cliente *</Label>
            <Input
              placeholder="Cerca cliente o matricola..."
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
            />
            {clients.length > 0 && clientSearch.length >= 2 && (
              <div className="border rounded-md mt-1 max-h-32 overflow-auto bg-popover">
                {clients.map((c) => (
                  <button
                    key={c.id}
                    className={`w-full text-left px-2 py-1.5 text-sm hover:bg-accent ${clientId === c.id ? "bg-accent" : ""}`}
                    onClick={() => { setClientId(c.id); setClientSearch(c.company_name); }}
                  >
                    <span>{c.company_name}</span>
                    {c.matchedMachine && (
                      <Badge variant="outline" className="ml-2 text-[10px] font-mono">
                        {c.matchedMachine.serial_number} — {c.matchedMachine.brand} {c.matchedMachine.model}
                      </Badge>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <Label>Oggetto *</Label>
            <Textarea value={subject} onChange={(e) => setSubject(e.target.value)} rows={2} />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label>Tipo</Label>
              <Select value={ticketType} onValueChange={setTicketType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="guasto">Guasto</SelectItem>
                  <SelectItem value="manutenzione">Manutenzione</SelectItem>
                  <SelectItem value="installazione">Installazione</SelectItem>
                  <SelectItem value="formazione">Formazione</SelectItem>
                  <SelectItem value="altro">Altro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Priorità</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bassa">Bassa</SelectItem>
                  <SelectItem value="normale">Normale</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                  <SelectItem value="fermo_macchina">Fermo Macchina</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Durata (min)</Label>
              <Input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button onClick={handleSave} disabled={saving || !clientId || !subject}>
            {saving ? "Salvataggio..." : "Crea"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
