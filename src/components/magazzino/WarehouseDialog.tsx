import { useEffect, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useMagazzinoData } from "@/hooks/useMagazzinoData";
import { useEmployees } from "@/hooks/useEmployees";

const warehouseSchema = z.object({
  name: z.string().min(1, "Nome obbligatorio"),
  code: z.string().optional(),
  address: z.string().optional(),
  is_default: z.boolean().default(false),
  warehouse_type: z.string().default("sede"),
  assigned_employee_id: z.string().optional(),
});

type WarehouseFormData = z.infer<typeof warehouseSchema>;

interface WarehouseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouse?: any;
}

export function WarehouseDialog({ open, onOpenChange, warehouse }: WarehouseDialogProps) {
  const { createWarehouse, updateWarehouse, isCreatingWarehouse, isUpdatingWarehouse, warehouses } = useMagazzinoData();
  const { data: employees = [] } = useEmployees();
  const technicians = employees.filter(
    (e) => (e.is_technician === true || e.company_role === "tecnico") && e.status === "attivo"
  );
  const [customType, setCustomType] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);

  // Derive existing custom types from warehouses
  const existingTypes = useMemo(() => {
    const defaults = ["sede", "furgone", "altro"];
    const custom = (warehouses || [])
      .map((w: any) => w.warehouse_type)
      .filter((t: string) => t && !defaults.includes(t));
    return [...new Set(custom)] as string[];
  }, [warehouses]);

  const form = useForm<WarehouseFormData>({
    resolver: zodResolver(warehouseSchema),
    defaultValues: {
      name: "",
      code: "",
      address: "",
      is_default: false,
      warehouse_type: "sede",
      assigned_employee_id: "",
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        name: warehouse?.name || "",
        code: warehouse?.code || "",
        address: warehouse?.address || "",
        is_default: warehouse?.is_default || false,
        warehouse_type: warehouse?.warehouse_type || "sede",
        assigned_employee_id: warehouse?.assigned_employee_id || "",
      });
    }
  }, [open, warehouse]);

  const isLoading = isCreatingWarehouse || isUpdatingWarehouse;
  const warehouseType = form.watch("warehouse_type");

  const onSubmit = (data: WarehouseFormData) => {
    const payload = {
      ...data,
      assigned_employee_id: data.assigned_employee_id || null,
    };
    if (warehouse) {
      updateWarehouse({ id: warehouse.id, ...payload });
    } else {
      createWarehouse(payload);
    }
    onOpenChange(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {warehouse ? "Modifica Magazzino" : "Nuovo Magazzino"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome *</Label>
            <Input id="name" placeholder="es. Magazzino Centrale" {...form.register("name")} />
            {form.formState.errors.name && (
              <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="code">Codice</Label>
              <Input id="code" placeholder="es. MAG-01" {...form.register("code")} />
            </div>
            <div className="space-y-2">
              <Label>Tipo Magazzino</Label>
              {showCustomInput ? (
                <div className="flex gap-2">
                  <Input
                    placeholder="es. Laboratorio"
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    autoFocus
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      if (customType.trim()) {
                        form.setValue("warehouse_type", customType.trim().toLowerCase());
                        setShowCustomInput(false);
                      }
                    }}
                  >
                    OK
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setShowCustomInput(false);
                      setCustomType("");
                    }}
                  >
                    ✕
                  </Button>
                </div>
              ) : (
                <Select
                  value={form.watch("warehouse_type")}
                  onValueChange={(v) => {
                    if (v === "__custom__") {
                      setShowCustomInput(true);
                      setCustomType("");
                    } else {
                      form.setValue("warehouse_type", v);
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sede">Sede</SelectItem>
                    <SelectItem value="furgone">Furgone</SelectItem>
                    <SelectItem value="altro">Altro</SelectItem>
                    {existingTypes.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </SelectItem>
                    ))}
                    <SelectItem value="__custom__" className="text-primary font-medium">
                      + Tipo personalizzato...
                    </SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          {warehouseType === "furgone" && (
            <div className="space-y-2">
              <Label>Tecnico Assegnato</Label>
              <Select
                value={form.watch("assigned_employee_id") || ""}
                onValueChange={(v) => form.setValue("assigned_employee_id", v === "_none" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona tecnico..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nessuno</SelectItem>
                  {technicians.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.first_name} {t.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Il tecnico vedrà questo magazzino nella sua app mobile
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="address">Indirizzo</Label>
            <Textarea id="address" placeholder="Indirizzo completo" {...form.register("address")} />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Magazzino Predefinito</Label>
              <p className="text-sm text-muted-foreground">
                Usato come default per nuovi movimenti
              </p>
            </div>
            <Switch
              checked={form.watch("is_default")}
              onCheckedChange={(checked) => form.setValue("is_default", checked)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Salvataggio..." : warehouse ? "Aggiorna" : "Crea"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
