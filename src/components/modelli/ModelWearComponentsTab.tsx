import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
  Plus, 
  AlertTriangle, 
  Trash2, 
  Clock,
  FileText,
  Sparkles,
  Loader2,
  Briefcase,
  Pencil
} from "lucide-react";
import { 
  useModelWearComponents, 
  useAddModelWearComponent,
  useUpdateModelWearComponent,
  useDeleteModelWearComponent 
} from "@/hooks/useMachineModels";
import { useModelManualsWithExtraction } from "@/hooks/useModelManualsWithExtraction";
import { useExtractWearComponents } from "@/hooks/useExtractWearComponents";

const COMPONENT_TYPES = [
  { value: "drum", label: "Tamburo" },
  { value: "fuser", label: "Fusore" },
  { value: "transfer_belt", label: "Cinghia di Trasferimento" },
  { value: "maintenance_kit", label: "Kit Manutenzione" },
  { value: "developer", label: "Developer" },
  { value: "cleaning_unit", label: "Unità di Pulizia" },
  { value: "other", label: "Altro" },
];

interface ModelWearComponentsTabProps {
  modelId: string;
  companyId: string;
}

export function ModelWearComponentsTab({ modelId, companyId }: ModelWearComponentsTabProps) {
  const { data: components, isLoading } = useModelWearComponents(modelId);
  const { data: manuals = [] } = useModelManualsWithExtraction(modelId);
  const addComponent = useAddModelWearComponent();
  const updateComponent = useUpdateModelWearComponent();
  const deleteComponent = useDeleteModelWearComponent();
  const extractWearComponents = useExtractWearComponents();

  // Check if there are manuals with parsed content
  const hasParsedManuals = manuals.some(m => m.parsed_content);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingComponent, setEditingComponent] = useState<any>(null);
  const [formData, setFormData] = useState({
    component_name: "",
    component_type: "drum",
    lifecycle_pages: "",
    lifecycle_jobs: "",
    lifecycle_months: "",
    alert_threshold_percent: "80",
    replacement_notes: "",
  });

  const handleAdd = async () => {
    await addComponent.mutateAsync({
      model_id: modelId,
      company_id: companyId,
      component_name: formData.component_name,
      component_type: formData.component_type,
      lifecycle_pages: formData.lifecycle_pages ? parseInt(formData.lifecycle_pages) : null,
      lifecycle_months: formData.lifecycle_months ? parseInt(formData.lifecycle_months) : null,
      alert_threshold_percent: parseInt(formData.alert_threshold_percent) || 80,
      replacement_notes: formData.replacement_notes || null,
      linked_part_id: null,
    });

    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      component_name: "",
      component_type: "drum",
      lifecycle_pages: "",
      lifecycle_jobs: "",
      lifecycle_months: "",
      alert_threshold_percent: "80",
      replacement_notes: "",
    });
    setEditingComponent(null);
  };

  const handleEdit = (component: any) => {
    setEditingComponent(component);
    setFormData({
      component_name: component.component_name || "",
      component_type: component.component_type || "drum",
      lifecycle_pages: component.lifecycle_pages?.toString() || "",
      lifecycle_jobs: component.lifecycle_jobs?.toString() || "",
      lifecycle_months: component.lifecycle_months?.toString() || "",
      alert_threshold_percent: component.alert_threshold_percent?.toString() || "80",
      replacement_notes: component.replacement_notes || "",
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdate = async () => {
    if (!editingComponent) return;
    
    await updateComponent.mutateAsync({
      id: editingComponent.id,
      modelId,
      data: {
        component_name: formData.component_name,
        component_type: formData.component_type,
        lifecycle_pages: formData.lifecycle_pages ? parseInt(formData.lifecycle_pages) : null,
        lifecycle_months: formData.lifecycle_months ? parseInt(formData.lifecycle_months) : null,
        alert_threshold_percent: parseInt(formData.alert_threshold_percent) || 80,
        replacement_notes: formData.replacement_notes || null,
      },
    });

    setIsEditDialogOpen(false);
    resetForm();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Rimuovere questo componente?")) return;
    await deleteComponent.mutateAsync({ id, modelId });
  };

  const formatNumber = (num: number | null) => {
    if (!num) return "-";
    return num.toLocaleString('it-IT');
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
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            Componenti Soggetti a Usura
          </CardTitle>
          <CardDescription>
            Tamburi, fusori, kit manutenzione e parti cicliche
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant="outline"
                onClick={() => extractWearComponents.mutate({ modelId, companyId })}
                disabled={!hasParsedManuals || extractWearComponents.isPending}
                className="gap-2 bg-gradient-to-r from-violet-500/10 to-purple-500/10 hover:from-violet-500/20 hover:to-purple-500/20 border-violet-500/30"
              >
                {extractWearComponents.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-violet-600" />
                )}
                <span className="hidden sm:inline">Estrai da AI</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {!hasParsedManuals 
                ? "Carica e estrai prima il contenuto dei manuali"
                : "Analizza i manuali e aggiungi componenti automaticamente"
              }
            </TooltipContent>
          </Tooltip>
          <Button onClick={() => setIsDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            <span className="hidden sm:inline">Aggiungi Componente</span>
            <span className="sm:hidden">Aggiungi</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {components?.length === 0 ? (
          <div className="text-center py-12">
            <AlertTriangle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessun componente configurato</h3>
            <p className="text-muted-foreground mb-4">
              Definisci i componenti soggetti a usura e i loro cicli di vita
            </p>
            <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Aggiungi Primo Componente
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Componente</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Pagine</TableHead>
                <TableHead>Jobs</TableHead>
                <TableHead>Mesi</TableHead>
                <TableHead>Soglia</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {components?.map((component) => (
                <TableRow key={component.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{component.component_name}</p>
                      {component.replacement_notes && (
                        <p className="text-xs text-muted-foreground truncate max-w-xs">
                          {component.replacement_notes}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {COMPONENT_TYPES.find(t => t.value === component.component_type)?.label || 
                       component.component_type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <FileText className="w-4 h-4 text-muted-foreground" />
                      {formatNumber(component.lifecycle_pages)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Briefcase className="w-4 h-4 text-muted-foreground" />
                      {formatNumber((component as any).lifecycle_jobs)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      {component.lifecycle_months ? `${component.lifecycle_months}` : "-"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge 
                      variant="outline"
                      className={component.alert_threshold_percent >= 90 ? "border-red-500 text-red-600" : ""}
                    >
                      {component.alert_threshold_percent}%
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(component)}
                      >
                        <Pencil className="w-4 h-4 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(component.id)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {/* Add Component Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        setIsDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aggiungi Componente Usura</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nome Componente *</Label>
              <Input
                value={formData.component_name}
                onChange={(e) => setFormData({ ...formData, component_name: e.target.value })}
                placeholder="es. Tamburo Nero"
              />
            </div>

            <div className="space-y-2">
              <Label>Tipo Componente</Label>
              <Select
                value={formData.component_type}
                onValueChange={(value) => setFormData({ ...formData, component_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMPONENT_TYPES.map(type => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Ciclo Vita (pagine)</Label>
                <Input
                  type="number"
                  value={formData.lifecycle_pages}
                  onChange={(e) => setFormData({ ...formData, lifecycle_pages: e.target.value })}
                  placeholder="es. 100000"
                />
              </div>
              <div className="space-y-2">
                <Label>Ciclo Vita (mesi)</Label>
                <Input
                  type="number"
                  value={formData.lifecycle_months}
                  onChange={(e) => setFormData({ ...formData, lifecycle_months: e.target.value })}
                  placeholder="es. 24"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Soglia Alert (%)</Label>
              <Input
                type="number"
                min="50"
                max="99"
                value={formData.alert_threshold_percent}
                onChange={(e) => setFormData({ ...formData, alert_threshold_percent: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Avvisa quando il componente raggiunge questa percentuale del ciclo vita
              </p>
            </div>

            <div className="space-y-2">
              <Label>Note Sostituzione</Label>
              <Textarea
                value={formData.replacement_notes}
                onChange={(e) => setFormData({ ...formData, replacement_notes: e.target.value })}
                placeholder="Istruzioni per la sostituzione..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleAdd}
              disabled={!formData.component_name || addComponent.isPending}
            >
              {addComponent.isPending ? "Aggiunta..." : "Aggiungi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Component Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
        setIsEditDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifica Componente</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nome Componente *</Label>
              <Input
                value={formData.component_name}
                onChange={(e) => setFormData({ ...formData, component_name: e.target.value })}
                placeholder="es. Tamburo Nero"
              />
            </div>

            <div className="space-y-2">
              <Label>Tipo Componente</Label>
              <Select
                value={formData.component_type}
                onValueChange={(value) => setFormData({ ...formData, component_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMPONENT_TYPES.map(type => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Ciclo Vita (pagine)</Label>
                <Input
                  type="number"
                  value={formData.lifecycle_pages}
                  onChange={(e) => setFormData({ ...formData, lifecycle_pages: e.target.value })}
                  placeholder="es. 100000"
                />
              </div>
              <div className="space-y-2">
                <Label>Ciclo Vita (jobs)</Label>
                <Input
                  type="number"
                  value={formData.lifecycle_jobs}
                  onChange={(e) => setFormData({ ...formData, lifecycle_jobs: e.target.value })}
                  placeholder="es. 50000"
                />
              </div>
              <div className="space-y-2">
                <Label>Ciclo Vita (mesi)</Label>
                <Input
                  type="number"
                  value={formData.lifecycle_months}
                  onChange={(e) => setFormData({ ...formData, lifecycle_months: e.target.value })}
                  placeholder="es. 24"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Soglia Alert (%)</Label>
              <Input
                type="number"
                min="50"
                max="99"
                value={formData.alert_threshold_percent}
                onChange={(e) => setFormData({ ...formData, alert_threshold_percent: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Avvisa quando il componente raggiunge questa percentuale del ciclo vita
              </p>
            </div>

            <div className="space-y-2">
              <Label>Note Sostituzione</Label>
              <Textarea
                value={formData.replacement_notes}
                onChange={(e) => setFormData({ ...formData, replacement_notes: e.target.value })}
                placeholder="Istruzioni per la sostituzione..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleUpdate}
              disabled={!formData.component_name || updateComponent.isPending}
            >
              {updateComponent.isPending ? "Salvataggio..." : "Salva"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
