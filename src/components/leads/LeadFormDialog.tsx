import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCommercialAgents } from "@/hooks/useLeads";
import { useCreateClient, useUpdateClient } from "@/hooks/useClients";
import { Loader2, Search } from "lucide-react";
import { useOpenApiCompany } from "@/hooks/useOpenApiCompany";

interface LeadFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function LeadFormDialog({ open, onOpenChange }: LeadFormDialogProps) {
  const { data: agents = [], isLoading: agentsLoading } = useCommercialAgents();
  const createClient = useCreateClient();
  const updateClient = useUpdateClient();
  const { lookupByVat, isLooking } = useOpenApiCompany();

  const [form, setForm] = useState({
    company_name: "",
    vat_number: "",
    legal_address: "",
    decision_maker_name: "",
    decision_maker_phone: "",
    decision_maker_email: "",
    notes: "",
    agent_id: "",
  });

  const handleChange = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company_name.trim()) return;

    const agentId = form.agent_id;

    const created = await createClient.mutateAsync({
      company_name: form.company_name,
      vat_number: form.vat_number || undefined,
      legal_address: form.legal_address || undefined,
      decision_maker_name: form.decision_maker_name || undefined,
      decision_maker_phone: form.decision_maker_phone || undefined,
      decision_maker_email: form.decision_maker_email || undefined,
      notes: form.notes || undefined,
      status: "lead",
    });

    // Set agent_id if selected
    if (agentId && created?.id) {
      await updateClient.mutateAsync({ id: created.id, agent_id: agentId } as any);
    }
    setForm({
      company_name: "",
      vat_number: "",
      legal_address: "",
      decision_maker_name: "",
      decision_maker_phone: "",
      decision_maker_email: "",
      notes: "",
      agent_id: "",
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nuovo Lead</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="company_name">Ragione Sociale *</Label>
            <Input
              id="company_name"
              value={form.company_name}
              onChange={e => handleChange("company_name", e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="vat_number">P.IVA</Label>
              <div className="flex gap-2">
                <Input
                  id="vat_number"
                  value={form.vat_number}
                  onChange={e => handleChange("vat_number", e.target.value)}
                  className="flex-1"
                />
                <Button type="button" variant="outline" size="icon" disabled={isLooking || !form.vat_number} onClick={async () => {
                  const result = await lookupByVat(form.vat_number);
                  if (result) {
                    setForm(prev => ({
                      ...prev,
                      company_name: result.ragione_sociale || prev.company_name,
                      legal_address: [result.sede_legale_via, result.sede_legale_nr, result.sede_legale_cap, result.sede_legale_citta, result.sede_legale_prov].filter(Boolean).join(", ") || prev.legal_address,
                      decision_maker_phone: result.telefono || prev.decision_maker_phone,
                      decision_maker_email: result.email || prev.decision_maker_email,
                    }));
                  }
                }} title="Cerca dati azienda da P.IVA">
                  {isLooking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="agent_id">Agente</Label>
              <Select value={form.agent_id} onValueChange={v => handleChange("agent_id", v)}>
                <SelectTrigger>
                  <SelectValue placeholder={agentsLoading ? "Caricamento..." : "Seleziona agente"} />
                </SelectTrigger>
                <SelectContent>
                  {agents.map(agent => (
                    <SelectItem key={agent.id} value={agent.id}>
                      {agent.last_name} {agent.first_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="legal_address">Indirizzo</Label>
            <Input
              id="legal_address"
              value={form.legal_address}
              onChange={e => handleChange("legal_address", e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="decision_maker_name">Referente Decisionale</Label>
            <Input
              id="decision_maker_name"
              value={form.decision_maker_name}
              onChange={e => handleChange("decision_maker_name", e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="decision_maker_phone">Telefono</Label>
              <Input
                id="decision_maker_phone"
                value={form.decision_maker_phone}
                onChange={e => handleChange("decision_maker_phone", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="decision_maker_email">Email</Label>
              <Input
                id="decision_maker_email"
                type="email"
                value={form.decision_maker_email}
                onChange={e => handleChange("decision_maker_email", e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Note</Label>
            <Textarea
              id="notes"
              value={form.notes}
              onChange={e => handleChange("notes", e.target.value)}
              rows={3}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={createClient.isPending || !form.company_name.trim()}>
              {createClient.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salva Lead
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
