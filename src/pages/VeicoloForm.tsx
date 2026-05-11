import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Save, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useVehicle, useCreateVehicle, useUpdateVehicle } from "@/hooks/useVehicles";
import { useEmployees } from "@/hooks/useEmployees";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function VeicoloForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;
  
  const { data: vehicle, isLoading: isLoadingVehicle } = useVehicle(id);
  const { data: employees } = useEmployees();
  const createVehicle = useCreateVehicle();
  const updateVehicle = useUpdateVehicle();
  const [aciLoading, setAciLoading] = useState(false);
  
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
    }
  }, [vehicle]);

  const lookupAciCost = async () => {
    if (!formData.brand || !formData.model) {
      toast.error("Inserisci marca e modello prima di cercare il costo ACI");
      return;
    }
    setAciLoading(true);
    try {
      // Search by brand match, then filter model
      const { data, error } = await supabase
        .from("aci_km_costs")
        .select("*")
        .ilike("brand", formData.brand.trim());

      if (error) throw error;

      if (!data || data.length === 0) {
        toast.error(`Nessun dato ACI trovato per marca "${formData.brand}"`);
        setAciLoading(false);
        return;
      }

      // Try exact model match first, then partial
      const modelUpper = formData.model.trim().toUpperCase();
      let match = data.find(r => r.model.toUpperCase() === modelUpper);
      if (!match) {
        match = data.find(r => modelUpper.includes(r.model.toUpperCase()) || r.model.toUpperCase().includes(modelUpper));
      }
      // Filter by fuel type if possible
      if (!match && formData.fuel_type) {
        match = data.find(r => r.fuel_type === formData.fuel_type);
      }
      if (!match) {
        match = data[0]; // fallback to first brand match
      }

      if (match) {
        setFormData(prev => ({ ...prev, km_cost: match!.cost_per_km.toString() }));
        toast.success(`Costo ACI: €${match.cost_per_km}/km — ${match.brand} ${match.model}${match.notes ? ` (${match.notes})` : ""}`);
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
      current_km: formData.current_km ? parseInt(formData.current_km) : null,
      insurance_expiry: formData.insurance_expiry || null,
      tax_expiry: formData.tax_expiry || null,
      revision_expiry: formData.revision_expiry || null,
      assigned_employee_id: formData.assigned_employee_id || null,
      status: formData.status as 'attivo' | 'manutenzione' | 'dismesso',
      notes: formData.notes || null,
      is_rental: formData.is_rental,
      monthly_rental_fee: formData.monthly_rental_fee ? parseFloat(formData.monthly_rental_fee) : 0,
    };

    if (isEditing && id) {
      await updateVehicle.mutateAsync({ id, ...data });
    } else {
      await createVehicle.mutateAsync(data);
    }
    navigate("/assistenza/automezzi");
  };

  const isLoading = createVehicle.isPending || updateVehicle.isPending;

  if (isEditing && isLoadingVehicle) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/assistenza/automezzi")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {isEditing ? "Modifica Veicolo" : "Nuovo Veicolo"}
          </h1>
          <p className="text-muted-foreground">
            {isEditing ? `Modifica ${vehicle?.brand} ${vehicle?.model}` : "Aggiungi un nuovo veicolo alla flotta"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dati Principali */}
        <Card>
          <CardHeader>
            <CardTitle>Dati Veicolo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Targa *</Label>
                <Input 
                  value={formData.license_plate} 
                  onChange={(e) => setFormData(prev => ({ ...prev, license_plate: e.target.value.toUpperCase() }))} 
                  placeholder="AA000BB"
                  required 
                />
              </div>
              <div className="space-y-2">
                <Label>Marca *</Label>
                <Input 
                  value={formData.brand} 
                  onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))} 
                  placeholder="es. Fiat"
                  required 
                />
              </div>
              <div className="space-y-2">
                <Label>Modello *</Label>
                <Input 
                  value={formData.model} 
                  onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))} 
                  placeholder="es. Ducato"
                  required 
                />
              </div>
              <div className="space-y-2">
                <Label>Anno</Label>
                <Input 
                  type="number" 
                  value={formData.year} 
                  onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value }))} 
                  placeholder="2024"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
          </CardContent>
        </Card>

        {/* Costi e Consumi */}
        <Card>
          <CardHeader>
            <CardTitle>Costi e Consumi</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Costo/Litro (€)</Label>
                <Input 
                  type="number" 
                  step="0.01" 
                  value={formData.fuel_cost_per_liter} 
                  onChange={(e) => setFormData(prev => ({ ...prev, fuel_cost_per_liter: e.target.value }))} 
                  placeholder="1.85"
                />
              </div>
              <div className="space-y-2">
                <Label>Costo/Km ACI (€)</Label>
                <div className="flex gap-2">
                  <Input 
                    type="number" 
                    step="0.0001" 
                    value={formData.km_cost} 
                    onChange={(e) => setFormData(prev => ({ ...prev, km_cost: e.target.value }))} 
                    placeholder="0.35"
                  />
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="icon" 
                    onClick={lookupAciCost}
                    disabled={aciLoading}
                    title="Cerca costo ACI per marca/modello"
                  >
                    {aciLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4 text-amber-500" />}
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Consumo (km/L)</Label>
                <Input 
                  type="number" 
                  step="0.1" 
                  value={formData.avg_consumption_km_per_liter} 
                  onChange={(e) => setFormData(prev => ({ ...prev, avg_consumption_km_per_liter: e.target.value }))} 
                  placeholder="12.5"
                />
              </div>
              <div className="space-y-2">
                <Label>Km Attuali</Label>
                <Input 
                  type="number" 
                  value={formData.current_km} 
                  onChange={(e) => setFormData(prev => ({ ...prev, current_km: e.target.value }))} 
                  placeholder="50000"
                />
              </div>
            </div>

            {/* Noleggio */}
            <div className="flex items-center gap-6 pt-2 border-t">
              <div className="flex items-center gap-2">
                <Switch 
                  checked={formData.is_rental} 
                  onCheckedChange={(v) => setFormData(prev => ({ ...prev, is_rental: v }))} 
                />
                <Label>Veicolo a noleggio</Label>
              </div>
              {formData.is_rental && (
                <div className="flex items-center gap-2">
                  <Label className="whitespace-nowrap">Canone mensile (€)</Label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    className="w-[150px]" 
                    value={formData.monthly_rental_fee} 
                    onChange={(e) => setFormData(prev => ({ ...prev, monthly_rental_fee: e.target.value }))} 
                    placeholder="450.00"
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Scadenze */}
        <Card>
          <CardHeader>
            <CardTitle>Scadenze</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Scadenza Assicurazione</Label>
                <Input 
                  type="date" 
                  value={formData.insurance_expiry} 
                  onChange={(e) => setFormData(prev => ({ ...prev, insurance_expiry: e.target.value }))} 
                />
              </div>
              <div className="space-y-2">
                <Label>Scadenza Bollo</Label>
                <Input 
                  type="date" 
                  value={formData.tax_expiry} 
                  onChange={(e) => setFormData(prev => ({ ...prev, tax_expiry: e.target.value }))} 
                />
              </div>
              <div className="space-y-2">
                <Label>Scadenza Revisione</Label>
                <Input 
                  type="date" 
                  value={formData.revision_expiry} 
                  onChange={(e) => setFormData(prev => ({ ...prev, revision_expiry: e.target.value }))} 
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Assegnazione e Note */}
        <Card>
          <CardHeader>
            <CardTitle>Assegnazione</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Assegnato a</Label>
              <Select 
                value={formData.assigned_employee_id || "none"} 
                onValueChange={(v) => setFormData(prev => ({ ...prev, assigned_employee_id: v === "none" ? "" : v }))}
              >
                <SelectTrigger className="w-full md:w-[300px]">
                  <SelectValue placeholder="Seleziona dipendente" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nessuno</SelectItem>
                  {employees?.filter(e => e.is_technician === true || e.company_role === 'tecnico').map(emp => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.first_name} {emp.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Note</Label>
              <Textarea 
                value={formData.notes} 
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))} 
                placeholder="Note aggiuntive sul veicolo..."
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <Button type="button" variant="outline" onClick={() => navigate("/assistenza/automezzi")}>
            Annulla
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            <Save className="h-4 w-4 mr-2" />
            {isEditing ? "Salva Modifiche" : "Crea Veicolo"}
          </Button>
        </div>
      </form>
    </div>
  );
}
