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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFornitoriData } from "@/hooks/useFornitoriData";
import { toast } from "sonner";

const supplierSchema = z.object({
  name: z.string().min(1, "Nome obbligatorio"),
  vat_number: z.string().max(11, "La P.IVA deve avere massimo 11 caratteri").optional(),
  fiscal_code: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  postal_code: z.string().optional(),
  country: z.string().default("IT"),
  phone: z.string().optional(),
  email: z.string().email("Email non valida").optional().or(z.literal("")),
  payment_terms: z.number().default(30),
  notes: z.string().optional(),
  is_active: z.boolean().default(true),
});

type SupplierFormData = z.infer<typeof supplierSchema>;

interface SupplierDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplier?: any;
}

export function SupplierDialog({ open, onOpenChange, supplier }: SupplierDialogProps) {
  const { createSupplier, updateSupplier, isCreatingSupplier, isUpdatingSupplier } = useFornitoriData();
  
  const form = useForm<SupplierFormData>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: supplier?.name || "",
      vat_number: supplier?.vat_number || "",
      fiscal_code: supplier?.fiscal_code || "",
      address: supplier?.address || "",
      city: supplier?.city || "",
      postal_code: supplier?.postal_code || "",
      country: supplier?.country || "IT",
      phone: supplier?.phone || "",
      email: supplier?.email || "",
      payment_terms: supplier?.payment_terms || 30,
      notes: supplier?.notes || "",
      is_active: supplier?.is_active ?? true,
    },
  });

  const isLoading = isCreatingSupplier || isUpdatingSupplier;

  const onSubmit = (data: SupplierFormData) => {
    if (supplier) {
      updateSupplier({ id: supplier.id, ...data });
    } else {
      createSupplier(data);
    }
    onOpenChange(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {supplier ? "Modifica Fornitore" : "Nuovo Fornitore"}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Tabs defaultValue="anagrafica" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="anagrafica">Anagrafica</TabsTrigger>
              <TabsTrigger value="condizioni">Condizioni</TabsTrigger>
            </TabsList>
            
            <TabsContent value="anagrafica" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="name">Ragione Sociale *</Label>
                <Input
                  id="name"
                  placeholder="Nome fornitore"
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="vat_number">Partita IVA</Label>
                  <Input
                    id="vat_number"
                    placeholder="IT12345678901"
                    {...form.register("vat_number")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fiscal_code">Codice Fiscale</Label>
                  <Input
                    id="fiscal_code"
                    {...form.register("fiscal_code")}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="address">Indirizzo</Label>
                <Input
                  id="address"
                  placeholder="Via, numero civico"
                  {...form.register("address")}
                />
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="city">Città</Label>
                  <Input
                    id="city"
                    {...form.register("city")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="postal_code">CAP</Label>
                  <Input
                    id="postal_code"
                    {...form.register("postal_code")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="country">Paese</Label>
                  <Input
                    id="country"
                    {...form.register("country")}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="phone">Telefono</Label>
                  <Input
                    id="phone"
                    type="tel"
                    {...form.register("phone")}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    {...form.register("email")}
                  />
                  {form.formState.errors.email && (
                    <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>
                  )}
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="condizioni" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="payment_terms">Termini di Pagamento (giorni)</Label>
                <Input
                  id="payment_terms"
                  type="number"
                  {...form.register("payment_terms", { valueAsNumber: true })}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="notes">Note</Label>
                <Textarea
                  id="notes"
                  placeholder="Note aggiuntive..."
                  rows={4}
                  {...form.register("notes")}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Fornitore Attivo</Label>
                  <p className="text-sm text-muted-foreground">
                    I fornitori inattivi non compaiono nelle selezioni
                  </p>
                </div>
                <Switch
                  checked={form.watch("is_active")}
                  onCheckedChange={(checked) => form.setValue("is_active", checked)}
                />
              </div>
            </TabsContent>
          </Tabs>
          
          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Salvataggio..." : supplier ? "Aggiorna" : "Crea"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
