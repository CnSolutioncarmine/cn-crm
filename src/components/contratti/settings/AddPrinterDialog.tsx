import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { PrinterModel, PrinterBrand, PrinterCategory } from "../types/printers";

interface AddPrinterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (printer: PrinterModel) => void;
  defaultBrand?: PrinterBrand;
}

export function AddPrinterDialog({ open, onOpenChange, onAdd, defaultBrand = "brother" }: AddPrinterDialogProps) {
  const [formData, setFormData] = useState({
    brand: defaultBrand,
    model: "",
    category: "mono" as PrinterCategory,
    purchasePrice: 0,
    listPrice: 0,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    partsMonoCostPerPage: 0.004,
    partsColorCostPerPage: 0.04,
    warrantyIncluded: defaultBrand === "brother",
  });

  // Update warranty when brand changes
  const handleBrandChange = (brand: PrinterBrand) => {
    setFormData({
      ...formData, 
      brand,
      warrantyIncluded: brand === "brother",
      partsMonoCostPerPage: brand === "brother" ? 0 : 0.004,
      partsColorCostPerPage: brand === "brother" ? 0 : 0.04,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const newPrinter: PrinterModel = {
      id: `${formData.brand}-${formData.model.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
      brand: formData.brand,
      model: formData.model,
      category: formData.category,
      purchasePrice: formData.purchasePrice,
      listPrice: formData.listPrice || undefined,
      hasEPP: formData.brand === "epson" ? formData.hasEPP : false,
      hasParts: formData.hasParts,
      hasPartsAssistance: formData.hasPartsAssistance,
      parts: formData.hasParts ? {
        annualCost: 0,
        monoCostPerPage: formData.warrantyIncluded ? 0 : formData.partsMonoCostPerPage,
        colorCostPerPage: formData.warrantyIncluded ? 0 : formData.partsColorCostPerPage,
        warrantyIncluded: formData.warrantyIncluded,
        warrantyMonths: formData.warrantyIncluded ? 60 : undefined,
      } : undefined,
      isActive: true
    };

    onAdd(newPrinter);
    onOpenChange(false);
    
    // Reset form
    setFormData({
      brand: defaultBrand,
      model: "",
      category: "mono",
      purchasePrice: 0,
      listPrice: 0,
      hasEPP: false,
      hasParts: true,
      hasPartsAssistance: true,
      partsMonoCostPerPage: 0.004,
      partsColorCostPerPage: 0.04,
      warrantyIncluded: defaultBrand === "brother",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Aggiungi Stampante</DialogTitle>
          <DialogDescription>
            Inserisci i dati della nuova stampante da aggiungere al catalogo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="brand">Brand</Label>
              <Select 
                value={formData.brand} 
                onValueChange={(v) => handleBrandChange(v as PrinterBrand)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="epson">Epson</SelectItem>
                  <SelectItem value="brother">Brother</SelectItem>
                  <SelectItem value="toshiba">Toshiba</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Categoria</Label>
              <Select 
                value={formData.category} 
                onValueChange={(v) => setFormData({...formData, category: v as PrinterCategory})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mono">Mono</SelectItem>
                  <SelectItem value="color">Colore</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="model">Modello *</Label>
            <Input
              id="model"
              value={formData.model}
              onChange={(e) => setFormData({...formData, model: e.target.value})}
              placeholder="es. MFC-L6910DN"
              required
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
              <Label htmlFor="listPrice">Prezzo Listino (€)</Label>
              <Input
                id="listPrice"
                type="number"
                step="0.01"
                value={formData.listPrice}
                onChange={(e) => setFormData({...formData, listPrice: Number(e.target.value)})}
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label>Contratti disponibili</Label>
            <div className="flex flex-col gap-2">
              {formData.brand === "epson" && (
                <div className="flex items-center gap-2">
                  <Checkbox 
                    id="hasEPP" 
                    checked={formData.hasEPP}
                    onCheckedChange={(c) => setFormData({...formData, hasEPP: !!c})}
                  />
                  <Label htmlFor="hasEPP" className="font-normal">EPP</Label>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="hasParts" 
                  checked={formData.hasParts}
                  onCheckedChange={(c) => setFormData({...formData, hasParts: !!c})}
                />
                <Label htmlFor="hasParts" className="font-normal">Parti</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="hasPartsAssistance" 
                  checked={formData.hasPartsAssistance}
                  onCheckedChange={(c) => setFormData({...formData, hasPartsAssistance: !!c})}
                />
                <Label htmlFor="hasPartsAssistance" className="font-normal">Parti + Assistenza</Label>
              </div>
            </div>
          </div>

          {formData.hasParts && formData.brand !== "epson" && (
            <div className="space-y-3 p-3 bg-muted rounded-lg">
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="warrantyIncluded" 
                  checked={formData.warrantyIncluded}
                  onCheckedChange={(c) => setFormData({
                    ...formData, 
                    warrantyIncluded: !!c,
                    partsMonoCostPerPage: c ? 0 : 0.004,
                    partsColorCostPerPage: c ? 0 : 0.04,
                  })}
                />
                <Label htmlFor="warrantyIncluded" className="font-normal">Garanzia inclusa (5 anni)</Label>
              </div>
              
              {!formData.warrantyIncluded && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="partsMonoCost">Ricambi Mono (€/pag)</Label>
                    <Input
                      id="partsMonoCost"
                      type="number"
                      step="0.001"
                      value={formData.partsMonoCostPerPage}
                      onChange={(e) => setFormData({...formData, partsMonoCostPerPage: Number(e.target.value)})}
                    />
                  </div>
                  {formData.category === "color" && (
                    <div className="space-y-2">
                      <Label htmlFor="partsColorCost">Ricambi Colore (€/pag)</Label>
                      <Input
                        id="partsColorCost"
                        type="number"
                        step="0.001"
                        value={formData.partsColorCostPerPage}
                        onChange={(e) => setFormData({...formData, partsColorCostPerPage: Number(e.target.value)})}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={!formData.model.trim()}>
              Aggiungi
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
