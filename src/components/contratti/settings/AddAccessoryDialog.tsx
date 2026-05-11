import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectGroup, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AccessoryModel, PrinterBrand } from "../types/printers";
import { ACCESSORY_CATEGORY_GROUPS, getAccessoryCategoriesByGroup } from "@/lib/modelCategories";

interface AddAccessoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (accessory: AccessoryModel) => void;
  defaultBrand?: PrinterBrand;
}

export function AddAccessoryDialog({ open, onOpenChange, onAdd, defaultBrand = "brother" }: AddAccessoryDialogProps) {
  const [formData, setFormData] = useState({
    brand: defaultBrand,
    code: "",
    description: "",
    category: "other" as string,
    purchasePrice: 0,
    listPrice: 0,
    compatibleModels: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const newAccessory: AccessoryModel = {
      id: `${formData.brand}-${formData.code.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
      brand: formData.brand,
      code: formData.code,
      description: formData.description,
      category: formData.category,
      purchasePrice: formData.purchasePrice,
      listPrice: formData.listPrice || undefined,
      compatibleModels: formData.compatibleModels.split(',').map(m => m.trim()).filter(Boolean),
    };

    onAdd(newAccessory);
    onOpenChange(false);
    
    // Reset form
    setFormData({
      brand: defaultBrand,
      code: "",
      description: "",
      category: "other",
      purchasePrice: 0,
      listPrice: 0,
      compatibleModels: "",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Aggiungi Accessorio</DialogTitle>
          <DialogDescription>
            Inserisci i dati del nuovo accessorio da aggiungere al catalogo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="brand">Brand</Label>
              <Select 
                value={formData.brand} 
                onValueChange={(v) => setFormData({...formData, brand: v as PrinterBrand})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="brother">Brother</SelectItem>
                  <SelectItem value="toshiba">Toshiba</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Categoria</Label>
              <Select 
                value={formData.category} 
                onValueChange={(v) => setFormData({...formData, category: v})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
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

          <div className="space-y-2">
            <Label htmlFor="code">Codice *</Label>
            <Input
              id="code"
              value={formData.code}
              onChange={(e) => setFormData({...formData, code: e.target.value})}
              placeholder="es. LT6505"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrizione</Label>
            <Input
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="es. Cassetto carta da 520 fogli"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="purchasePrice">Prezzo Acquisto (€ + IVA)</Label>
              <Input
                id="purchasePrice"
                type="number"
                step="0.01"
                value={formData.purchasePrice}
                onChange={(e) => setFormData({...formData, purchasePrice: Number(e.target.value)})}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="listPrice">Prezzo Listino (€ + IVA)</Label>
              <Input
                id="listPrice"
                type="number"
                step="0.01"
                value={formData.listPrice}
                onChange={(e) => setFormData({...formData, listPrice: Number(e.target.value)})}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="compatibleModels">Modelli compatibili</Label>
            <Input
              id="compatibleModels"
              value={formData.compatibleModels}
              onChange={(e) => setFormData({...formData, compatibleModels: e.target.value})}
              placeholder="es. MFC-L6710DW, MFC-L6910DN"
            />
            <p className="text-xs text-muted-foreground">Separa i modelli con virgola</p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={!formData.code.trim()}>
              Aggiungi
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
