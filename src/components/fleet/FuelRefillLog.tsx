import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Fuel, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useVehicles, useVehicleFuelLogs, useCreateFuelLog, VehicleFuelLog } from "@/hooks/useVehicles";
import { useFleetDailyStats } from "@/hooks/useFleetDailyStats";
import { toast } from "sonner";

export function FuelRefillLog() {
  const { data: vehicles } = useVehicles();
  const [selectedVehicle, setSelectedVehicle] = useState<string>("");
  const { data: fuelLogs } = useVehicleFuelLogs(selectedVehicle || undefined);
  const createFuelLog = useCreateFuelLog();
  const [dialogOpen, setDialogOpen] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    refuel_date: format(new Date(), "yyyy-MM-dd"),
    km_at_refuel: "",
    liters: "",
    total_cost: "",
    cost_per_liter: "",
    station: "",
    is_full_tank: true,
    notes: "",
  });

  const handleSubmit = () => {
    if (!selectedVehicle || !formData.km_at_refuel || !formData.liters || !formData.total_cost) {
      toast.error("Compila tutti i campi obbligatori");
      return;
    }
    createFuelLog.mutate({
      vehicle_id: selectedVehicle,
      refuel_date: formData.refuel_date,
      km_at_refuel: Number(formData.km_at_refuel),
      liters: Number(formData.liters),
      total_cost: Number(formData.total_cost),
      cost_per_liter: formData.cost_per_liter ? Number(formData.cost_per_liter) : null,
      station: formData.station || null,
      is_full_tank: formData.is_full_tank,
      notes: formData.notes || null,
    }, {
      onSuccess: () => {
        setDialogOpen(false);
        setFormData({
          refuel_date: format(new Date(), "yyyy-MM-dd"),
          km_at_refuel: "",
          liters: "",
          total_cost: "",
          cost_per_liter: "",
          station: "",
          is_full_tank: true,
          notes: "",
        });
      },
    });
  };

  // Auto-calculate cost per liter
  const autoCalcCPL = () => {
    if (formData.total_cost && formData.liters) {
      const cpl = Number(formData.total_cost) / Number(formData.liters);
      setFormData(prev => ({ ...prev, cost_per_liter: cpl.toFixed(3) }));
    }
  };

  // Calculate real consumption between full-tank refills
  const realConsumption = (() => {
    if (!fuelLogs || fuelLogs.length < 2) return null;
    const fullTanks = fuelLogs.filter(l => l.is_full_tank).sort((a, b) => 
      new Date(b.refuel_date).getTime() - new Date(a.refuel_date).getTime()
    );
    if (fullTanks.length < 2) return null;
    const latest = fullTanks[0];
    const previous = fullTanks[1];
    const kmDiff = latest.km_at_refuel - previous.km_at_refuel;
    if (kmDiff <= 0) return null;
    return {
      kmPerLiter: kmDiff / latest.liters,
      litersPer100km: (latest.liters / kmDiff) * 100,
      kmDiff,
      liters: latest.liters,
    };
  })();

  // Get vehicle's estimated consumption
  const vehicle = vehicles?.find(v => v.id === selectedVehicle);
  const estimatedConsumption = vehicle?.avg_consumption_km_per_liter;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Fuel className="h-4 w-4" />
              Registro Rifornimenti
            </span>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" disabled={!selectedVehicle} className="gap-1">
                  <Plus className="h-4 w-4" />
                  Nuovo
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Registra Rifornimento</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Data</Label>
                      <Input type="date" value={formData.refuel_date}
                        onChange={e => setFormData(p => ({ ...p, refuel_date: e.target.value }))} />
                    </div>
                    <div>
                      <Label>Km al rifornimento *</Label>
                      <Input type="number" placeholder="es. 45230" value={formData.km_at_refuel}
                        onChange={e => setFormData(p => ({ ...p, km_at_refuel: e.target.value }))} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Litri *</Label>
                      <Input type="number" step="0.01" placeholder="es. 45.5" value={formData.liters}
                        onChange={e => setFormData(p => ({ ...p, liters: e.target.value }))}
                        onBlur={autoCalcCPL} />
                    </div>
                    <div>
                      <Label>Costo totale € *</Label>
                      <Input type="number" step="0.01" placeholder="es. 85.00" value={formData.total_cost}
                        onChange={e => setFormData(p => ({ ...p, total_cost: e.target.value }))}
                        onBlur={autoCalcCPL} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>€/litro</Label>
                      <Input type="number" step="0.001" value={formData.cost_per_liter}
                        onChange={e => setFormData(p => ({ ...p, cost_per_liter: e.target.value }))} />
                    </div>
                    <div>
                      <Label>Distributore</Label>
                      <Input placeholder="es. Eni" value={formData.station}
                        onChange={e => setFormData(p => ({ ...p, station: e.target.value }))} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={formData.is_full_tank}
                      onCheckedChange={v => setFormData(p => ({ ...p, is_full_tank: v }))} />
                    <Label>Pieno completo</Label>
                  </div>
                  <div>
                    <Label>Note</Label>
                    <Input placeholder="Note opzionali" value={formData.notes}
                      onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))} />
                  </div>
                  <Button onClick={handleSubmit} disabled={createFuelLog.isPending} className="w-full">
                    {createFuelLog.isPending ? "Salvando..." : "Salva Rifornimento"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={selectedVehicle} onValueChange={setSelectedVehicle}>
            <SelectTrigger className="mb-4">
              <SelectValue placeholder="Seleziona veicolo" />
            </SelectTrigger>
            <SelectContent>
              {vehicles?.map(v => (
                <SelectItem key={v.id} value={v.id}>
                  {v.license_plate} — {v.brand} {v.model}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Real vs Estimated comparison */}
          {selectedVehicle && realConsumption && (
            <div className="p-3 rounded-lg border bg-muted/30 mb-4">
              <p className="text-sm font-medium mb-2">Consumo Reale vs Stimato</p>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div>
                  <p className="text-xs text-muted-foreground">Reale</p>
                  <p className="text-lg font-bold">{realConsumption.kmPerLiter.toFixed(1)} km/L</p>
                  <p className="text-xs text-muted-foreground">({realConsumption.litersPer100km.toFixed(1)} L/100km)</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Stimato</p>
                  <p className="text-lg font-bold">{estimatedConsumption?.toFixed(1) || "N/D"} km/L</p>
                  {estimatedConsumption && realConsumption && (
                    <div className="flex items-center justify-center gap-1">
                      {realConsumption.kmPerLiter >= estimatedConsumption ? (
                        <TrendingUp className="h-3 w-3 text-green-500" />
                      ) : (
                        <TrendingDown className="h-3 w-3 text-red-500" />
                      )}
                      <span className={`text-xs ${realConsumption.kmPerLiter >= estimatedConsumption ? "text-green-600" : "text-red-600"}`}>
                        {((realConsumption.kmPerLiter / estimatedConsumption - 1) * 100).toFixed(0)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Fuel log list */}
          {fuelLogs && fuelLogs.length > 0 ? (
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {fuelLogs.map(log => (
                <div key={log.id} className="flex items-center justify-between p-2 rounded border text-sm">
                  <div>
                    <span className="font-medium">{format(new Date(log.refuel_date), "dd/MM/yyyy", { locale: it })}</span>
                    <span className="text-muted-foreground ml-2">{log.liters.toFixed(1)}L</span>
                    {log.is_full_tank && <Badge variant="outline" className="text-xs ml-1">Pieno</Badge>}
                    {log.station && <span className="text-xs text-muted-foreground ml-2">{log.station}</span>}
                  </div>
                  <div className="text-right">
                    <span className="font-medium">€{log.total_cost.toFixed(2)}</span>
                    <span className="text-xs text-muted-foreground block">{log.km_at_refuel.toLocaleString()} km</span>
                  </div>
                </div>
              ))}
            </div>
          ) : selectedVehicle ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nessun rifornimento registrato</p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
