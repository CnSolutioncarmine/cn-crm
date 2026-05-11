import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Clock, Shield, Phone, Scale } from "lucide-react";
import type { ContractFormData } from "./ContractWizard";
import { GiftToggleCard } from "./GiftToggleCard";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
}

export function FirewallStepSLA({ formData, updateFormData }: Props) {
  const channels = formData.firewall_ticket_channels || [];
  
  const toggleChannel = (ch: string) => {
    const updated = channels.includes(ch) ? channels.filter(c => c !== ch) : [...channels, ch];
    updateFormData({ firewall_ticket_channels: updated });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-2">
        <Shield className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">SLA e Servizio</h2>
      </div>

      <GiftToggleCard
        checked={formData.is_gift}
        onChange={(checked) => updateFormData({ is_gift: checked, ...(checked ? { monthly_fee: 0 } : {}) })}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Clock className="h-4 w-4" /> Tempi Presa in Carico</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-xs">Livello Critico (ore)</Label>
              <Input type="number" min={0} step={0.5} value={formData.firewall_sla_critical_hours || ''} onChange={e => updateFormData({ firewall_sla_critical_hours: Number(e.target.value) })} className="h-8 text-sm" placeholder="default: 4" />
            </div>
            <div>
              <Label className="text-xs">Livello Medio (ore)</Label>
              <Input type="number" min={0} step={0.5} value={formData.firewall_sla_medium_hours || ''} onChange={e => updateFormData({ firewall_sla_medium_hours: Number(e.target.value) })} className="h-8 text-sm" placeholder="default: 8" />
            </div>
            <div>
              <Label className="text-xs">Livello Basso (ore)</Label>
              <Input type="number" min={0} step={0.5} value={formData.firewall_sla_low_hours || ''} onChange={e => updateFormData({ firewall_sla_low_hours: Number(e.target.value) })} className="h-8 text-sm" placeholder="default: 24" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Phone className="h-4 w-4" /> Canali Ticket</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {['PEC', 'Email', 'Portale', 'Telefono'].map(ch => (
              <div key={ch} className="flex items-center gap-2">
                <Checkbox checked={channels.includes(ch.toLowerCase())} onCheckedChange={() => toggleChannel(ch.toLowerCase())} />
                <Label className="text-sm">{ch}</Label>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <Label className="text-xs flex items-center gap-1"><Clock className="h-3 w-3" /> Orari Servizio</Label>
          <Input value={formData.firewall_service_hours || ''} onChange={e => updateFormData({ firewall_service_hours: e.target.value })} placeholder="Lun-Ven 9:00-18:00" className="h-8 text-sm" />
        </div>
        <div>
          <Label className="text-xs flex items-center gap-1"><Scale className="h-3 w-3" /> Foro Competente</Label>
          <Input value={formData.firewall_foro_competente || ''} onChange={e => updateFormData({ firewall_foro_competente: e.target.value })} placeholder="default: Napoli" className="h-8 text-sm" />
        </div>
      </div>
    </div>
  );
}
