import { useState } from "react";
import { useMachineAccessories, useCreateMachineAccessory, useUpdateMachineAccessory, MachineAccessory, MachineAccessoryInsert } from "@/hooks/useMachineAccessories";
import { useModelAccessories, ModelAccessory } from "@/hooks/useModelAccessories";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectGroup, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit2, Trash2, Package, BookOpen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { ACCESSORY_CATEGORIES, ACCESSORY_CATEGORY_GROUPS, getAccessoryCategoryLabel, getAccessoryCategoriesByGroup } from "@/lib/modelCategories";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
  attivo: { label: "Attivo", variant: "default" },
  rimosso: { label: "Rimosso", variant: "secondary" },
  guasto: { label: "Guasto", variant: "destructive" },
};

interface Props {
  machineId: string;
  companyId: string;
  modelId?: string | null;
}

const emptyForm = {
  code: "",
  description: "",
  brand: "",
  serial_number: "",
  category: "other",
  purchase_cost: "",
  installation_date: "",
  notes: "",
  model_accessory_id: "",
};

export function MachineAccessoriesTab({ machineId, companyId, modelId }: Props) {
  const { data: accessories = [], isLoading } = useMachineAccessories(machineId, true);
  const { data: catalogAccessories = [] } = useModelAccessories(modelId);
  const createMutation = useCreateMachineAccessory();
  const updateMutation = useUpdateMachineAccessory();
  const isMobile = useIsMobile();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (acc: MachineAccessory) => {
    setEditingId(acc.id);
    setForm({
      code: acc.code || "",
      description: acc.description || "",
      brand: acc.brand || "",
      serial_number: acc.serial_number || "",
      category: acc.category,
      purchase_cost: acc.purchase_cost?.toString() || "",
      installation_date: acc.installation_date || "",
      notes: acc.notes || "",
      model_accessory_id: "",
    });
    setDialogOpen(true);
  };

  const handleCatalogSelect = (catalogId: string) => {
    if (catalogId === "manual") {
      setForm({ ...emptyForm, model_accessory_id: "" });
      return;
    }
    const catalogItem = catalogAccessories.find(c => c.id === catalogId);
    if (catalogItem) {
      setForm({
        code: catalogItem.code,
        description: catalogItem.description || "",
        brand: catalogItem.brand || "",
        serial_number: "",
        category: catalogItem.category,
        purchase_cost: catalogItem.purchase_price?.toString() || "",
        installation_date: "",
        notes: "",
        model_accessory_id: catalogItem.id,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: any = {
      machine_id: machineId,
      company_id: companyId,
      code: form.code || null,
      description: form.description || null,
      brand: form.brand || null,
      serial_number: form.serial_number || null,
      category: form.category,
      purchase_cost: form.purchase_cost ? parseFloat(form.purchase_cost) : null,
      installation_date: form.installation_date || null,
      notes: form.notes || null,
      model_accessory_id: form.model_accessory_id || null,
    };

    if (editingId) {
      await updateMutation.mutateAsync({ id: editingId, ...payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
    setDialogOpen(false);
  };

  const handleRemove = async (acc: MachineAccessory) => {
    if (!confirm("Rimuovere questo optional?")) return;
    await updateMutation.mutateAsync({ id: acc.id, status: "rimosso" });
  };

  const activeAccessories = accessories.filter(a => a.status !== "rimosso");
  const removedAccessories = accessories.filter(a => a.status === "rimosso");

  if (isLoading) return <Skeleton className="h-48" />;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <Package className="h-4 w-4" /> Optional Installati ({activeAccessories.length})
          </CardTitle>
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4 mr-1" /> Aggiungi
          </Button>
        </CardHeader>
        <CardContent>
          {activeAccessories.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nessun optional installato</p>
          ) : isMobile ? (
            <div className="space-y-3">
              {activeAccessories.map(acc => (
                <Card key={acc.id}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm">{acc.code || "-"}</span>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(acc)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleRemove(acc)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">{acc.description || "-"}</p>
                    <div className="flex gap-2 mt-2 flex-wrap">
                      <Badge variant="outline" className="text-xs">{getAccessoryCategoryLabel(acc.category)}</Badge>
                      {acc.brand && <Badge variant="secondary" className="text-xs">{acc.brand}</Badge>}
                      {acc.serial_number && <span className="text-xs font-mono text-muted-foreground">S/N: {acc.serial_number}</span>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Codice</TableHead>
                  <TableHead>Descrizione</TableHead>
                  <TableHead>Marca</TableHead>
                  <TableHead>Matricola</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="w-20"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeAccessories.map(acc => {
                  const st = statusConfig[acc.status] || statusConfig.attivo;
                  return (
                    <TableRow key={acc.id}>
                      <TableCell className="font-mono text-sm">{acc.code || "-"}</TableCell>
                      <TableCell>{acc.description || "-"}</TableCell>
                      <TableCell>{acc.brand || "-"}</TableCell>
                      <TableCell className="font-mono text-xs">{acc.serial_number || "-"}</TableCell>
                      <TableCell><Badge variant="outline">{getAccessoryCategoryLabel(acc.category)}</Badge></TableCell>
                      <TableCell><Badge variant={st.variant}>{st.label}</Badge></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(acc)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleRemove(acc)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {removedAccessories.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-muted-foreground">Optional Rimossi ({removedAccessories.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {removedAccessories.map(acc => (
                <div key={acc.id} className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>{acc.code} - {acc.description}</span>
                  <Badge variant="secondary">Rimosso</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifica Optional" : "Aggiungi Optional"}</DialogTitle>
            <DialogDescription>
              {editingId ? "Modifica i dati dell'optional." : "Inserisci i dati del nuovo optional da associare alla macchina."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Catalog selector - only when adding and catalog exists */}
            {!editingId && catalogAccessories.length > 0 && (
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  Seleziona da catalogo modello
                </Label>
                <Select
                  value={form.model_accessory_id || "manual"}
                  onValueChange={handleCatalogSelect}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Inserimento manuale" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">✏️ Inserimento manuale</SelectItem>
                    {catalogAccessories.map(cat => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.code} - {cat.description || cat.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Codice</Label>
                <Input value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} placeholder="es. LT6505" />
              </div>
              <div className="space-y-2">
                <Label>Marca</Label>
                <Input value={form.brand} onChange={e => setForm({ ...form, brand: e.target.value })} placeholder="es. Brother" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="es. Cassetto aggiuntivo 520 fogli" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Matricola (opzionale)</Label>
                <Input value={form.serial_number} onChange={e => setForm({ ...form, serial_number: e.target.value })} placeholder="Numero di serie" />
              </div>
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select value={form.category} onValueChange={v => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ACCESSORY_CATEGORY_GROUPS.map(group => (
                      <SelectGroup key={group.value}>
                        <SelectLabel>{group.label}</SelectLabel>
                        {getAccessoryCategoriesByGroup(group.value).map(cat => (
                          <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Costo acquisto (€)</Label>
                <Input type="number" step="0.01" value={form.purchase_cost} onChange={e => setForm({ ...form, purchase_cost: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Data installazione</Label>
                <Input type="date" value={form.installation_date} onChange={e => setForm({ ...form, installation_date: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Note</Label>
              <Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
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
