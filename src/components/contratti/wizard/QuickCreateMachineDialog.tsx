import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { useCreateMachine, type MachineType, type MachineCategory } from "@/hooks/useMachines";
import { Loader2 } from "lucide-react";
import { ALL_CATEGORIES, DEVICE_TYPES, type DeviceType } from "@/lib/modelCategories";

interface QuickCreateMachineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMachineCreated: (machineId: string) => void;
  clientId: string;
  clientName: string;
}

const machineTypes: { value: MachineType; label: string }[] = [
  { value: "mono", label: "Monocromatica" },
  { value: "colore", label: "Colore" },
  { value: "mfp", label: "Multifunzione" },
];

const categoryOptionsByType = DEVICE_TYPES.filter(dt => dt.value !== "all").map(dt => ({
  deviceType: dt.value as DeviceType,
  label: dt.label,
  categories: ALL_CATEGORIES.filter(c => c.deviceType === dt.value).map(c => ({
    value: c.value as MachineCategory,
    label: c.label,
  })),
}));

export function QuickCreateMachineDialog({
  open,
  onOpenChange,
  onMachineCreated,
  clientId,
  clientName,
}: QuickCreateMachineDialogProps) {
  const [formData, setFormData] = useState({
    brand: "",
    model: "",
    serial_number: "",
    machine_type: "colore" as MachineType,
    category: "multifunzione" as MachineCategory,
  });

  const createMachine = useCreateMachine();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.brand.trim() || !formData.model.trim() || !formData.serial_number.trim()) return;

    try {
      const newMachine = await createMachine.mutateAsync({
        client_id: clientId,
        brand: formData.brand,
        model: formData.model,
        serial_number: formData.serial_number,
        machine_type: formData.machine_type,
      });
      
      onMachineCreated(newMachine.id);
      onOpenChange(false);
      setFormData({ brand: "", model: "", serial_number: "", machine_type: "colore", category: "multifunzione" });
    } catch (error) {
      console.error("Error creating machine:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Nuova Macchina</DialogTitle>
          <DialogDescription>
            Crea rapidamente una macchina per <strong>{clientName}</strong>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="brand">Marca *</Label>
            <Input
              id="brand"
              value={formData.brand}
              onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              placeholder="Es. Kyocera, Canon, HP..."
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="model">Modello *</Label>
            <Input
              id="model"
              value={formData.model}
              onChange={(e) => setFormData({ ...formData, model: e.target.value })}
              placeholder="Es. TASKalfa 2553ci"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="serial_number">Numero di Serie *</Label>
            <Input
              id="serial_number"
              value={formData.serial_number}
              onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
              placeholder="Es. VXL1234567"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="machine_type">Tipo</Label>
              <Select
                value={formData.machine_type}
                onValueChange={(value) => setFormData({ ...formData, machine_type: value as MachineType })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona tipo" />
                </SelectTrigger>
                <SelectContent>
                  {machineTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Categoria</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData({ ...formData, category: value as MachineCategory })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona categoria" />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptionsByType.map((group) => (
                    <div key={group.deviceType}>
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">{group.label}</div>
                      {group.categories.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </div>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button 
              type="submit" 
              disabled={
                createMachine.isPending || 
                !formData.brand.trim() || 
                !formData.model.trim() || 
                !formData.serial_number.trim()
              }
            >
              {createMachine.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crea Macchina
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
