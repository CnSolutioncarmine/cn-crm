import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TonerModel, PrinterBrand } from "../types/printers";

interface AddTonerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (toner: TonerModel) => void;
  defaultBrand?: PrinterBrand;
}

type TonerColor = "black" | "cyan" | "magenta" | "yellow" | "drum" | "waste";

export function AddTonerDialog({ open, onOpenChange, onAdd, defaultBrand = "brother" }: AddTonerDialogProps) {
  const [formData, setFormData] = useState({
    brand: defaultBrand,
    code: "",
    description: "",
    color: "black" as TonerColor,
    purchasePrice: 0,
    listPrice: 0,
    yield: 0,
    compatibleModels: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const newToner: TonerModel = {
      id: `${formData.brand}-${formData.code.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
      brand: formData.brand,
      code: formData.code,
      description: formData.description,
      color: formData.color,
      purchasePrice: formData.purchasePrice,
      listPrice: formData.listPrice || undefined,
      yield: formData.yield,
      compatibleModels: formData.compatibleModels.split(',').map(m => m.trim()).filter(Boolean),
    };

    onAdd(newToner);
    onOpenChange(false);
    
    // Reset form
    setFormData({
      brand: defaultBrand,
      code: "",
      description: "",
      color: "black",
      purchasePrice: 0,
      listPrice: 0,
      yield: 0,
      compatibleModels: "",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Aggiungi Toner</DialogTitle>
          <DialogDescription>
            Inserisci i dati del nuovo toner da aggiungere al catalogo.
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
              <Label htmlFor="color">Colore</Label>
              <Select 
                value={formData.color} 
                onValueChange={(v) => setFormData({...formData, color: v as TonerColor})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="black">Nero (K)</SelectItem>
                  <SelectItem value="cyan">Ciano (C)</SelectItem>
                  <SelectItem value="magenta">Magenta (M)</SelectItem>
                  <SelectItem value="yellow">Giallo (Y)</SelectItem>
                  <SelectItem value="drum">Tamburo (DR)</SelectItem>
                  <SelectItem value="waste">Vaschetta (W)</SelectItem>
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
              placeholder="es. TN3660XLP"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrizione</Label>
            <Input
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="es. Toner nero alta capacità"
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
              <Label htmlFor="yield">Resa (pagine)</Label>
              <Input
                id="yield"
                type="number"
                value={formData.yield}
                onChange={(e) => setFormData({...formData, yield: Number(e.target.value)})}
                placeholder="es. 18000"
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
