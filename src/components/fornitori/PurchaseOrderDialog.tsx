import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { useFornitoriData } from "@/hooks/useFornitoriData";
import { toast } from "sonner";

const orderLineSchema = z.object({
  description: z.string().min(1, "Descrizione obbligatoria"),
  quantity: z.number().min(1),
  unit_price: z.number().min(0),
});

const purchaseOrderSchema = z.object({
  supplier_id: z.string().min(1, "Fornitore obbligatorio"),
  expected_delivery: z.string().optional(),
  notes: z.string().optional(),
  lines: z.array(orderLineSchema).min(1, "Almeno una riga"),
});

type PurchaseOrderFormData = z.infer<typeof purchaseOrderSchema>;

interface PurchaseOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PurchaseOrderDialog({ open, onOpenChange }: PurchaseOrderDialogProps) {
  const { suppliers, createPurchaseOrder, isCreatingOrder } = useFornitoriData();
  
  const form = useForm<PurchaseOrderFormData>({
    resolver: zodResolver(purchaseOrderSchema),
    defaultValues: {
      lines: [{ description: "", quantity: 1, unit_price: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "lines",
  });

  const watchLines = form.watch("lines");
  const total = watchLines.reduce((sum, line) => sum + (line.quantity || 0) * (line.unit_price || 0), 0);

  const isLoading = isCreatingOrder;

  const onSubmit = (data: PurchaseOrderFormData) => {
    createPurchaseOrder(data as any);
    onOpenChange(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nuovo Ordine di Acquisto</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fornitore *</Label>
              <Select
                value={form.watch("supplier_id")}
                onValueChange={(value) => form.setValue("supplier_id", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona fornitore" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers?.filter(s => s.is_active).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.supplier_id && (
                <p className="text-sm text-destructive">{form.formState.errors.supplier_id.message}</p>
              )}
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="expected_delivery">Consegna Prevista</Label>
              <Input
                id="expected_delivery"
                type="date"
                {...form.register("expected_delivery")}
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Righe Ordine</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ description: "", quantity: 1, unit_price: 0 })}
              >
                <Plus className="h-4 w-4 mr-1" />
                Aggiungi Riga
              </Button>
            </div>
            
            <div className="space-y-3">
              {fields.map((field, index) => (
                <div key={field.id} className="flex gap-3 items-start p-3 bg-muted/50 rounded-lg">
                  <div className="flex-1 space-y-2">
                    <Input
                      placeholder="Descrizione articolo"
                      {...form.register(`lines.${index}.description`)}
                    />
                  </div>
                  <div className="w-24 space-y-2">
                    <Input
                      type="number"
                      min={1}
                      placeholder="Qtà"
                      {...form.register(`lines.${index}.quantity`, { valueAsNumber: true })}
                    />
                  </div>
                  <div className="w-32 space-y-2">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Prezzo €"
                      {...form.register(`lines.${index}.unit_price`, { valueAsNumber: true })}
                    />
                  </div>
                  <div className="w-28 text-right font-medium pt-2">
                    €{((watchLines[index]?.quantity || 0) * (watchLines[index]?.unit_price || 0)).toFixed(2)}
                  </div>
                  {fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            
            <div className="flex justify-end p-3 bg-muted rounded-lg">
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Totale</p>
                <p className="text-2xl font-bold">€{total.toFixed(2)}</p>
              </div>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="notes">Note</Label>
            <Textarea
              id="notes"
              placeholder="Note aggiuntive..."
              {...form.register("notes")}
            />
          </div>
          
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Salvataggio..." : "Crea Ordine"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
