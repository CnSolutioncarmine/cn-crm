import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Pencil, Trash2, Wrench, Printer, Truck, Shield, Monitor, Package, Settings2 } from "lucide-react";
import {
  useAllQuoteIncludedServices,
  useCreateQuoteService,
  useUpdateQuoteService,
  useDeleteQuoteService,
  type QuoteIncludedService,
} from "@/hooks/useQuoteIncludedServices";

const ICON_OPTIONS = [
  { value: "wrench", label: "Assistenza", icon: Wrench },
  { value: "toner", label: "Toner", icon: Printer },
  { value: "parts", label: "Ricambi", icon: Settings2 },
  { value: "truck", label: "Trasporto", icon: Truck },
  { value: "shield", label: "Garanzia", icon: Shield },
  { value: "monitor", label: "Software", icon: Monitor },
  { value: "package", label: "Pacchetto", icon: Package },
];

const APPLIES_TO_OPTIONS = [
  { value: "noleggio", label: "Solo Noleggio" },
  { value: "vendita", label: "Solo Vendita" },
  { value: "entrambi", label: "Entrambi" },
];

const DEVICE_TYPE_OPTIONS = [
  { value: "printing", label: "Stampanti / Multifunzioni" },
  { value: "computing", label: "Computer / Informatica" },
  { value: "networking", label: "Server & Networking" },
  { value: "other", label: "Altro" },
];

function getIconComponent(iconType: string) {
  const found = ICON_OPTIONS.find(i => i.value === iconType);
  return found ? found.icon : Wrench;
}

function getDeviceTypeLabels(deviceTypes: string[] | null): string {
  if (!deviceTypes || deviceTypes.length === 0) return "Tutte le categorie";
  return deviceTypes.map(dt => DEVICE_TYPE_OPTIONS.find(o => o.value === dt)?.label || dt).join(", ");
}

