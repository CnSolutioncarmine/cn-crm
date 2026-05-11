import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCreateMachineModel, type MachineModel } from "@/hooks/useMachineModels";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Loader2, Cpu } from "lucide-react";

interface QuickCreateModelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onModelCreated?: (model: MachineModel) => void;
  initialBrand?: string;
  initialModel?: string;
}

import {
  ALL_CATEGORIES,
  getCategoriesByDeviceType,
  TECHNOLOGIES as TECH_OPTIONS,
  FORMATS as FORMAT_OPTIONS,
  DEVICE_TYPES,
  type DeviceType,
} from "@/lib/modelCategories";

const CATEGORIES = ALL_CATEGORIES.map(c => ({ value: c.value, label: c.label }));
const TECHNOLOGIES = TECH_OPTIONS.map(t => ({ value: t.value, label: t.label }));
const FORMATS = FORMAT_OPTIONS.map(f => ({ value: f.value, label: f.label }));

export function QuickCreateModelDialog({
  open,
  onOpenChange,
  onModelCreated,
  initialBrand = "",
  initialModel = "",
}: QuickCreateModelDialogProps) {
  const { currentCompany } = useCompanyContext();
  const createModel = useCreateMachineModel();

  const [formData, setFormData] = useState({
    brand: initialBrand,
    model: initialModel,
    full_name: "",
    machine_category: "multifunzione",
    technology: "laser",
    format: "A4",
    is_color: true,
    is_active: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentCompany?.id) return;

    try {
      const result = await createModel.mutateAsync({
        company_id: currentCompany.id,
        brand: formData.brand,
        model: formData.model,
        full_name: formData.full_name || `${formData.brand} ${formData.model}`,
        machine_category: formData.machine_category,
        technology: formData.technology,
        format: formData.format,
        is_color: formData.is_color,
        is_active: formData.is_active,
      });

      onModelCreated?.(result as MachineModel);
      onOpenChange(false);
      
      // Reset form
      setFormData({
        brand: "",
        model: "",
        full_name: "",
        machine_category: "multifunzione",
        technology: "laser",
        format: "A4",
        is_color: true,
        is_active: true,
      });
    } catch (error) {
      // Error handled by mutation
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-primary" />
            Nuovo Modello Macchina
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="brand">Marca *</Label>
              <Input
                id="brand"
                value={formData.brand}
                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                placeholder="es. Canon"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="model">Modello *</Label>
              <Input
                id="model"
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                placeholder="es. iR-ADV C5535i"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="full_name">Nome Completo</Label>
            <Input
              id="full_name"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="es. Canon imageRUNNER ADVANCE C5535i"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select
                value={formData.machine_category}
                onValueChange={(value) => setFormData({ ...formData, machine_category: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tecnologia</Label>
              <Select
                value={formData.technology}
                onValueChange={(value) => setFormData({ ...formData, technology: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TECHNOLOGIES.map((tech) => (
                    <SelectItem key={tech.value} value={tech.value}>
                      {tech.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Formato</Label>
              <Select
                value={formData.format}
                onValueChange={(value) => setFormData({ ...formData, format: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FORMATS.map((fmt) => (
                    <SelectItem key={fmt.value} value={fmt.value}>
                      {fmt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tipo Stampa</Label>
              <div className="flex items-center gap-3 h-10">
                <Switch
                  checked={formData.is_color}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_color: checked })}
                />
                <span className="text-sm">
                  {formData.is_color ? "Colore" : "Solo B/N"}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Annulla
            </Button>
            <Button type="submit" disabled={createModel.isPending}>
              {createModel.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crea Modello
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
