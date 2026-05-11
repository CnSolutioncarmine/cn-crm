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
import { useMagazzinoData } from "@/hooks/useMagazzinoData";
import { toast } from "sonner";

const movementSchema = z.object({
  warehouse_id: z.string().min(1, "Magazzino obbligatorio"),
  consumable_id: z.string().min(1, "Articolo obbligatorio"),
  movement_type: z.enum(["in", "out", "adjustment"]),
  quantity: z.number().min(1, "Quantità minima 1"),
  unit_cost: z.number().optional(),
  notes: z.string().optional(),
});

type MovementFormData = z.infer<typeof movementSchema>;

interface MovementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MovementDialog({ open, onOpenChange }: MovementDialogProps) {
  const { warehouses, createMovement, isCreatingMovement } = useMagazzinoData();
  
  const form = useForm<MovementFormData>({
    resolver: zodResolver(movementSchema),
    defaultValues: {
      movement_type: "in",
      quantity: 1,
    },
  });

  const onSubmit = (data: MovementFormData) => {
    createMovement(data);
    onOpenChange(false);
    form.reset();
  };

  const isLoading = isCreatingMovement;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuovo Movimento</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo Movimento *</Label>
            <Select
              value={form.watch("movement_type")}
              onValueChange={(value: "in" | "out" | "adjustment") => form.setValue("movement_type", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleziona tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="in">Carico</SelectItem>
                <SelectItem value="out">Scarico</SelectItem>
                <SelectItem value="adjustment">Rettifica</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label>Magazzino *</Label>
            <Select
              value={form.watch("warehouse_id")}
              onValueChange={(value) => form.setValue("warehouse_id", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleziona magazzino" />
              </SelectTrigger>
              <SelectContent>
                {warehouses?.map((w) => (
                  <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.warehouse_id && (
              <p className="text-sm text-destructive">{form.formState.errors.warehouse_id.message}</p>
            )}
          </div>
          
          <div className="space-y-2">
            <Label>Articolo *</Label>
            <Select
              value={form.watch("consumable_id")}
              onValueChange={(value) => form.setValue("consumable_id", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleziona articolo" />
              </SelectTrigger>
              <SelectContent>
                {/* TODO: Fetch consumables */}
                <SelectItem value="placeholder">Carica articoli...</SelectItem>
              </SelectContent>
            </Select>
            {form.formState.errors.consumable_id && (
              <p className="text-sm text-destructive">{form.formState.errors.consumable_id.message}</p>
            )}
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantità *</Label>
              <Input
                id="quantity"
                type="number"
                min={1}
                {...form.register("quantity", { valueAsNumber: true })}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="unit_cost">Costo Unitario</Label>
              <Input
                id="unit_cost"
                type="number"
                step="0.01"
                placeholder="€"
                {...form.register("unit_cost", { valueAsNumber: true })}
              />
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
              {isLoading ? "Salvataggio..." : "Registra"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
