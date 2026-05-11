import { useState } from "react";
import {
  useModelSoftware,
  useCreateModelSoftware,
  useUpdateModelSoftware,
  ModelSoftware,
  ModelSoftwareInsert,
} from "@/hooks/useModelSoftware";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Edit2, Eye, EyeOff, Monitor, KeyRound, CalendarClock, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { getAccessoryCategoryLabel, ACCESSORY_CATEGORY_COLORS } from "@/lib/modelCategories";
import { format, isPast, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";

const SOFTWARE_CATEGORIES = [
  { value: "antivirus", label: "Antivirus" },
  { value: "office_suite", label: "Office Suite" },
  { value: "pdf_graphics", label: "PDF/Grafica" },
  { value: "os", label: "Sistema Operativo" },
  { value: "gestionale", label: "Gestionale" },
  { value: "software_other", label: "Altro Software" },
];

const LICENSE_TYPES = [
  { value: "perpetual", label: "Perpetua" },
  { value: "subscription", label: "Abbonamento" },
  { value: "oem", label: "OEM" },
  { value: "trial", label: "Trial" },
  { value: "open_source", label: "Open Source" },
];

interface Props {
  modelId: string;
  companyId: string;
}

const emptyForm = {
  category: "software_other",
  name: "",
  vendor: "",
  version: "",
  license_type: "",
  license_key: "",
  license_expiry: "",
  seats: "",
  purchase_price: "",
  annual_cost: "",
  notes: "",
};

function ExpiryBadge({ date }: { date: string | null }) {
  if (!date) return null;
  const d = new Date(date);
  const days = differenceInDays(d, new Date());
  if (isPast(d)) {
    return <Badge variant="destructive" className="text-xs gap-1"><AlertTriangle className="h-3 w-3" /> Scaduta</Badge>;
  }
  if (days <= 30) {
    return <Badge className="text-xs bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300 gap-1"><CalendarClock className="h-3 w-3" /> {days}gg</Badge>;
  }
  return <span className="text-xs text-muted-foreground">{format(d, "dd/MM/yyyy")}</span>;
}

export function ModelSoftwareTab({ modelId, companyId }: Props) {
  const [showInactive, setShowInactive] = useState(false);
  const { data: software = [], isLoading } = useModelSoftware(modelId, showInactive);
  const createMutation = useCreateModelSoftware();
  const updateMutation = useUpdateModelSoftware();
  const isMobile = useIsMobile();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const activeSoftware = software.filter(s => s.is_active);
  const inactiveSoftware = software.filter(s => !s.is_active);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (sw: ModelSoftware) => {
    setEditingId(sw.id);
    setForm({
      category: sw.category,
      name: sw.name,
      vendor: sw.vendor || "",
      version: sw.version || "",
      license_type: sw.license_type || "",
      license_key: sw.license_key || "",
      license_expiry: sw.license_expiry || "",
      seats: sw.seats?.toString() || "",
      purchase_price: sw.purchase_price?.toString() || "",
      annual_cost: sw.annual_cost?.toString() || "",
      notes: sw.notes || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const payload: ModelSoftwareInsert = {
      model_id: modelId,
      company_id: companyId,
      category: form.category,
      name: form.name.trim(),
      vendor: form.vendor || null,
      version: form.version || null,
      license_type: form.license_type || null,
      license_key: form.license_key || null,
      license_expiry: form.license_expiry || null,
      seats: form.seats ? parseInt(form.seats) : null,
      purchase_price: form.purchase_price ? parseFloat(form.purchase_price) : null,
      annual_cost: form.annual_cost ? parseFloat(form.annual_cost) : null,
      notes: form.notes || null,
    };

    if (editingId) {
      await updateMutation.mutateAsync({ id: editingId, ...payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
    setDialogOpen(false);
  };

  const toggleActive = async (sw: ModelSoftware) => {
    await updateMutation.mutateAsync({ id: sw.id, is_active: !sw.is_active });
  };

  if (isLoading) return <Skeleton className="h-48" />;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3 gap-2 flex-wrap">
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <Monitor className="h-4 w-4" /> Catalogo Software ({activeSoftware.length})
          </CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => setShowInactive(!showInactive)}>
              {showInactive ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
              {showInactive ? "Nascondi inattivi" : "Mostra inattivi"}
            </Button>
            <Button size="sm" onClick={openAdd}>
              <Plus className="h-4 w-4 mr-1" /> Aggiungi Software
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {activeSoftware.length === 0 && !showInactive ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nessun software definito per questo modello
            </p>
          ) : isMobile ? (
            <div className="space-y-3">
              {activeSoftware.map(sw => (
                <Card key={sw.id}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm">{sw.name}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(sw)}>
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {sw.vendor && <p className="text-xs text-muted-foreground">{sw.vendor} {sw.version && `v${sw.version}`}</p>}
                    <div className="flex gap-2 mt-2 flex-wrap items-center">
                      <Badge className={`text-xs ${ACCESSORY_CATEGORY_COLORS[sw.category] || ""}`}>
                        {getAccessoryCategoryLabel(sw.category)}
                      </Badge>
                      {sw.license_type && (
                        <Badge variant="outline" className="text-xs gap-1">
                          <KeyRound className="h-3 w-3" />
                          {LICENSE_TYPES.find(l => l.value === sw.license_type)?.label || sw.license_type}
                        </Badge>
                      )}
                      <ExpiryBadge date={sw.license_expiry} />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Software</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Tipo Licenza</TableHead>
                  <TableHead>Licenza</TableHead>
                  <TableHead>Scadenza</TableHead>
                  <TableHead className="text-right">Postazioni</TableHead>
                  <TableHead className="text-right">Costo Annuo</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="w-20"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeSoftware.map(sw => (
                  <TableRow key={sw.id}>
                    <TableCell>
                      <div>
                        <span className="font-medium">{sw.name}</span>
                        {sw.version && <span className="text-xs text-muted-foreground ml-1">v{sw.version}</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-xs ${ACCESSORY_CATEGORY_COLORS[sw.category] || ""}`}>
                        {getAccessoryCategoryLabel(sw.category)}
                      </Badge>
                    </TableCell>
                    <TableCell>{sw.vendor || "-"}</TableCell>
                    <TableCell>
                      {sw.license_type ? (
                        <Badge variant="outline" className="text-xs">
                          {LICENSE_TYPES.find(l => l.value === sw.license_type)?.label || sw.license_type}
                        </Badge>
                      ) : "-"}
                    </TableCell>
                    <TableCell className="font-mono text-xs max-w-[120px] truncate" title={sw.license_key || ""}>
                      {sw.license_key || "-"}
                    </TableCell>
                    <TableCell>
                      <ExpiryBadge date={sw.license_expiry} />
                      {!sw.license_expiry && "-"}
                    </TableCell>
                    <TableCell className="text-right">{sw.seats ?? "-"}</TableCell>
                    <TableCell className="text-right">
                      {sw.annual_cost != null ? `€${sw.annual_cost.toFixed(2)}` : "-"}
                    </TableCell>
                    <TableCell><Badge variant="default">Attivo</Badge></TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(sw)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => toggleActive(sw)}>
                          <EyeOff className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {showInactive && inactiveSoftware.map(sw => (
                  <TableRow key={sw.id} className="opacity-50">
                    <TableCell>
                      <span className="font-medium">{sw.name}</span>
                      {sw.version && <span className="text-xs text-muted-foreground ml-1">v{sw.version}</span>}
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-xs ${ACCESSORY_CATEGORY_COLORS[sw.category] || ""}`}>
                        {getAccessoryCategoryLabel(sw.category)}
                      </Badge>
                    </TableCell>
                    <TableCell>{sw.vendor || "-"}</TableCell>
                    <TableCell>-</TableCell>
                    <TableCell>-</TableCell>
                    <TableCell>-</TableCell>
                    <TableCell className="text-right">-</TableCell>
                    <TableCell className="text-right">-</TableCell>
                    <TableCell><Badge variant="secondary">Inattivo</Badge></TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(sw)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => toggleActive(sw)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifica Software" : "Aggiungi Software al Catalogo"}</DialogTitle>
            <DialogDescription>
              {editingId
                ? "Modifica i dati del software."
                : "Inserisci un nuovo software disponibile per questo modello."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome Software *</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="es. Microsoft 365, Kaspersky"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SOFTWARE_CATEGORIES.map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Vendor</Label>
                <Input
                  value={form.vendor}
                  onChange={e => setForm({ ...form, vendor: e.target.value })}
                  placeholder="es. Microsoft, Adobe"
                />
              </div>
              <div className="space-y-2">
                <Label>Versione</Label>
                <Input
                  value={form.version}
                  onChange={e => setForm({ ...form, version: e.target.value })}
                  placeholder="es. 2024, 21H2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo Licenza</Label>
                <Select value={form.license_type || "none"} onValueChange={v => setForm({ ...form, license_type: v === "none" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="Seleziona..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Nessuno —</SelectItem>
                    {LICENSE_TYPES.map(lt => (
                      <SelectItem key={lt.value} value={lt.value}>{lt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>N. Postazioni</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.seats}
                  onChange={e => setForm({ ...form, seats: e.target.value })}
                  placeholder="es. 5"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5" /> Chiave di Licenza</Label>
              <Input
                value={form.license_key}
                onChange={e => setForm({ ...form, license_key: e.target.value })}
                placeholder="es. XXXXX-XXXXX-XXXXX-XXXXX"
                className="font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" /> Scadenza Licenza</Label>
                <Input
                  type="date"
                  value={form.license_expiry}
                  onChange={e => setForm({ ...form, license_expiry: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Costo Annuo (€)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.annual_cost}
                  onChange={e => setForm({ ...form, annual_cost: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Prezzo Acquisto (€ + IVA)</Label>
              <Input
                type="number"
                step="0.01"
                value={form.purchase_price}
                onChange={e => setForm({ ...form, purchase_price: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Note</Label>
              <Textarea
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
                rows={2}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingId ? "Salva" : "Aggiungi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
