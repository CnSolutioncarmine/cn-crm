import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthorizedContacts } from "@/hooks/useAuthorizedContacts";
import { useAuthorizedTechnicians } from "@/hooks/useAuthorizedTechnicians";
import { Plus, Trash2, Users, Wrench } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";

export function ReferentiTecniciTab({ machineId }: { machineId: string }) {
  return (
    <Tabs defaultValue="referenti" className="space-y-4">
      <TabsList>
        <TabsTrigger value="referenti" className="gap-1.5"><Users className="h-4 w-4" /> Referenti</TabsTrigger>
        <TabsTrigger value="tecnici" className="gap-1.5"><Wrench className="h-4 w-4" /> Tecnici Autorizzati</TabsTrigger>
      </TabsList>
      <TabsContent value="referenti"><ReferentiSection machineId={machineId} /></TabsContent>
      <TabsContent value="tecnici"><TecniciSection /></TabsContent>
    </Tabs>
  );
}

function ReferentiSection({ machineId }: { machineId: string }) {
  const { contacts, isLoading, createContact, deleteContact } = useAuthorizedContacts(machineId, 'machine');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', role: '', email: '', phone: '', authorization_type: 'tecnico' });

  if (isLoading) return <Skeleton className="h-48" />;

  const handleAdd = () => {
    createContact(form);
    setForm({ name: '', role: '', email: '', phone: '', authorization_type: 'tecnico' });
    setAdding(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Referenti Autorizzati</h3>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="h-3 w-3 mr-1" /> Aggiungi</Button>
      </div>
      {adding && (
        <Card className="border-dashed border-2">
          <CardContent className="pt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><Label className="text-xs">Nome</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="h-8 text-sm" /></div>
              <div><Label className="text-xs">Ruolo</Label><Input value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} className="h-8 text-sm" /></div>
              <div><Label className="text-xs">Email</Label><Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} type="email" className="h-8 text-sm" /></div>
              <div><Label className="text-xs">Telefono</Label><Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} className="h-8 text-sm" /></div>
              <div>
                <Label className="text-xs">Tipo Autorizzazione</Label>
                <Select value={form.authorization_type} onValueChange={v => setForm(f => ({ ...f, authorization_type: v }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tecnico">Tecnico</SelectItem>
                    <SelectItem value="privacy">Privacy</SelectItem>
                    <SelectItem value="emergenza">Emergenza</SelectItem>
                    <SelectItem value="escalation">Escalation</SelectItem>
                    <SelectItem value="data_breach">Data Breach</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button size="sm" variant="outline" onClick={() => setAdding(false)}>Annulla</Button>
              <Button size="sm" onClick={handleAdd} disabled={!form.name}>Salva</Button>
            </div>
          </CardContent>
        </Card>
      )}
      {contacts.length === 0 && !adding && <p className="text-sm text-muted-foreground italic">Nessun referente configurato</p>}
      {contacts.map(c => (
        <Card key={c.id}>
          <CardContent className="py-3 flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">{c.name}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {c.role && <span>{c.role}</span>}
                {c.email && <span>• {c.email}</span>}
                {c.phone && <span>• {c.phone}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs capitalize">{c.authorization_type}</Badge>
              <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deleteContact(c.id)}><Trash2 className="h-3 w-3" /></Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function TecniciSection() {
  const { technicians, isLoading, createTechnician, deleteTechnician } = useAuthorizedTechnicians();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', technician_type: 'interno', role: '', scope: '', perimeter: '', mfa_enabled: false });

  if (isLoading) return <Skeleton className="h-48" />;

  const handleAdd = () => {
    createTechnician(form);
    setForm({ name: '', technician_type: 'interno', role: '', scope: '', perimeter: '', mfa_enabled: false });
    setAdding(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Tecnici Autorizzati</h3>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="h-3 w-3 mr-1" /> Aggiungi</Button>
      </div>
      {adding && (
        <Card className="border-dashed border-2">
          <CardContent className="pt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><Label className="text-xs">Nome</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="h-8 text-sm" /></div>
              <div>
                <Label className="text-xs">Tipo</Label>
                <Select value={form.technician_type} onValueChange={v => setForm(f => ({ ...f, technician_type: v }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="interno">Interno</SelectItem>
                    <SelectItem value="subfornitore">Subfornitore</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label className="text-xs">Ruolo</Label><Input value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} className="h-8 text-sm" /></div>
              <div><Label className="text-xs">Ambito</Label><Input value={form.scope} onChange={e => setForm(f => ({ ...f, scope: e.target.value }))} className="h-8 text-sm" /></div>
              <div><Label className="text-xs">Perimetro</Label><Input value={form.perimeter} onChange={e => setForm(f => ({ ...f, perimeter: e.target.value }))} className="h-8 text-sm" /></div>
              <div className="flex items-center gap-2 pt-5">
                <Switch checked={form.mfa_enabled} onCheckedChange={v => setForm(f => ({ ...f, mfa_enabled: v }))} />
                <Label className="text-xs">MFA</Label>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button size="sm" variant="outline" onClick={() => setAdding(false)}>Annulla</Button>
              <Button size="sm" onClick={handleAdd} disabled={!form.name}>Salva</Button>
            </div>
          </CardContent>
        </Card>
      )}
      {technicians.length === 0 && !adding && <p className="text-sm text-muted-foreground italic">Nessun tecnico registrato</p>}
      {technicians.map(t => (
        <Card key={t.id}>
          <CardContent className="py-3 flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">{t.name}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline" className="text-xs capitalize">{t.technician_type}</Badge>
                {t.role && <span>{t.role}</span>}
                {t.scope && <span>• {t.scope}</span>}
                {t.mfa_enabled && <Badge className="text-xs bg-green-600">MFA</Badge>}
              </div>
            </div>
            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deleteTechnician(t.id)}><Trash2 className="h-3 w-3" /></Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
