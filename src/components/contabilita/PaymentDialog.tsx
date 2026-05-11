import { useState } from "react";
import { useForm } from "react-hook-form";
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
import { useContabilitaData } from "@/hooks/useContabilitaData";
import { toast } from "sonner";

const paymentSchema = z.object({
  client_id: z.string().min(1, "Cliente obbligatorio"),
  payment_date: z.string().min(1, "Data obbligatoria"),
  amount: z.number().min(0.01, "Importo minimo 0.01"),
  payment_method: z.string().min(1, "Metodo obbligatorio"),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

interface PaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedClient?: { id: string; name: string };
}

export function PaymentDialog({ open, onOpenChange, preselectedClient }: PaymentDialogProps) {
  const { createPayment, isCreatingPayment } = useContabilitaData();
  
  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      client_id: preselectedClient?.id || "",
      payment_date: new Date().toISOString().split('T')[0],
      payment_method: "bonifico",
      amount: 0,
    },
  });

  const isLoading = isCreatingPayment;

  const onSubmit = (data: PaymentFormData) => {
    createPayment(data as any);
    onOpenChange(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registra Incasso</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Cliente *</Label>
            {preselectedClient ? (
              <Input value={preselectedClient.name} disabled />
            ) : (
              <Select
                value={form.watch("client_id")}
                onValueChange={(value) => form.setValue("client_id", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona cliente" />
                </SelectTrigger>
                <SelectContent>
                  {/* TODO: Fetch clients with open balances */}
                  <SelectItem value="placeholder">Carica clienti...</SelectItem>
                </SelectContent>
              </Select>
            )}
            {form.formState.errors.client_id && (
              <p className="text-sm text-destructive">{form.formState.errors.client_id.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="payment_date">Data Incasso *</Label>
              <Input
                id="payment_date"
                type="date"
                {...form.register("payment_date")}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="amount">Importo *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                placeholder="€"
                {...form.register("amount", { valueAsNumber: true })}
              />
              {form.formState.errors.amount && (
                <p className="text-sm text-destructive">{form.formState.errors.amount.message}</p>
              )}
            </div>
          </div>
          
          <div className="space-y-2">
            <Label>Metodo di Pagamento *</Label>
            <Select
              value={form.watch("payment_method")}
              onValueChange={(value) => form.setValue("payment_method", value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bonifico">Bonifico Bancario</SelectItem>
                <SelectItem value="carta">Carta di Credito</SelectItem>
                <SelectItem value="pos">POS</SelectItem>
                <SelectItem value="contanti">Contanti</SelectItem>
                <SelectItem value="assegno">Assegno</SelectItem>
                <SelectItem value="riba">RiBa</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="reference">Riferimento</Label>
            <Input
              id="reference"
              placeholder="es. CRO, numero assegno..."
              {...form.register("reference")}
            />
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
              {isLoading ? "Salvataggio..." : "Registra"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
