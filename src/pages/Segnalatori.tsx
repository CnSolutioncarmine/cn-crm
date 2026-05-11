import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { useAllSalesReferrers, useCreateReferrer, useUpdateReferrer, useDeleteReferrer, type SalesReferrer } from "@/hooks/useSalesReferrers";
import { useIsMobile } from "@/hooks/use-mobile";

const emptyForm: { referrer_type: 'azienda' | 'libero_professionista'; [key: string]: any } = {
  referrer_type: 'azienda' as const,
  company_name: '',
  first_name: '',
  last_name: '',
  fiscal_code: '',
  vat_number: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  province: '',
  postal_code: '',
  commission_percent: 0,
  iban: '',
  notes: '',
  is_active: true,
};

export default function Segnalatori() {
  const { data: referrers, isLoading } = useAllSalesReferrers();
  const createReferrer = useCreateReferrer();
  const updateReferrer = useUpdateReferrer();
  const deleteReferrer = useDeleteReferrer();
  const isMobile = useIsMobile();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");

  const filtered = (referrers || []).filter(r => {
    const q = search.toLowerCase();
    return !q || r.first_name.toLowerCase().includes(q) || r.last_name.toLowerCase().includes(q) || (r.company_name || '').toLowerCase().includes(q) || (r.email || '').toLowerCase().includes(q);
  });

  const openNew = () => { setForm(emptyForm); setEditingId(null); setDialogOpen(true); };
  const openEdit = (r: SalesReferrer) => {
    setForm({
      referrer_type: r.referrer_type as 'azienda' | 'libero_professionista',
      company_name: r.company_name || '',
      first_name: r.first_name,
      last_name: r.last_name,
      fiscal_code: r.fiscal_code || '',
      vat_number: r.vat_number || '',
      email: r.email || '',
      phone: r.phone || '',
      address: r.address || '',
      city: r.city || '',
      province: r.province || '',
      postal_code: r.postal_code || '',
      commission_percent: r.commission_percent,
      iban: r.iban || '',
      notes: r.notes || '',
      is_active: r.is_active,
    });
    setEditingId(r.id);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (editingId) {
      await updateReferrer.mutateAsync({ id: editingId, ...form });
    } else {
      await createReferrer.mutateAsync(form);
    }
    setDialogOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questo segnalatore?")) {
      await deleteReferrer.mutateAsync(id);
    }
  };

  const updateField = (key: string, value: any) => setForm(prev => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Cerca segnalatore..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Button onClick={openNew}><Plus className="w-4 h-4 mr-2" />Nuovo Segnalatore</Button>
      </div>

      {isMobile ? (
        <div className="space-y-3">
          {filtered.map(r => (
            <Card key={r.id} className="cursor-pointer" onClick={() => openEdit(r)}>
              <CardContent className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium">{r.first_name} {r.last_name}</p>
                    {r.company_name && <p className="text-sm text-muted-foreground">{r.company_name}</p>}
                    <p className="text-xs text-muted-foreground">{r.email}</p>
                  </div>
                  <div className="text-right">
                    <Badge variant={r.referrer_type === 'azienda' ? 'default' : 'secondary'}>
                      {r.referrer_type === 'azienda' ? 'Azienda' : 'Lib. Prof.'}
                    </Badge>
                    <p className="text-sm font-medium mt-1">{r.commission_percent}%</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Azienda</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Telefono</TableHead>
                  <TableHead className="text-right">Commissione %</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Caricamento...</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Nessun segnalatore trovato</TableCell></TableRow>
                ) : filtered.map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.first_name} {r.last_name}</TableCell>
                    <TableCell>{r.company_name || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={r.referrer_type === 'azienda' ? 'default' : 'secondary'}>
                        {r.referrer_type === 'azienda' ? 'Azienda' : 'Lib. Prof.'}
                      </Badge>
                    </TableCell>
                    <TableCell>{r.email || '—'}</TableCell>
                    <TableCell>{r.phone || '—'}</TableCell>
                    <TableCell className="text-right font-mono">{r.commission_percent}%</TableCell>
                    <TableCell>
                      <Badge variant={r.is_active ? 'default' : 'outline'}>{r.is_active ? 'Attivo' : 'Inattivo'}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(r)}><Pencil className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(r.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Modifica Segnalatore' : 'Nuovo Segnalatore'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>Tipo</Label>
              <Select value={form.referrer_type} onValueChange={v => updateField('referrer_type', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="azienda">Azienda</SelectItem>
                  <SelectItem value="libero_professionista">Libero Professionista</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.referrer_type === 'azienda' && (
              <div className="sm:col-span-2">
                <Label>Ragione Sociale</Label>
                <Input value={form.company_name} onChange={e => updateField('company_name', e.target.value)} />
              </div>
            )}
            <div>
              <Label>Nome *</Label>
              <Input value={form.first_name} onChange={e => updateField('first_name', e.target.value)} />
            </div>
            <div>
              <Label>Cognome *</Label>
              <Input value={form.last_name} onChange={e => updateField('last_name', e.target.value)} />
            </div>
            <div>
              <Label>Codice Fiscale</Label>
              <Input value={form.fiscal_code} onChange={e => updateField('fiscal_code', e.target.value)} />
            </div>
            <div>
              <Label>Partita IVA</Label>
              <Input maxLength={11} value={form.vat_number} onChange={e => updateField('vat_number', e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={e => updateField('email', e.target.value)} />
            </div>
            <div>
              <Label>Telefono</Label>
              <Input value={form.phone} onChange={e => updateField('phone', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label>Indirizzo</Label>
              <Input value={form.address} onChange={e => updateField('address', e.target.value)} />
            </div>
            <div>
              <Label>Città</Label>
              <Input value={form.city} onChange={e => updateField('city', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Prov.</Label>
                <Input value={form.province} onChange={e => updateField('province', e.target.value)} maxLength={2} />
              </div>
              <div>
                <Label>CAP</Label>
                <Input value={form.postal_code} onChange={e => updateField('postal_code', e.target.value)} maxLength={5} />
              </div>
            </div>
            <div>
              <Label>Commissione %</Label>
              <Input type="number" min={0} max={100} step={0.5} value={form.commission_percent} onChange={e => updateField('commission_percent', parseFloat(e.target.value) || 0)} />
            </div>
            <div>
              <Label>IBAN</Label>
              <Input value={form.iban} onChange={e => updateField('iban', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label>Note</Label>
              <Textarea value={form.notes} onChange={e => updateField('notes', e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
            <Button onClick={handleSave} disabled={!form.first_name || !form.last_name || createReferrer.isPending || updateReferrer.isPending}>
              {editingId ? 'Aggiorna' : 'Crea'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
