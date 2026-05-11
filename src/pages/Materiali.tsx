import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "react-router-dom";
import { PMKitTabs } from "@/components/materiali/PMKitManager";
import { ModelKitMappingTabs } from "@/components/materiali/ModelKitMappingTabs";
import { useConsumables, useCreateConsumable, useUpdateConsumable, useDeleteConsumable, type Consumable } from "@/hooks/useConsumables";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Plus, 
  Search, 
  Package,
  MoreHorizontal,
  Trash2,
  Edit,
  Loader2,
  Boxes,
  Printer,
  AlertTriangle
} from "lucide-react";
import { toast } from "sonner";

import { type ConsumableType } from "@/hooks/useConsumables";

const consumableTypeLabels: Record<ConsumableType, string> = {
  toner: "Toner",
  tamburo: "Tamburo",
  vaschetta: "Vaschetta",
  fusore: "Fusore",
  rullo: "Rullo",
  altro: "Altro"
};

interface ConsumableFormData {
  name: string;
  sku: string;
  consumable_type: ConsumableType;
  color: string;
  quantity: number;
  min_quantity: number;
  max_quantity: number;
  purchase_cost: number;
  sale_price: number;
  supplier: string;
  compatible_brands: string[];
  compatible_models: string[];
  notes: string;
}

const defaultFormData: ConsumableFormData = {
  name: "",
  sku: "",
  consumable_type: "toner" as ConsumableType,
  color: "",
  quantity: 0,
  min_quantity: 0,
  max_quantity: 100,
  purchase_cost: 0,
  sale_price: 0,
  supplier: "",
  compatible_brands: [],
  compatible_models: [],
  notes: "",
};

