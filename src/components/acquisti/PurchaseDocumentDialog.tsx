import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { useSuppliers } from "@/hooks/useSuppliers";
import { useCreatePurchaseDocument, PurchaseDocumentType } from "@/hooks/usePurchaseDocuments";
import { format } from "date-fns";

interface PurchaseDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType: PurchaseDocumentType;
}

const typeLabels: Record<PurchaseDocumentType, string> = {
  ordine: "Ordine a Fornitore",
  ddt_carico: "DDT di Carico",
  fattura: "Fattura Fornitore",
};

export function PurchaseDocumentDialog({
  open,
  onOpenChange,
  documentType,
}: PurchaseDocumentDialogProps) {
  const navigate = useNavigate();
  const { data: suppliers = [] } = useSuppliers();
  const createMutation = useCreatePurchaseDocument();

  const [formData, setFormData] = useState({
    supplier_id: "",
    document_date: format(new Date(), "yyyy-MM-dd"),
    supplier_document_number: "",
    supplier_document_date: "",
    expected_delivery: "",
    payment_terms: "",
    payment_method: "",
    discount1_percent: 0,
    discount2_percent: 0,
    discount3_percent: 0,
    notes: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.supplier_id) return;

    createMutation.mutate(
      {
        ...formData,
        document_type: documentType,
        supplier_document_date: formData.supplier_document_date || undefined,
        expected_delivery: formData.expected_delivery || undefined,
      },
      {
        onSuccess: (doc) => {
          onOpenChange(false);
          navigate(`/acquisti/${doc.id}`);
        },
      }
    );
  };

  const selectedSupplier = suppliers.find(s => s.id === formData.supplier_id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nuovo {typeLabels[documentType]}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Fornitore */}
          <div className="space-y-2">
            <Label>Fornitore *</Label>
            <Select
              value={formData.supplier_id}
              onValueChange={(value) => {
                const supplier = suppliers.find(s => s.id === value);
                setFormData({
                  ...formData,
                  supplier_id: value,
                  payment_terms: String(supplier?.payment_terms || formData.payment_terms || ''),
                  payment_method: String(supplier?.payment_method || formData.payment_method || ''),
                });
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleziona fornitore" />
              </SelectTrigger>
              <SelectContent>
                {suppliers.map((supplier) => (
                  <SelectItem key={supplier.id} value={supplier.id}>
                    {supplier.name}
                    {supplier.vat_number && (
                      <span className="text-muted-foreground ml-2">
                        ({String(supplier.vat_number)})
                      </span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data Documento</Label>
              <Input
                type="date"
                value={formData.document_date}
                onChange={(e) => setFormData({ ...formData, document_date: e.target.value })}
              />
            </div>
            {documentType !== 'ordine' && (
              <>
                <div className="space-y-2">
                  <Label>N. Doc. Fornitore</Label>
                  <Input
                    value={formData.supplier_document_number}
                    onChange={(e) => setFormData({ ...formData, supplier_document_number: e.target.value })}
                    placeholder="Es. FT-2024/001"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Data Doc. Fornitore</Label>
                  <Input
                    type="date"
                    value={formData.supplier_document_date}
                    onChange={(e) => setFormData({ ...formData, supplier_document_date: e.target.value })}
                  />
                </div>
              </>
            )}
            {documentType === 'ordine' && (
              <div className="space-y-2">
                <Label>Consegna Prevista</Label>
                <Input
                  type="date"
                  value={formData.expected_delivery}
                  onChange={(e) => setFormData({ ...formData, expected_delivery: e.target.value })}
                />
              </div>
            )}
          </div>

          {/* Condizioni */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Termini Pagamento</Label>
              <Select
                value={formData.payment_terms}
                onValueChange={(value) => setFormData({ ...formData, payment_terms: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="immediate">Immediato</SelectItem>
                  <SelectItem value="30gg">30 GG</SelectItem>
                  <SelectItem value="60gg">60 GG</SelectItem>
                  <SelectItem value="90gg">90 GG</SelectItem>
                  <SelectItem value="30gg_fm">30 GG FM</SelectItem>
                  <SelectItem value="60gg_fm">60 GG FM</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Metodo Pagamento</Label>
              <Select
                value={formData.payment_method}
                onValueChange={(value) => setFormData({ ...formData, payment_method: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bonifico">Bonifico</SelectItem>
                  <SelectItem value="riba">Ri.Ba</SelectItem>
                  <SelectItem value="rid">RID</SelectItem>
                  <SelectItem value="contanti">Contanti</SelectItem>
                  <SelectItem value="assegno">Assegno</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Sconti */}
          <div className="space-y-2">
            <Label>Sconti a Cascata (%)</Label>
            <div className="grid grid-cols-3 gap-2">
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
            </div>
          </div>

          {/* Note */}
          <div className="space-y-2">
            <Label>Note</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={!formData.supplier_id || createMutation.isPending}>
              {createMutation.isPending ? "Creazione..." : "Crea Documento"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
