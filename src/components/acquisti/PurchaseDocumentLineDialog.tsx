import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PurchaseDocumentLine,
  useCreatePurchaseDocumentLine,
  useUpdatePurchaseDocumentLine,
} from "@/hooks/usePurchaseDocuments";

interface PurchaseDocumentLineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  line: PurchaseDocumentLine | null;
  nextLineNumber: number;
}

export function PurchaseDocumentLineDialog({
  open,
  onOpenChange,
  documentId,
  line,
  nextLineNumber,
}: PurchaseDocumentLineDialogProps) {
  const createMutation = useCreatePurchaseDocumentLine();
  const updateMutation = useUpdatePurchaseDocumentLine();

  const [formData, setFormData] = useState({
    product_code: "",
    description: "",
    quantity: 1,
    unit_of_measure: "PZ",
    unit_price: 0,
    list_price: 0,
    discount1_percent: 0,
    discount2_percent: 0,
    discount3_percent: 0,
    discount4_percent: 0,
    vat_rate: 22,
    lot_number: "",
    serial_number: "",
    expiry_date: "",
    notes: "",
  });

  useEffect(() => {
    if (line) {
      setFormData({
        product_code: line.product_code || "",
        description: line.description,
        quantity: line.quantity,
        unit_of_measure: line.unit_of_measure,
        unit_price: line.unit_price,
        list_price: line.list_price || 0,
        discount1_percent: line.discount1_percent,
        discount2_percent: line.discount2_percent,
        discount3_percent: line.discount3_percent,
        discount4_percent: line.discount4_percent,
        vat_rate: line.vat_rate,
        lot_number: line.lot_number || "",
        serial_number: line.serial_number || "",
        expiry_date: line.expiry_date || "",
        notes: line.notes || "",
      });
    } else {
      setFormData({
        product_code: "",
        description: "",
        quantity: 1,
        unit_of_measure: "PZ",
        unit_price: 0,
        list_price: 0,
        discount1_percent: 0,
        discount2_percent: 0,
        discount3_percent: 0,
        discount4_percent: 0,
        vat_rate: 22,
        lot_number: "",
        serial_number: "",
        expiry_date: "",
        notes: "",
      });
    }
  }, [line, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const data = {
      document_id: documentId,
      line_number: line?.line_number || nextLineNumber,
      line_type: 'product' as const,
      product_code: formData.product_code || undefined,
      description: formData.description,
      quantity: formData.quantity,
      unit_of_measure: formData.unit_of_measure,
      unit_price: formData.unit_price,
      list_price: formData.list_price || undefined,
      discount1_percent: formData.discount1_percent,
      discount2_percent: formData.discount2_percent,
      discount3_percent: formData.discount3_percent,
      discount4_percent: formData.discount4_percent,
      vat_rate: formData.vat_rate,
      lot_number: formData.lot_number || undefined,
      serial_number: formData.serial_number || undefined,
      expiry_date: formData.expiry_date || undefined,
      notes: formData.notes || undefined,
    };

    if (line) {
      updateMutation.mutate(
        { id: line.id, ...data },
        { onSuccess: () => onOpenChange(false) }
      );
    } else {
      createMutation.mutate(data, {
        onSuccess: () => onOpenChange(false),
      });
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{line ? "Modifica Riga" : "Nuova Riga"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Codice e Descrizione */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Codice Articolo</Label>
              <Input
                value={formData.product_code}
                onChange={(e) => setFormData({ ...formData, product_code: e.target.value })}
                placeholder="Codice"
              />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Descrizione *</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descrizione articolo"
                required
              />
            </div>
          </div>

          {/* Quantità e Prezzi */}
          <div className="grid grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Quantità</Label>
              <Input
                type="number"
                min="0.0001"
                step="0.0001"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <Label>UM</Label>
              <Select
                value={formData.unit_of_measure}
                onValueChange={(value) => setFormData({ ...formData, unit_of_measure: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PZ">PZ</SelectItem>
                  <SelectItem value="KG">KG</SelectItem>
                  <SelectItem value="LT">LT</SelectItem>
                  <SelectItem value="MT">MT</SelectItem>
                  <SelectItem value="CF">CF</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Prezzo Unitario</Label>
              <Input
                type="number"
                min="0"
                step="0.0001"
                value={formData.unit_price}
                onChange={(e) => setFormData({ ...formData, unit_price: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <Label>Prezzo Listino</Label>
              <Input
                type="number"
                min="0"
                step="0.0001"
                value={formData.list_price || ""}
                onChange={(e) => setFormData({ ...formData, list_price: parseFloat(e.target.value) || 0 })}
                placeholder="Per confronto"
              />
            </div>
          </div>

          {/* Sconti */}
          <div className="space-y-2">
            <Label>Sconti a Cascata (%)</Label>
            <div className="grid grid-cols-4 gap-2">
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.discount1_percent || ""}
                onChange={(e) => setFormData({ ...formData, discount1_percent: parseFloat(e.target.value) || 0 })}
                placeholder="Sc. 1"
              />
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.discount2_percent || ""}
                onChange={(e) => setFormData({ ...formData, discount2_percent: parseFloat(e.target.value) || 0 })}
                placeholder="Sc. 2"
              />
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.discount3_percent || ""}
                onChange={(e) => setFormData({ ...formData, discount3_percent: parseFloat(e.target.value) || 0 })}
                placeholder="Sc. 3"
              />
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.discount4_percent || ""}
                onChange={(e) => setFormData({ ...formData, discount4_percent: parseFloat(e.target.value) || 0 })}
                placeholder="Sc. 4"
              />
            </div>
          </div>

          {/* IVA */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Aliquota IVA (%)</Label>
              <Select
                value={formData.vat_rate.toString()}
                onValueChange={(value) => setFormData({ ...formData, vat_rate: parseFloat(value) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="22">22%</SelectItem>
                  <SelectItem value="10">10%</SelectItem>
                  <SelectItem value="5">5%</SelectItem>
                  <SelectItem value="4">4%</SelectItem>
                  <SelectItem value="0">Esente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Tracciabilità */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Numero Lotto</Label>
              <Input
                value={formData.lot_number}
                onChange={(e) => setFormData({ ...formData, lot_number: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Matricola</Label>
              <Input
                value={formData.serial_number}
                onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Data Scadenza</Label>
              <Input
                type="date"
                value={formData.expiry_date}
                onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
              />
            </div>
          </div>

          {/* Note */}
          <div className="space-y-2">
            <Label>Note</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={2}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={!formData.description || isLoading}>
              {isLoading ? "Salvataggio..." : line ? "Salva" : "Aggiungi"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