export default function QuoteServicesSettings() {
  const { data: services, isLoading } = useAllQuoteIncludedServices();
  const createService = useCreateQuoteService();
  const updateService = useUpdateQuoteService();
  const deleteService = useDeleteQuoteService();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<QuoteIncludedService | null>(null);
  const [form, setForm] = useState({
    name: "",
    icon_type: "wrench",
    applies_to: "entrambi" as string,
    default_included: true,
    default_included_categories: [] as string[],
    sort_order: 0,
    device_types: [] as string[],
  });

  const openNew = () => {
    setEditing(null);
    setForm({ name: "", icon_type: "wrench", applies_to: "entrambi", default_included: true, default_included_categories: [], sort_order: (services?.length || 0) + 1, device_types: [] });
    setDialogOpen(true);
  };

  const openEdit = (svc: QuoteIncludedService) => {
    setEditing(svc);
    setForm({
      name: svc.name,
      icon_type: svc.icon_type,
      applies_to: svc.applies_to,
      default_included: svc.default_included,
      default_included_categories: svc.default_included_categories || [],
      sort_order: svc.sort_order,
      device_types: svc.device_types || [],
    });
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!form.name.trim()) return;
    const payload = {
      name: form.name,
      icon_type: form.icon_type,
      applies_to: form.applies_to as any,
      default_included: form.default_included_categories.length > 0,
      default_included_categories: form.default_included_categories.length > 0 ? form.default_included_categories : null,
      sort_order: form.sort_order,
      device_types: form.device_types.length > 0 ? form.device_types : null,
    };
    if (editing) {
      updateService.mutate({ id: editing.id, ...payload });
    } else {
      createService.mutate({ ...payload, is_active: true });
    }
    setDialogOpen(false);
  };

  const handleDelete = (id: string) => {
    if (confirm("Eliminare questo servizio?")) deleteService.mutate(id);
  };

  const handleToggleActive = (svc: QuoteIncludedService) => {
    updateService.mutate({ id: svc.id, is_active: !svc.is_active });
  };

  const toggleDeviceType = (dt: string) => {
    setForm(f => {
      const newTypes = f.device_types.includes(dt)
        ? f.device_types.filter(d => d !== dt)
        : [...f.device_types, dt];
      // Remove from default_included_categories if category is removed
      const newDefaults = f.default_included_categories.filter(d => newTypes.length === 0 || newTypes.includes(d));
      return { ...f, device_types: newTypes, default_included_categories: newDefaults };
    });
  };

  const toggleDefaultCategory = (dt: string) => {
    setForm(f => ({
      ...f,
      default_included_categories: f.default_included_categories.includes(dt)
        ? f.default_included_categories.filter(d => d !== dt)
        : [...f.default_included_categories, dt],
    }));
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-lg font-semibold">Servizi Inclusi Preventivi</CardTitle>
        <Button size="sm" onClick={openNew}><Plus className="w-4 h-4 mr-1" />Nuovo Servizio</Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-muted-foreground text-sm">Caricamento...</p>
        ) : !services?.length ? (
          <p className="text-muted-foreground text-sm">Nessun servizio configurato. Aggiungi il primo servizio.</p>
        ) : (
          <div className="space-y-2">
            {services.map(svc => {
              const IconComp = getIconComponent(svc.icon_type);
              return (
                <div key={svc.id} className={`flex items-center justify-between border rounded-lg p-3 ${!svc.is_active ? 'opacity-50' : ''}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <IconComp className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{svc.name}</p>
                      <div className="flex gap-1.5 mt-0.5 flex-wrap">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          {APPLIES_TO_OPTIONS.find(a => a.value === svc.applies_to)?.label || svc.applies_to}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          {getDeviceTypeLabels(svc.device_types)}
                        </Badge>
                        {(svc.default_included_categories && svc.default_included_categories.length > 0) && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                            Default: {(svc.default_included_categories || []).map(c => DEVICE_TYPE_OPTIONS.find(o => o.value === c)?.label || c).join(", ")}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={svc.is_active} onCheckedChange={() => handleToggleActive(svc)} />
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(svc)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(svc.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editing ? "Modifica Servizio" : "Nuovo Servizio"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Nome servizio</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Es. Assistenza tecnica" />
              </div>
              <div>
                <Label>Icona</Label>
                <Select value={form.icon_type} onValueChange={v => setForm(f => ({ ...f, icon_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ICON_OPTIONS.map(o => (
                      <SelectItem key={o.value} value={o.value}>
                        <span className="flex items-center gap-2"><o.icon className="w-4 h-4" />{o.label}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Applica a</Label>
                <Select value={form.applies_to} onValueChange={v => setForm(f => ({ ...f, applies_to: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {APPLIES_TO_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-2 block">Categorie modello</Label>
                <p className="text-xs text-muted-foreground mb-2">Lascia vuoto per applicare a tutte le categorie</p>
                <div className="grid grid-cols-2 gap-2">
                  {DEVICE_TYPE_OPTIONS.map(dt => (
                    <label key={dt.value} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={form.device_types.includes(dt.value)}
                        onCheckedChange={() => toggleDeviceType(dt.value)}
                      />
                      {dt.label}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <Label className="mb-2 block">Incluso per default (per categoria)</Label>
                <p className="text-xs text-muted-foreground mb-2">Seleziona le categorie per cui il servizio è incluso di default</p>
                <div className="grid grid-cols-2 gap-2">
                  {(form.device_types.length > 0 ? DEVICE_TYPE_OPTIONS.filter(dt => form.device_types.includes(dt.value)) : DEVICE_TYPE_OPTIONS).map(dt => (
                    <label key={dt.value} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={(form.default_included_categories || []).includes(dt.value)}
                        onCheckedChange={() => toggleDefaultCategory(dt.value)}
                      />
                      {dt.label}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <Label>Ordine</Label>
                <Input type="number" value={form.sort_order} onChange={e => setForm(f => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
              <Button onClick={handleSave} disabled={!form.name.trim()}>{editing ? "Salva" : "Crea"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