export default function Materiali() {
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || "consumabili";
  
  const [searchTerm, setSearchTerm] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Consumable | null>(null);
  const [formData, setFormData] = useState<ConsumableFormData>(defaultFormData);

  const { data: consumables = [], isLoading } = useConsumables();
  const createConsumable = useCreateConsumable();
  const updateConsumable = useUpdateConsumable();
  const deleteConsumable = useDeleteConsumable();

  const filteredConsumables = consumables.filter((item) => {
    const matchesSearch = 
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.supplier?.toLowerCase() || "").includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const lowStockItems = consumables.filter(c => c.quantity <= (c.min_quantity || 0));

  const handleEdit = (item: Consumable) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      sku: item.sku,
      consumable_type: item.consumable_type as ConsumableType,
      color: item.color || "",
      quantity: item.quantity,
      min_quantity: item.min_quantity || 0,
      max_quantity: item.max_quantity || 100,
      purchase_cost: item.purchase_cost || 0,
      sale_price: item.sale_price || 0,
      supplier: item.supplier || "",
      compatible_brands: item.compatible_brands || [],
      compatible_models: item.compatible_models || [],
      notes: item.notes || "",
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await updateConsumable.mutateAsync({ id: editingItem.id, ...formData });
        toast.success("Materiale aggiornato");
      } else {
        await createConsumable.mutateAsync(formData);
        toast.success("Materiale creato");
      }
      handleCloseForm();
    } catch (error) {
      toast.error("Errore nel salvataggio");
    }
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingItem(null);
    setFormData(defaultFormData);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questo materiale?")) {
      try {
        await deleteConsumable.mutateAsync(id);
        toast.success("Materiale eliminato");
      } catch (error) {
        toast.error("Errore nell'eliminazione");
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Materiali Assistenza</h1>
        <p className="text-muted-foreground">Gestione consumabili, ricambi e PM-KIT</p>
      </div>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-md">
          <TabsTrigger value="consumabili">Consumabili</TabsTrigger>
          <TabsTrigger value="pmkit">PM-KIT</TabsTrigger>
          <TabsTrigger value="mapping">Associazioni</TabsTrigger>
        </TabsList>

        {/* Tab Consumabili */}
        <TabsContent value="consumabili" className="mt-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 flex-1">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-primary" />
                    <span className="text-sm text-muted-foreground">Totale</span>
                  </div>
                  <p className="text-2xl font-bold mt-1">{consumables.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-blue-500" />
                    <span className="text-sm text-muted-foreground">Toner</span>
                  </div>
                  <p className="text-2xl font-bold mt-1">{consumables.filter(c => c.consumable_type === 'toner').length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <Printer className="w-4 h-4 text-green-500" />
                    <span className="text-sm text-muted-foreground">Fusori</span>
                  </div>
                  <p className="text-2xl font-bold mt-1">{consumables.filter(c => c.consumable_type === 'fusore').length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-orange-500" />
                    <span className="text-sm text-muted-foreground">Sottoscorta</span>
                  </div>
                  <p className="text-2xl font-bold mt-1">{lowStockItems.length}</p>
                </CardContent>
              </Card>
            </div>
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Nuovo
            </Button>
          </div>

          <Card>
            <CardContent className="pt-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Cerca per nome, SKU o fornitore..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Elenco Consumabili</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="overflow-x-auto"><Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Quantità</TableHead>
                      <TableHead>Costo</TableHead>
                      <TableHead>Fornitore</TableHead>
                      <TableHead className="text-right">Azioni</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredConsumables.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                          Nessun materiale trovato
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredConsumables.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell>{item.sku}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {consumableTypeLabels[item.consumable_type as ConsumableType] || item.consumable_type}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className={item.quantity <= (item.min_quantity || 0) ? "text-destructive font-medium" : ""}>
                              {item.quantity}
                            </span>
                          </TableCell>
                          <TableCell>€{(item.purchase_cost || 0).toFixed(2)}</TableCell>
                          <TableCell>{item.supplier || "-"}</TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleEdit(item)}>
                                  <Edit className="w-4 h-4 mr-2" />
                                  Modifica
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  onClick={() => handleDelete(item.id)}
                                  className="text-destructive"
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Elimina
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table></div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab PM-KIT */}
        <TabsContent value="pmkit" className="mt-6">
          <PMKitTabs />
        </TabsContent>

        {/* Tab Associazioni */}
        <TabsContent value="mapping" className="mt-6">
          <ModelKitMappingTabs />
        </TabsContent>
      </Tabs>

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={(open) => !open && handleCloseForm()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Modifica Materiale" : "Nuovo Materiale"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Es. Toner TN-514K"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>SKU *</Label>
                <Input
                  value={formData.sku}
                  onChange={(e) => setFormData(prev => ({ ...prev, sku: e.target.value }))}
                  placeholder="Es. TN514K"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select 
                  value={formData.consumable_type} 
                  onValueChange={(v: ConsumableType) => setFormData(prev => ({ ...prev, consumable_type: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(consumableTypeLabels).map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Colore</Label>
                <Input
                  value={formData.color}
                  onChange={(e) => setFormData(prev => ({ ...prev, color: e.target.value }))}
                  placeholder="Es. Nero, Ciano, etc."
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Quantità</Label>
                <Input
                  type="number"
                  value={formData.quantity}
                  onChange={(e) => setFormData(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Scorta Minima</Label>
                <Input
                  type="number"
                  value={formData.min_quantity}
                  onChange={(e) => setFormData(prev => ({ ...prev, min_quantity: parseInt(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Scorta Massima</Label>
                <Input
                  type="number"
                  value={formData.max_quantity}
                  onChange={(e) => setFormData(prev => ({ ...prev, max_quantity: parseInt(e.target.value) || 0 }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Costo Acquisto (€ + IVA)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.purchase_cost}
                  onChange={(e) => setFormData(prev => ({ ...prev, purchase_cost: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Prezzo Vendita (€ + IVA)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.sale_price}
                  onChange={(e) => setFormData(prev => ({ ...prev, sale_price: parseFloat(e.target.value) || 0 }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Fornitore</Label>
              <Input
                value={formData.supplier}
                onChange={(e) => setFormData(prev => ({ ...prev, supplier: e.target.value }))}
                placeholder="Es. Konica Minolta Italia"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseForm}>
                Annulla
              </Button>
              <Button type="submit" disabled={createConsumable.isPending || updateConsumable.isPending}>
                {(createConsumable.isPending || updateConsumable.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {editingItem ? "Salva Modifiche" : "Crea Materiale"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
