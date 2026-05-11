import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface CustomCost {
  id: string;
  name: string;
  value: number;
  type: "fixed" | "per_page" | "annual";
  description?: string;
}

interface AddCostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (cost: CustomCost) => void;
}

export function AddCostDialog({ open, onOpenChange, onAdd }: AddCostDialogProps) {
  const [formData, setFormData] = useState({
    name: "",
    value: 0,
    type: "annual" as CustomCost["type"],
    description: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const newCost: CustomCost = {
      id: `custom-${formData.name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
      name: formData.name,
      value: formData.value,
      type: formData.type,
      description: formData.description || undefined,
    };

    onAdd(newCost);
    onOpenChange(false);
    
    // Reset form
    setFormData({
      name: "",
      value: 0,
      type: "annual",
      description: "",
    });
  };

  const getValueLabel = () => {
    switch(formData.type) {
      case "fixed": return "Valore (€)";
      case "per_page": return "Costo per pagina (€)";
      case "annual": return "Costo annuale (€)";
    }
  };

  const getValuePlaceholder = () => {
    switch(formData.type) {
      case "fixed": return "es. 500";
      case "per_page": return "es. 0.008";
      case "annual": return "es. 150";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>Aggiungi Costo Base</DialogTitle>
          <DialogDescription>
            Definisci un nuovo costo da includere nei calcoli del preventivo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              placeholder="es. Manutenzione preventiva"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Tipo di costo</Label>
            <Select 
              value={formData.type} 
              onValueChange={(v) => setFormData({...formData, type: v as CustomCost["type"]})}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fixed">Costo fisso (una tantum)</SelectItem>
                <SelectItem value="per_page">Costo per pagina</SelectItem>
                <SelectItem value="annual">Costo annuale</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="value">{getValueLabel()}</Label>
            <Input
              id="value"
              type="number"
              step={formData.type === "per_page" ? "0.0001" : "0.01"}
              value={formData.value}
              onChange={(e) => setFormData({...formData, value: Number(e.target.value)})}
              placeholder={getValuePlaceholder()}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrizione (opzionale)</Label>
            <Input
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="es. Costo per intervento preventivo annuale"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={!formData.name.trim()}>
              Aggiungi
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
