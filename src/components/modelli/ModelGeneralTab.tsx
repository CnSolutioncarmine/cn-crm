import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pencil, Save, X, Palette, FileType, Cpu } from "lucide-react";
import { useUpdateMachineModel, type MachineModel } from "@/hooks/useMachineModels";
import { ModelImageUpload } from "@/components/modelli/ModelImageUpload";
import {
  DEVICE_TYPES,
  ALL_CATEGORIES,
  getCategoriesByDeviceType,
  getDeviceTypeForCategory,
  getCategoryLabel,
  getCategoryIcon,
  TECHNOLOGIES,
  FORMATS,
  type DeviceType,
} from "@/lib/modelCategories";

interface ModelGeneralTabProps {
  model: MachineModel;
}

export function ModelGeneralTab({ model }: ModelGeneralTabProps) {
  const [isEditing, setIsEditing] = useState(false);
  const updateModel = useUpdateMachineModel();

  const modelDeviceType = ((model as any).device_type || getDeviceTypeForCategory(model.machine_category || "")) as DeviceType;

  const [formData, setFormData] = useState({
    brand: model.brand,
    model: model.model,
    full_name: model.full_name || "",
    technology: model.technology || "",
    format: model.format || "",
    is_color: model.is_color,
    machine_category: model.machine_category || "",
    device_type: modelDeviceType,
    usage_type: model.usage_type || "",
    technical_notes: model.technical_notes || "",
    is_active: model.is_active,
  });

  const isPrinting = formData.device_type === "printing";
  const editCategories = getCategoriesByDeviceType(formData.device_type);

  const handleDeviceTypeChange = (value: string) => {
    const dt = value as DeviceType;
    setFormData({
      ...formData,
      device_type: dt,
      machine_category: "",
      ...(dt !== "printing" ? { technology: "", format: "", is_color: false } : {}),
    });
  };

  const handleSave = async () => {
    await updateModel.mutateAsync({
      id: model.id,
      data: formData as any,
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setFormData({
      brand: model.brand,
      model: model.model,
      full_name: model.full_name || "",
      technology: model.technology || "",
      format: model.format || "",
      is_color: model.is_color,
      machine_category: model.machine_category || "",
      device_type: modelDeviceType,
      usage_type: model.usage_type || "",
      technical_notes: model.technical_notes || "",
      is_active: model.is_active,
    });
    setIsEditing(false);
  };

  if (!isEditing) {
    const viewDeviceType = modelDeviceType;
    const viewIsPrinting = viewDeviceType === "printing";
    const CategoryIcon = getCategoryIcon(model.machine_category || "");
    const deviceTypeLabel = DEVICE_TYPES.find(d => d.value === viewDeviceType)?.label || viewDeviceType;

    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Dati Generali</CardTitle>
            <CardDescription>Informazioni di base del modello</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
            <Pencil className="w-4 h-4 mr-2" />
            Modifica
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Model Image */}
          <div>
            <Label className="text-muted-foreground text-xs mb-2 block">Immagine Modello</Label>
            <ModelImageUpload
              modelId={model.id}
              companyId={model.company_id}
              currentImageUrl={model.image_url}
            />
          </div>
          {/* Identification */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-muted-foreground text-xs">Brand</Label>
              <p className="font-medium">{model.brand}</p>
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Modello</Label>
              <p className="font-medium">{model.model}</p>
            </div>
            <div className="md:col-span-2">
              <Label className="text-muted-foreground text-xs">Nome Completo</Label>
              <p className="font-medium">{model.full_name || "-"}</p>
            </div>
          </div>

          {/* Characteristics */}
          <div>
            <Label className="text-muted-foreground text-xs mb-2 block">Caratteristiche</Label>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary" className="flex items-center gap-1">
                {deviceTypeLabel}
              </Badge>
              {model.machine_category && (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <CategoryIcon className="w-3 h-3" />
                  {getCategoryLabel(model.machine_category)}
                </Badge>
              )}
              {viewIsPrinting && model.technology && (
                <Badge variant="outline" className="flex items-center gap-1">
                  <Cpu className="w-3 h-3" />
                  {TECHNOLOGIES.find(t => t.value === model.technology)?.label || model.technology}
                </Badge>
              )}
              {viewIsPrinting && model.format && (
                <Badge variant="outline" className="flex items-center gap-1">
                  <FileType className="w-3 h-3" />
                  {model.format}
                </Badge>
              )}
              {viewIsPrinting && (
                <Badge 
                  variant="outline" 
                  className={model.is_color ? "border-primary text-primary" : ""}
                >
                  <Palette className="w-3 h-3 mr-1" />
                  {model.is_color ? "Colore" : "Monocromatico"}
                </Badge>
              )}
            </div>
          </div>

          {/* Technical Notes */}
          {model.technical_notes && (
            <div>
              <Label className="text-muted-foreground text-xs">Note Tecniche</Label>
              <p className="mt-1 text-sm whitespace-pre-wrap">{model.technical_notes}</p>
            </div>
          )}

          {/* Status */}
          <div className="flex items-center justify-between pt-4 border-t">
            <div>
              <Label className="text-muted-foreground text-xs">Stato</Label>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant={model.is_active ? "default" : "secondary"}>
                  {model.is_active ? "Attivo" : "Inattivo"}
                </Badge>
              </div>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <p>Creato: {new Date(model.created_at).toLocaleDateString('it-IT')}</p>
              <p>Aggiornato: {new Date(model.updated_at).toLocaleDateString('it-IT')}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Modifica Dati Generali</CardTitle>
          <CardDescription>Aggiorna le informazioni del modello</CardDescription>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={handleCancel}>
            <X className="w-4 h-4 mr-2" />
            Annulla
          </Button>
          <Button size="sm" onClick={handleSave} disabled={updateModel.isPending}>
            <Save className="w-4 h-4 mr-2" />
            {updateModel.isPending ? "Salvataggio..." : "Salva"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="brand">Brand *</Label>
            <Input
              id="brand"
              value={formData.brand}
              onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="model">Modello *</Label>
            <Input
              id="model"
              value={formData.model}
              onChange={(e) => setFormData({ ...formData, model: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="full_name">Nome Completo</Label>
          <Input
            id="full_name"
            value={formData.full_name}
            onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
          />
        </div>

        {/* Device Type */}
        <div className="space-y-2">
          <Label>Tipo Dispositivo</Label>
          <Select value={formData.device_type} onValueChange={handleDeviceTypeChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DEVICE_TYPES.filter(d => d.value !== "all").map(dt => (
                <SelectItem key={dt.value} value={dt.value}>
                  {dt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Categoria</Label>
            <Select
              value={formData.machine_category}
              onValueChange={(value) => setFormData({ ...formData, machine_category: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleziona categoria" />
              </SelectTrigger>
              <SelectContent>
                {editCategories.map(cat => (
                  <SelectItem key={cat.value} value={cat.value}>
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isPrinting && (
            <div className="space-y-2">
              <Label>Tecnologia</Label>
              <Select
                value={formData.technology}
                onValueChange={(value) => setFormData({ ...formData, technology: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona tecnologia" />
                </SelectTrigger>
                <SelectContent>
                  {TECHNOLOGIES.map(tech => (
                    <SelectItem key={tech.value} value={tech.value}>
                      {tech.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {isPrinting && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Formato</Label>
              <Select
                value={formData.format}
                onValueChange={(value) => setFormData({ ...formData, format: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona formato" />
                </SelectTrigger>
                <SelectContent>
                  {FORMATS.map(fmt => (
                    <SelectItem key={fmt.value} value={fmt.value}>
                      {fmt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Colore</Label>
              <div className="flex items-center space-x-2 pt-2">
                <Switch
                  checked={formData.is_color}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_color: checked })}
                />
                <span className="text-sm text-muted-foreground">
                  {formData.is_color ? "Colore" : "Monocromatico"}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="technical_notes">Note Tecniche</Label>
          <Textarea
            id="technical_notes"
            value={formData.technical_notes}
            onChange={(e) => setFormData({ ...formData, technical_notes: e.target.value })}
            rows={4}
          />
        </div>

        <div className="flex items-center justify-between pt-4 border-t">
          <div className="flex items-center space-x-2">
            <Switch
              checked={formData.is_active}
              onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
            />
            <Label>Modello Attivo</Label>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
