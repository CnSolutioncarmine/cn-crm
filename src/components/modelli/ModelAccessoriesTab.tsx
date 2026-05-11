import { useState } from "react";
import {
  useModelAccessories,
  useCreateModelAccessory,
  useUpdateModelAccessory,
  useCopyAccessoriesToModels,
  ModelAccessory,
  ModelAccessoryInsert,
} from "@/hooks/useModelAccessories";
import { useMachineModels } from "@/hooks/useMachineModels";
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
  Select, SelectContent, SelectItem, SelectGroup, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Edit2, Package, Eye, EyeOff, Copy, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { ACCESSORY_CATEGORIES, ACCESSORY_CATEGORY_GROUPS, getAccessoryCategoryLabel, getAccessoryCategoriesByGroup } from "@/lib/modelCategories";

interface Props {
  modelId: string;
  companyId: string;
}

const emptyForm = {
  code: "",
  description: "",
  brand: "",
  category: "other",
  purchase_price: "",
  list_price: "",
  notes: "",
};

export function ModelAccessoriesTab({ modelId, companyId }: Props) {
  const [showInactive, setShowInactive] = useState(false);
  const { data: accessories = [], isLoading } = useModelAccessories(modelId, showInactive);
  const createMutation = useCreateModelAccessory();
  const updateMutation = useUpdateModelAccessory();
  const copyMutation = useCopyAccessoriesToModels();
  const isMobile = useIsMobile();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  // Copy dialog state
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [copySearch, setCopySearch] = useState("");
  const { data: allModels = [] } = useMachineModels();

  const otherModels = allModels.filter(m => m.id !== modelId && m.is_active);
  const filteredCopyModels = otherModels.filter(m => {
    const q = copySearch.toLowerCase();
    return !q || m.brand.toLowerCase().includes(q) || m.model.toLowerCase().includes(q);
  });

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (acc: ModelAccessory) => {
    setEditingId(acc.id);
    setForm({
      code: acc.code,
      description: acc.description || "",
      brand: acc.brand || "",
      category: acc.category,
      purchase_price: acc.purchase_price?.toString() || "",
      list_price: acc.list_price?.toString() || "",
      notes: acc.notes || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim()) return;

    const payload: ModelAccessoryInsert = {
      model_id: modelId,
      company_id: companyId,
      code: form.code.trim(),
      description: form.description || null,
      brand: form.brand || null,
      category: form.category,
      purchase_price: form.purchase_price ? parseFloat(form.purchase_price) : null,
      list_price: form.list_price ? parseFloat(form.list_price) : null,
      notes: form.notes || null,
    };

    if (editingId) {
      await updateMutation.mutateAsync({ id: editingId, ...payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
    setDialogOpen(false);
  };

  const toggleActive = async (acc: ModelAccessory) => {
    await updateMutation.mutateAsync({ id: acc.id, is_active: !acc.is_active });
  };

  const handleCopy = async () => {
    if (selectedTargets.length === 0) return;
    await copyMutation.mutateAsync({
      accessories: activeAccessories,
      targetModelIds: selectedTargets,
      companyId,
    });
    setCopyDialogOpen(false);
    setSelectedTargets([]);
    setCopySearch("");
  };

  const toggleTarget = (id: string) => {
    setSelectedTargets(prev =>
      prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
    );
  };

  const activeAccessories = accessories.filter(a => a.is_active);
  const inactiveAccessories = accessories.filter(a => !a.is_active);

  if (isLoading) return <Skeleton className="h-48" />;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3 gap-2 flex-wrap">
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <Package className="h-4 w-4" /> Catalogo Optional ({activeAccessories.length})
          </CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => setShowInactive(!showInactive)}>
              {showInactive ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
              {showInactive ? "Nascondi inattivi" : "Mostra inattivi"}
            </Button>
            {activeAccessories.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setSelectedTargets([]); setCopySearch(""); setCopyDialogOpen(true); }}
              >
                <Copy className="h-4 w-4 mr-1" /> Copia a modello
              </Button>
            )}
            <Button size="sm" onClick={openAdd}>
              <Plus className="h-4 w-4 mr-1" /> Aggiungi
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {activeAccessories.length === 0 && !showInactive ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nessun optional definito per questo modello
            </p>
          ) : isMobile ? (
            <div className="space-y-3">
              {activeAccessories.map(acc => (
                <Card key={acc.id}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm font-mono">{acc.code}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(acc)}>
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground">{acc.description || "-"}</p>
                    <div className="flex gap-2 mt-2 flex-wrap">
                      <Badge variant="outline" className="text-xs">{getAccessoryCategoryLabel(acc.category)}</Badge>
                      {acc.brand && <Badge variant="secondary" className="text-xs">{acc.brand}</Badge>}
                      {acc.list_price != null && (
                        <span className="text-xs text-muted-foreground">€{acc.list_price.toFixed(2)}</span>
                      )}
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
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Prezzo Acquisto + IVA</TableHead>
                  <TableHead className="text-right">Prezzo Listino + IVA</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="w-20"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeAccessories.map(acc => (
                  <TableRow key={acc.id}>
                    <TableCell className="font-mono text-sm">{acc.code}</TableCell>
                    <TableCell>{acc.description || "-"}</TableCell>
                    <TableCell>{acc.brand || "-"}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{getAccessoryCategoryLabel(acc.category)}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {acc.purchase_price != null ? `€${acc.purchase_price.toFixed(2)}` : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      {acc.list_price != null ? `€${acc.list_price.toFixed(2)}` : "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="default">Attivo</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(acc)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => toggleActive(acc)}>
                          <EyeOff className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {showInactive && inactiveAccessories.map(acc => (
                  <TableRow key={acc.id} className="opacity-50">
                    <TableCell className="font-mono text-sm">{acc.code}</TableCell>
                    <TableCell>{acc.description || "-"}</TableCell>
                    <TableCell>{acc.brand || "-"}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{getAccessoryCategoryLabel(acc.category)}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {acc.purchase_price != null ? `€${acc.purchase_price.toFixed(2)}` : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      {acc.list_price != null ? `€${acc.list_price.toFixed(2)}` : "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">Inattivo</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(acc)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => toggleActive(acc)}>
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
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifica Optional" : "Aggiungi Optional al Catalogo"}</DialogTitle>
            <DialogDescription>
              {editingId
                ? "Modifica i dati dell'optional nel catalogo del modello."
                : "Inserisci un nuovo optional disponibile per questo modello."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Codice *</Label>
                <Input
                  value={form.code}
                  onChange={e => setForm({ ...form, code: e.target.value })}
                  placeholder="es. LT6505"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Marca</Label>
                <Input
                  value={form.brand}
                  onChange={e => setForm({ ...form, brand: e.target.value })}
                  placeholder="es. Brother"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Input
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="es. Cassetto aggiuntivo 520 fogli"
              />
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
            <div className="grid grid-cols-2 gap-4">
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
                <Label>Prezzo Listino (€ + IVA)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.list_price}
                  onChange={e => setForm({ ...form, list_price: e.target.value })}
                />
              </div>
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

      {/* Copy to Models Dialog */}
      <Dialog open={copyDialogOpen} onOpenChange={setCopyDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Copia Optional ad altri Modelli</DialogTitle>
            <DialogDescription>
              {activeAccessories.length} optional attivi verranno copiati nei modelli selezionati.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cerca modello..."
                value={copySearch}
                onChange={e => setCopySearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <ScrollArea className="h-[300px] border rounded-md p-2">
              {filteredCopyModels.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Nessun modello trovato</p>
              ) : (
                <div className="space-y-1">
                  {filteredCopyModels.map(m => (
                    <label
                      key={m.id}
                      className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer"
                    >
                      <Checkbox
                        checked={selectedTargets.includes(m.id)}
                        onCheckedChange={() => toggleTarget(m.id)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{m.brand} {m.model}</p>
                        {m.machine_category && (
                          <span className="text-xs text-muted-foreground">{m.machine_category}</span>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </ScrollArea>
            {selectedTargets.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {selectedTargets.length} modell{selectedTargets.length === 1 ? "o" : "i"} selezionat{selectedTargets.length === 1 ? "o" : "i"}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCopyDialogOpen(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleCopy}
              disabled={selectedTargets.length === 0 || copyMutation.isPending}
            >
              <Copy className="h-4 w-4 mr-1" />
              {copyMutation.isPending ? "Copia in corso..." : `Copia a ${selectedTargets.length || "..."} modelli`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
