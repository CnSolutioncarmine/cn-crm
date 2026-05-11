import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Users, AlertTriangle, Phone } from "lucide-react";
import type { ContractFormData } from "./ContractWizard";

interface Contact {
  name: string;
  role: string;
  email: string;
  phone: string;
  authorization_type: string;
}

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
}

export function FirewallStepReferenti({ formData, updateFormData }: Props) {
  const contacts = formData.firewall_authorized_contacts || [];
  const escalation = formData.firewall_escalation_contacts || [];
  const breach = formData.firewall_data_breach_contacts || [];
  const [newContact, setNewContact] = useState<Contact>({ name: '', role: '', email: '', phone: '', authorization_type: 'tecnico' });
  const [newEscalation, setNewEscalation] = useState({ name: '', role: '', phone: '' });
  const [newBreach, setNewBreach] = useState({ name: '', role: '', phone: '', email: '' });

  const addContact = () => {
    if (!newContact.name) return;
    updateFormData({ firewall_authorized_contacts: [...contacts, newContact] });
    setNewContact({ name: '', role: '', email: '', phone: '', authorization_type: 'tecnico' });
  };

  const removeContact = (i: number) => updateFormData({ firewall_authorized_contacts: contacts.filter((_, idx) => idx !== i) });

  const addEscalation = () => {
    if (!newEscalation.name) return;
    updateFormData({ firewall_escalation_contacts: [...escalation, newEscalation] });
    setNewEscalation({ name: '', role: '', phone: '' });
  };

  const addBreach = () => {
    if (!newBreach.name) return;
    updateFormData({ firewall_data_breach_contacts: [...breach, newBreach] });
    setNewBreach({ name: '', role: '', phone: '', email: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-2">
        <Users className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Referenti e Contatti</h2>
      </div>

      {/* Authorized contacts */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium">Referenti Autorizzati Cliente</h3>
        {contacts.map((c, i) => (
          <Card key={i}><CardContent className="py-2 flex items-center justify-between">
            <div className="text-sm"><span className="font-medium">{c.name}</span> — {c.role} <span className="text-muted-foreground text-xs">{c.email} {c.phone}</span></div>
            <div className="flex items-center gap-1">
              <Badge variant="outline" className="text-xs capitalize">{c.authorization_type}</Badge>
              <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => removeContact(i)}><Trash2 className="h-3 w-3" /></Button>
            </div>
          </CardContent></Card>
        ))}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <Input value={newContact.name} onChange={e => setNewContact(p => ({ ...p, name: e.target.value }))} placeholder="Nome" className="h-8 text-sm" />
          <Input value={newContact.role} onChange={e => setNewContact(p => ({ ...p, role: e.target.value }))} placeholder="Ruolo" className="h-8 text-sm" />
          <Input value={newContact.email} onChange={e => setNewContact(p => ({ ...p, email: e.target.value }))} placeholder="Email" className="h-8 text-sm" />
          <Input value={newContact.phone} onChange={e => setNewContact(p => ({ ...p, phone: e.target.value }))} placeholder="Telefono" className="h-8 text-sm" />
          <Button size="sm" variant="outline" onClick={addContact} disabled={!newContact.name}><Plus className="h-3 w-3 mr-1" /> Aggiungi</Button>
        </div>
      </div>

      {/* Escalation */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium flex items-center gap-1"><AlertTriangle className="h-4 w-4" /> Contatti Escalation</h3>
        {escalation.map((c, i) => (
          <div key={i} className="text-sm flex items-center gap-2">
            <span className="font-medium">{c.name}</span> — {c.role} <span className="text-muted-foreground">{c.phone}</span>
            <Button size="icon" variant="ghost" className="h-5 w-5 text-destructive" onClick={() => updateFormData({ firewall_escalation_contacts: escalation.filter((_, idx) => idx !== i) })}><Trash2 className="h-3 w-3" /></Button>
          </div>
        ))}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          <Input value={newEscalation.name} onChange={e => setNewEscalation(p => ({ ...p, name: e.target.value }))} placeholder="Nome" className="h-8 text-sm" />
          <Input value={newEscalation.role} onChange={e => setNewEscalation(p => ({ ...p, role: e.target.value }))} placeholder="Ruolo" className="h-8 text-sm" />
          <Input value={newEscalation.phone} onChange={e => setNewEscalation(p => ({ ...p, phone: e.target.value }))} placeholder="Telefono" className="h-8 text-sm" />
          <Button size="sm" variant="outline" onClick={addEscalation} disabled={!newEscalation.name}><Plus className="h-3 w-3 mr-1" /> Aggiungi</Button>
        </div>
      </div>

      {/* Data breach */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium flex items-center gap-1"><Phone className="h-4 w-4" /> Contatti Emergenza Data Breach</h3>
        {breach.map((c, i) => (
          <div key={i} className="text-sm flex items-center gap-2">
            <span className="font-medium">{c.name}</span> — {c.role} <span className="text-muted-foreground">{c.email} {c.phone}</span>
            <Button size="icon" variant="ghost" className="h-5 w-5 text-destructive" onClick={() => updateFormData({ firewall_data_breach_contacts: breach.filter((_, idx) => idx !== i) })}><Trash2 className="h-3 w-3" /></Button>
          </div>
        ))}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <Input value={newBreach.name} onChange={e => setNewBreach(p => ({ ...p, name: e.target.value }))} placeholder="Nome" className="h-8 text-sm" />
          <Input value={newBreach.role} onChange={e => setNewBreach(p => ({ ...p, role: e.target.value }))} placeholder="Ruolo" className="h-8 text-sm" />
          <Input value={newBreach.email} onChange={e => setNewBreach(p => ({ ...p, email: e.target.value }))} placeholder="Email" className="h-8 text-sm" />
          <Input value={newBreach.phone} onChange={e => setNewBreach(p => ({ ...p, phone: e.target.value }))} placeholder="Telefono" className="h-8 text-sm" />
          <Button size="sm" variant="outline" onClick={addBreach} disabled={!newBreach.name}><Plus className="h-3 w-3 mr-1" /> Aggiungi</Button>
        </div>
      </div>
    </div>
  );
}
