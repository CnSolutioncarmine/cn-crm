import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
  Plus, 
  Package, 
  Trash2, 
  AlertTriangle,
  Star,
  Search,
  Link2,
  Upload,
  FileSpreadsheet,
  MoreHorizontal,
  FileImage,
  Link,
} from "lucide-react";
import { 
  useModelParts, 
  useAddModelPart, 
  useUpdateModelPart,
  useDeleteModelPart 
} from "@/hooks/useMachineModels";
import { useConsumables } from "@/hooks/useConsumables";
import { useModelPartCompatibilities } from "@/hooks/usePartCompatibility";
import { cn } from "@/lib/utils";
import { PartsImportDialog } from "./PartsImportDialog";
import { ModelExplodedViewsTab } from "./ModelExplodedViewsTab";
import { PartCompatibilityDialog } from "./PartCompatibilityDialog";

const PART_TYPES = [
  { value: "consumable", label: "Consumabile" },
  { value: "spare_part", label: "Parte di Ricambio" },
  { value: "kit", label: "Kit Manutenzione" },
  { value: "accessory", label: "Accessorio" },
];

interface ModelPartsTabProps {
  modelId: string;
  companyId: string;
}

export function ModelPartsTab({ modelId, companyId }: ModelPartsTabProps) {
  const { data: parts, isLoading } = useModelParts(modelId);
  const { data: consumables } = useConsumables();
  const addPart = useAddModelPart();
  const updatePart = useUpdateModelPart();
  const deletePart = useDeleteModelPart();

  const { data: allCompatibilities = [] } = useModelPartCompatibilities(modelId);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [compatPartId, setCompatPartId] = useState<string | null>(null);
  const [compatPartDesc, setCompatPartDesc] = useState("");
  const [searchConsumable, setSearchConsumable] = useState("");
  const [formData, setFormData] = useState({
    part_type: "spare_part",
    part_number: "",
    description: "",
    consumable_id: null as string | null,
    is_critical: false,
    is_frequent: false,
    usage_notes: "",
  });

  // Filter consumables for search
  const filteredConsumables = (consumables || []).filter(c =>
    c.name.toLowerCase().includes(searchConsumable.toLowerCase())
  );

  const handleAdd = async () => {
    await addPart.mutateAsync({
      model_id: modelId,
      company_id: companyId,
      part_type: formData.part_type,
      part_number: formData.part_number || null,
      description: formData.description || null,
      consumable_id: formData.consumable_id,
      is_critical: formData.is_critical,
      is_frequent: formData.is_frequent,
      usage_notes: formData.usage_notes || null,
      ref_no: null,
      specification: null,
      manufacturer_code: null,
      quantity: 1,
      sales_price: null,
      remark: null,
    });

    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      part_type: "spare_part",
      part_number: "",
      description: "",
      consumable_id: null,
      is_critical: false,
      is_frequent: false,
      usage_notes: "",
    });
    setSearchConsumable("");
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Rimuovere questo ricambio dalla Part-List?")) return;
    await deletePart.mutateAsync({ id, modelId });
  };

  const toggleCritical = async (id: string, current: boolean) => {
    await updatePart.mutateAsync({
      id,
      modelId,
      data: { is_critical: !current },
    });
  };

  const toggleFrequent = async (id: string, current: boolean) => {
    await updatePart.mutateAsync({
      id,
      modelId,
      data: { is_frequent: !current },
    });
  };

  const selectConsumable = (consumable: any) => {
    setFormData({
      ...formData,
      consumable_id: consumable.id,
      part_number: consumable.code || "",
      description: consumable.name,
    });
    setSearchConsumable("");
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5" />
            Part-List
          </CardTitle>
          <CardDescription>
            Ricambi compatibili con questo modello
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <MoreHorizontal className="w-4 h-4 mr-2" />
                Altro
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setIsImportDialogOpen(true)}>
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Importa da CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button onClick={() => setIsDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Aggiungi Ricambio
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {parts?.length === 0 ? (
          <div className="text-center py-12">
            <Package className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Part-List vuota</h3>
            <p className="text-muted-foreground mb-4">
              Aggiungi i ricambi compatibili con questo modello
            </p>
            <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Aggiungi Primo Ricambio
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Codice</TableHead>
                <TableHead>Descrizione</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Magazzino</TableHead>
                <TableHead className="text-center">Critico</TableHead>
                <TableHead className="text-center">Frequente</TableHead>
                <TableHead>Compatibilità</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {parts?.map((part) => (
                <TableRow key={part.id}>
                  <TableCell className="font-mono text-sm">
                    {part.part_number || "-"}
                  </TableCell>
                  <TableCell>
                    <div className="max-w-xs">
                      <p className="font-medium truncate">{part.description}</p>
                      {part.usage_notes && (
                        <p className="text-xs text-muted-foreground truncate">
                          {part.usage_notes}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {PART_TYPES.find(t => t.value === part.part_type)?.label || part.part_type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {part.consumable ? (
                      <div className="flex items-center gap-2">
                        <Link2 className="w-3 h-3 text-green-600" />
                        <span className="text-sm">
                          Disp: {part.consumable.quantity}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">Non collegato</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <button
                      onClick={() => toggleCritical(part.id, part.is_critical)}
                      className={cn(
                        "p-1 rounded transition-colors",
                        part.is_critical 
                          ? "text-red-600 bg-red-50 hover:bg-red-100" 
                          : "text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <AlertTriangle className="w-4 h-4" />
                    </button>
                  </TableCell>
                  <TableCell className="text-center">
                    <button
                      onClick={() => toggleFrequent(part.id, part.is_frequent)}
                      className={cn(
                        "p-1 rounded transition-colors",
                        part.is_frequent 
                          ? "text-yellow-600 bg-yellow-50 hover:bg-yellow-100" 
                          : "text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  </TableCell>
                  <TableCell>
                    {(() => {
                      const count = allCompatibilities.filter(c => c.part_id === part.id).length;
                      return (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs gap-1"
                          onClick={() => { setCompatPartId(part.id); setCompatPartDesc(part.description || part.part_number || ""); }}
                        >
                          <Link className="w-3 h-3" />
                          {count > 0 ? `${count} modelli` : "Gestisci"}
                        </Button>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(part.id)}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {/* Legend */}
        {parts && parts.length > 0 && (
          <div className="flex gap-4 mt-4 pt-4 border-t text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              Ricambio Critico
            </span>
            <span className="flex items-center gap-1">
              <Star className="w-4 h-4 text-yellow-600" />
              Uso Frequente
            </span>
            <span className="flex items-center gap-1">
              <Link2 className="w-4 h-4 text-green-600" />
              Collegato a Magazzino
            </span>
          </div>
        )}
      </CardContent>

      {/* Add Part Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        setIsDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Aggiungi Ricambio alla Part-List</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* Search from stock */}
            <div className="space-y-2">
              <Label>Cerca nel Magazzino (opzionale)</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchConsumable}
                  onChange={(e) => setSearchConsumable(e.target.value)}
                  placeholder="Cerca per nome o codice..."
                  className="pl-10"
                />
              </div>
              {searchConsumable && filteredConsumables.length > 0 && (
                <div className="max-h-32 overflow-y-auto border rounded-md">
                  {filteredConsumables.slice(0, 5).map(c => (
                    <button
                      key={c.id}
                      onClick={() => selectConsumable(c)}
                      className="w-full px-3 py-2 text-left hover:bg-muted flex justify-between items-center"
                    >
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo Ricambio</Label>
                <Select
                  value={formData.part_type}
                  onValueChange={(value) => setFormData({ ...formData, part_type: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PART_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Codice Parte</Label>
                <Input
                  value={formData.part_number}
                  onChange={(e) => setFormData({ ...formData, part_number: e.target.value })}
                  placeholder="es. TK-8735K"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Descrizione *</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Nome/descrizione del ricambio"
              />
            </div>

            <div className="space-y-2">
              <Label>Note d'uso (opzionale)</Label>
              <Textarea
                value={formData.usage_notes}
                onChange={(e) => setFormData({ ...formData, usage_notes: e.target.value })}
                placeholder="Indicazioni per l'utilizzo..."
                rows={2}
              />
            </div>

            <div className="flex gap-6 pt-2">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="is_critical"
                  checked={formData.is_critical}
                  onCheckedChange={(checked) => 
                    setFormData({ ...formData, is_critical: checked as boolean })
                  }
                />
                <Label htmlFor="is_critical" className="flex items-center gap-1">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  Ricambio Critico
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="is_frequent"
                  checked={formData.is_frequent}
                  onCheckedChange={(checked) => 
                    setFormData({ ...formData, is_frequent: checked as boolean })
                  }
                />
                <Label htmlFor="is_frequent" className="flex items-center gap-1">
                  <Star className="w-4 h-4 text-yellow-600" />
                  Uso Frequente
                </Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleAdd}
              disabled={!formData.description || addPart.isPending}
            >
              {addPart.isPending ? "Aggiunta..." : "Aggiungi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>

      {/* Import CSV Dialog */}
      <PartsImportDialog
        open={isImportDialogOpen}
        onOpenChange={setIsImportDialogOpen}
        modelId={modelId}
        companyId={companyId}
      />

      {/* Esplosi Section */}
      <div className="mt-6">
        <ModelExplodedViewsTab modelId={modelId} companyId={companyId} />
      </div>

      {/* Compatibility Dialog */}
      {compatPartId && (
        <PartCompatibilityDialog
          open={!!compatPartId}
          onOpenChange={(open) => { if (!open) setCompatPartId(null); }}
          partId={compatPartId}
          partDescription={compatPartDesc}
          companyId={companyId}
          currentModelId={modelId}
        />
      )}
    </>
  );
}
