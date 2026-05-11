import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCreateVehicle, useUpdateVehicle, Vehicle } from "@/hooks/useVehicles";
import { useEmployees } from "@/hooks/useEmployees";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Zap } from "lucide-react";
import { toast } from "sonner";

interface VehicleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle?: Vehicle | null;
}

export function VehicleFormDialog({ open, onOpenChange, vehicle }: VehicleFormDialogProps) {
  const [isDirty, setIsDirty] = useState(false);
  const [aciLoading, setAciLoading] = useState(false);
  const createVehicle = useCreateVehicle();
  const updateVehicle = useUpdateVehicle();
  const { data: employees } = useEmployees();
  
  const [formData, setFormData] = useState({
    license_plate: "",
    brand: "",
    model: "",
    year: "",
    vehicle_type: "furgone",
    fuel_type: "diesel",
    fuel_cost_per_liter: "",
    km_cost: "",
    avg_consumption_km_per_liter: "",
    daily_cost: "",
    current_km: "",
    insurance_expiry: "",
    tax_expiry: "",
    revision_expiry: "",
    assigned_employee_id: "",
    status: "attivo",
    notes: "",
    is_rental: false,
    monthly_rental_fee: "",
  });

  useEffect(() => {
    if (vehicle) {
      setFormData({
        license_plate: vehicle.license_plate || "",
        brand: vehicle.brand || "",
        model: vehicle.model || "",
        year: vehicle.year?.toString() || "",
        vehicle_type: vehicle.vehicle_type || "furgone",
        fuel_type: vehicle.fuel_type || "diesel",
        fuel_cost_per_liter: vehicle.fuel_cost_per_liter?.toString() || "",
        km_cost: vehicle.km_cost?.toString() || "",
        avg_consumption_km_per_liter: vehicle.avg_consumption_km_per_liter?.toString() || "",
        daily_cost: vehicle.daily_cost?.toString() || "",
        current_km: vehicle.current_km?.toString() || "",
        insurance_expiry: vehicle.insurance_expiry || "",
        tax_expiry: vehicle.tax_expiry || "",
        revision_expiry: vehicle.revision_expiry || "",
        assigned_employee_id: vehicle.assigned_employee_id || "",
        status: vehicle.status || "attivo",
        notes: vehicle.notes || "",
        is_rental: (vehicle as any).is_rental || false,
        monthly_rental_fee: (vehicle as any).monthly_rental_fee?.toString() || "",
      });
    } else {
      setFormData({
        license_plate: "", brand: "", model: "", year: "", vehicle_type: "furgone",
        fuel_type: "diesel", fuel_cost_per_liter: "", km_cost: "", avg_consumption_km_per_liter: "",
        daily_cost: "", current_km: "", insurance_expiry: "", tax_expiry: "", revision_expiry: "",
        assigned_employee_id: "", status: "attivo", notes: "",
        is_rental: false, monthly_rental_fee: "",
      });
    }
    setIsDirty(false);
  }, [vehicle, open]);

  const handleAciLookup = async () => {
    if (!formData.brand || !formData.model) {
      toast.error("Inserisci marca e modello prima di cercare il costo ACI");
      return;
    }
    setAciLoading(true);
    try {
      // Try exact match first, then fuzzy
      let { data, error } = await supabase
        .from('aci_km_costs')
        .select('cost_per_km, fuel_type, notes')
        .ilike('brand', formData.brand.trim())
        .ilike('model', `%${formData.model.trim()}%`)
        .limit(10);

      if (error) throw error;

      if (data && data.length > 0) {
        // Filter by fuel type if possible
        const fuelMatch = data.find(d => d.fuel_type === formData.fuel_type);
        const best = fuelMatch || data[0];
        
        setFormData(prev => ({ ...prev, km_cost: best.cost_per_km.toString() }));
        setIsDirty(true);
        toast.success(`Costo ACI trovato: €${best.cost_per_km}/km${best.notes ? ` (${best.notes})` : ''}`);
      } else {
        // Try brand only
        const { data: brandData } = await supabase
          .from('aci_km_costs')
          .select('cost_per_km, model, fuel_type')
          .ilike('brand', formData.brand.trim())
          .limit(5);
        
        if (brandData && brandData.length > 0) {
          toast.info(`Modello esatto non trovato. Modelli disponibili per ${formData.brand}: ${brandData.map(d => d.model).join(', ')}`);
        } else {
          toast.warning("Nessun costo ACI trovato per questo veicolo. Puoi inserirlo manualmente.");
        }
      }
    } catch (err) {
      toast.error("Errore nella ricerca ACI");
    } finally {
      setAciLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data: any = {
      license_plate: formData.license_plate,
      brand: formData.brand,
      model: formData.model,
      year: formData.year ? parseInt(formData.year) : null,
      vehicle_type: formData.vehicle_type,
      fuel_type: formData.fuel_type,
      fuel_cost_per_liter: formData.fuel_cost_per_liter ? parseFloat(formData.fuel_cost_per_liter) : null,
      km_cost: formData.km_cost ? parseFloat(formData.km_cost) : null,
      avg_consumption_km_per_liter: formData.avg_consumption_km_per_liter ? parseFloat(formData.avg_consumption_km_per_liter) : null,
      daily_cost: formData.daily_cost ? parseFloat(formData.daily_cost) : null,
      current_km: formData.current_km ? parseInt(formData.current_km) : null,
      insurance_expiry: formData.insurance_expiry || null,
      tax_expiry: formData.tax_expiry || null,
      revision_expiry: formData.revision_expiry || null,
      assigned_employee_id: formData.assigned_employee_id || null,
      status: formData.status as 'attivo' | 'manutenzione' | 'dismesso',
      notes: formData.notes || null,
      is_rental: formData.is_rental,
      monthly_rental_fee: formData.monthly_rental_fee ? parseFloat(formData.monthly_rental_fee) : null,
    };

    if (vehicle) {
      await updateVehicle.mutateAsync({ id: vehicle.id, ...data });
    } else {
      await createVehicle.mutateAsync(data);
    }
    onOpenChange(false);
  };

  const isLoading = createVehicle.isPending || updateVehicle.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" isDirty={isDirty}>
        <DialogHeader>
          <DialogTitle>{vehicle ? "Modifica Veicolo" : "Nuovo Veicolo"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} onChange={() => setIsDirty(true)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Targa *</Label>
              <Input value={formData.license_plate} onChange={(e) => setFormData(prev => ({ ...prev, license_plate: e.target.value.toUpperCase() }))} required />
            </div>
            <div className="space-y-2">
              <Label>Stato</Label>
              <Select value={formData.status} onValueChange={(v) => setFormData(prev => ({ ...prev, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="attivo">Attivo</SelectItem>
                  <SelectItem value="manutenzione">In Manutenzione</SelectItem>
                  <SelectItem value="dismesso">Dismesso</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Marca *</Label>
              <Input value={formData.brand} onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label>Modello *</Label>
              <Input value={formData.model} onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label>Anno</Label>
              <Input type="number" value={formData.year} onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value }))} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Tipo Veicolo</Label>
              <Select value={formData.vehicle_type} onValueChange={(v) => setFormData(prev => ({ ...prev, vehicle_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto</SelectItem>
                  <SelectItem value="furgone">Furgone</SelectItem>
                  <SelectItem value="moto">Moto</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Carburante</Label>
              <Select value={formData.fuel_type} onValueChange={(v) => setFormData(prev => ({ ...prev, fuel_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="benzina">Benzina</SelectItem>
                  <SelectItem value="diesel">Diesel</SelectItem>
                  <SelectItem value="gpl">GPL</SelectItem>
                  <SelectItem value="metano">Metano</SelectItem>
                  <SelectItem value="elettrico">Elettrico</SelectItem>
                  <SelectItem value="ibrido">Ibrido</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Noleggio */}
          <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
            <Switch
              checked={formData.is_rental}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_rental: checked }))}
            />
            <Label className="font-medium">Veicolo a noleggio</Label>
            {formData.is_rental && (
              <div className="ml-auto flex items-center gap-2">
                <Label className="text-sm text-muted-foreground whitespace-nowrap">Canone mensile €</Label>
                <Input
                  type="number"
                  step="0.01"
                  className="w-32"
                  value={formData.monthly_rental_fee}
                  onChange={(e) => setFormData(prev => ({ ...prev, monthly_rental_fee: e.target.value }))}
                  placeholder="0.00"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Costo Giornaliero (€)</Label>
              <Input type="number" step="0.01" value={formData.daily_cost} onChange={(e) => setFormData(prev => ({ ...prev, daily_cost: e.target.value }))} placeholder="Es. 35.00" />
            </div>
            <div className="space-y-2">
              <Label>Consumo Medio (km/litro)</Label>
              <Input type="number" step="0.1" value={formData.avg_consumption_km_per_liter} onChange={(e) => setFormData(prev => ({ ...prev, avg_consumption_km_per_liter: e.target.value }))} placeholder="Es. 15.0" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Costo/Litro (€)</Label>
              <Input type="number" step="0.01" value={formData.fuel_cost_per_liter} onChange={(e) => setFormData(prev => ({ ...prev, fuel_cost_per_liter: e.target.value }))} placeholder="Es. 1.85" />
            </div>
            <div className="space-y-2">
              <Label>Costo/Km ACI (€)</Label>
              <div className="flex gap-1.5">
                <Input type="number" step="0.0001" value={formData.km_cost} onChange={(e) => setFormData(prev => ({ ...prev, km_cost: e.target.value }))} placeholder="0.0000" />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  onClick={handleAciLookup}
                  disabled={aciLoading}
                  title="Cerca costo ACI per marca/modello"
                >
                  {aciLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Km Attuali</Label>
              <Input type="number" value={formData.current_km} onChange={(e) => setFormData(prev => ({ ...prev, current_km: e.target.value }))} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Scadenza Assicurazione</Label>
              <Input type="date" value={formData.insurance_expiry} onChange={(e) => setFormData(prev => ({ ...prev, insurance_expiry: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Scadenza Bollo</Label>
              <Input type="date" value={formData.tax_expiry} onChange={(e) => setFormData(prev => ({ ...prev, tax_expiry: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Scadenza Revisione</Label>
              <Input type="date" value={formData.revision_expiry} onChange={(e) => setFormData(prev => ({ ...prev, revision_expiry: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Assegnato a</Label>
            <Select 
              value={formData.assigned_employee_id || "none"} 
              onValueChange={(v) => setFormData(prev => ({ ...prev, assigned_employee_id: v === "none" ? "" : v }))}
            >
              <SelectTrigger><SelectValue placeholder="Seleziona dipendente" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nessuno</SelectItem>
                {employees?.filter(e => e.is_technician === true || e.company_role === 'tecnico').map(emp => (
                  <SelectItem key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Note</Label>
            <Textarea value={formData.notes} onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))} />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {vehicle ? "Salva" : "Crea"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
