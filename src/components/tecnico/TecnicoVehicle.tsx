import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Car, Fuel, AlertTriangle, Calendar, Gauge, Wrench, TrendingDown } from "lucide-react";
import { format, differenceInDays, isPast } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";

function useMyVehicle(employeeId?: string) {
  return useQuery({
    queryKey: ["my_vehicle", employeeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_vehicles")
        .select("*")
        .eq("assigned_employee_id", employeeId!)
        .eq("status", "attivo")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!employeeId,
  });
}

function useRecentFuelLogs(vehicleId?: string) {
  return useQuery({
    queryKey: ["fuel_logs", vehicleId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vehicle_fuel_log")
        .select("*")
        .eq("vehicle_id", vehicleId!)
        .order("refuel_date", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
    enabled: !!vehicleId,
  });
}

function useMaintenanceHistory(vehicleId?: string) {
  return useQuery({
    queryKey: ["maintenance_history", vehicleId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vehicle_maintenance_log")
        .select("*")
        .eq("vehicle_id", vehicleId!)
        .order("maintenance_date", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
    enabled: !!vehicleId,
  });
}

function DeadlineBadge({ label, date }: { label: string; date: string | null }) {
  if (!date) return null;
  const d = new Date(date);
  const days = differenceInDays(d, new Date());
  const expired = isPast(d);
  const variant = expired ? "destructive" : days <= 30 ? "secondary" : "outline";
  const className = !expired && days <= 30 ? "bg-yellow-500 text-white border-yellow-500" : "";
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Badge variant={variant} className={className}>
        {expired ? "Scaduto" : format(d, "dd/MM/yyyy")}
      </Badge>
    </div>
  );
}

export function TecnicoVehicle() {
  const { data: employee } = useCurrentEmployee();
  const { data: vehicle, isLoading } = useMyVehicle(employee?.id);
  const { data: fuelLogs } = useRecentFuelLogs(vehicle?.id);
  const { data: maintenanceLogs } = useMaintenanceHistory(vehicle?.id);
  const queryClient = useQueryClient();

  const [showFuelForm, setShowFuelForm] = useState(false);
  const [showFaultForm, setShowFaultForm] = useState(false);
  const [showMaintenance, setShowMaintenance] = useState(false);
  const [fuelData, setFuelData] = useState({ km: "", liters: "", cost: "", station: "" });
  const [faultDescription, setFaultDescription] = useState("");
  const [faultSeverity, setFaultSeverity] = useState("media");

  // Calculate fuel consumption
  const fuelChartData = (fuelLogs || []).slice(0, 5).reverse().map((log: any, idx: number, arr: any[]) => {
    let kmPerLiter = 0;
    if (idx > 0 && arr[idx - 1].km_at_refuel && log.km_at_refuel) {
      const kmDiff = log.km_at_refuel - arr[idx - 1].km_at_refuel;
      kmPerLiter = kmDiff > 0 && log.liters > 0 ? Math.round((kmDiff / log.liters) * 10) / 10 : 0;
    }
    return {
      date: format(new Date(log.refuel_date), "dd/MM"),
      kmL: kmPerLiter,
      liters: log.liters,
    };
  });

  const avgConsumption = fuelChartData.filter(d => d.kmL > 0).length > 0
    ? (fuelChartData.filter(d => d.kmL > 0).reduce((s, d) => s + d.kmL, 0) / fuelChartData.filter(d => d.kmL > 0).length).toFixed(1)
    : null;

  const kmSinceService = vehicle?.current_km && vehicle?.last_service_date
    ? vehicle.current_km - (vehicle as any).last_service_km || null
    : null;

  const addFuel = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("vehicle_fuel_log").insert([{
        vehicle_id: vehicle!.id,
        refuel_date: new Date().toISOString().split("T")[0],
        km_at_refuel: parseInt(fuelData.km),
        liters: parseFloat(fuelData.liters),
        total_cost: parseFloat(fuelData.cost),
        station: fuelData.station || null,
        employee_id: employee!.id,
      }]);
      if (error) throw error;
      await supabase.from("company_vehicles").update({ current_km: parseInt(fuelData.km) }).eq("id", vehicle!.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fuel_logs"] });
      queryClient.invalidateQueries({ queryKey: ["my_vehicle"] });
      setShowFuelForm(false);
      setFuelData({ km: "", liters: "", cost: "", station: "" });
      toast.success("Rifornimento registrato");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reportFault = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("vehicle_maintenance_log").insert([{
        vehicle_id: vehicle!.id,
        maintenance_type: "segnalazione_guasto",
        description: `[${faultSeverity.toUpperCase()}] ${faultDescription}`,
        maintenance_date: new Date().toISOString().split("T")[0],
        performed_by: employee!.first_name + " " + employee!.last_name,
      }]);
      if (error) throw error;
    },
    onSuccess: () => {
      setShowFaultForm(false);
      setFaultDescription("");
      setFaultSeverity("media");
      toast.success("Guasto segnalato");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="p-4 space-y-4"><Skeleton className="h-40" /><Skeleton className="h-32" /></div>;
  if (!vehicle) return (
    <div className="p-4 text-center py-20 text-muted-foreground">
      <Car className="h-12 w-12 mx-auto mb-3 opacity-50" />
      <p>Nessun veicolo assegnato</p>
    </div>
  );

  return (
    <div className="p-4 space-y-4">
      {/* Vehicle Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Car className="h-5 w-5" /> {vehicle.brand} {vehicle.model}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Targa</span>
            <span className="font-mono font-bold">{vehicle.license_plate}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Km attuali</span>
            <span>{vehicle.current_km?.toLocaleString() ?? "N/D"} km</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Carburante</span>
            <span className="capitalize">{vehicle.fuel_type ?? "N/D"}</span>
          </div>
          {avgConsumption && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Consumo medio</span>
              <span className="font-medium">{avgConsumption} km/L</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fuel consumption chart */}
      {fuelChartData.filter(d => d.kmL > 0).length >= 2 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingDown className="h-5 w-5" /> Consumo Carburante
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={fuelChartData.filter(d => d.kmL > 0)}>
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} width={30} />
                <Tooltip formatter={(v: number) => [`${v} km/L`, "Consumo"]} />
                <Bar dataKey="kmL" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Deadlines */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Calendar className="h-5 w-5" /> Scadenze
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <DeadlineBadge label="Assicurazione" date={vehicle.insurance_expiry} />
          <DeadlineBadge label="Bollo" date={vehicle.tax_expiry} />
          <DeadlineBadge label="Revisione" date={vehicle.revision_expiry} />
          <DeadlineBadge label="Ultimo tagliando" date={vehicle.last_service_date} />
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => setShowFuelForm(!showFuelForm)}>
          <Fuel className="h-4 w-4 mr-2" /> Rifornimento
        </Button>
        <Button variant="destructive" className="flex-1" onClick={() => setShowFaultForm(!showFaultForm)}>
          <AlertTriangle className="h-4 w-4 mr-2" /> Guasto
        </Button>
      </div>

      <Button variant="outline" className="w-full" onClick={() => setShowMaintenance(!showMaintenance)}>
        <Wrench className="h-4 w-4 mr-2" /> Storico Manutenzioni
      </Button>

      {/* Fuel Form */}
      {showFuelForm && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Km attuali</Label><Input type="number" value={fuelData.km} onChange={e => setFuelData(p => ({ ...p, km: e.target.value }))} /></div>
              <div><Label>Litri</Label><Input type="number" step="0.01" value={fuelData.liters} onChange={e => setFuelData(p => ({ ...p, liters: e.target.value }))} /></div>
              <div><Label>Costo €</Label><Input type="number" step="0.01" value={fuelData.cost} onChange={e => setFuelData(p => ({ ...p, cost: e.target.value }))} /></div>
              <div><Label>Stazione</Label><Input value={fuelData.station} onChange={e => setFuelData(p => ({ ...p, station: e.target.value }))} /></div>
            </div>
            <Button className="w-full" onClick={() => addFuel.mutate()} disabled={!fuelData.km || !fuelData.liters || !fuelData.cost || addFuel.isPending}>
              Salva Rifornimento
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Fault Form with severity */}
      {showFaultForm && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div>
              <Label>Gravità</Label>
              <Select value={faultSeverity} onValueChange={setFaultSeverity}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bassa">Bassa</SelectItem>
                  <SelectItem value="media">Media</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Descrizione guasto</Label><Input value={faultDescription} onChange={e => setFaultDescription(e.target.value)} placeholder="Descrivi il problema..." /></div>
            <Button variant="destructive" className="w-full" onClick={() => reportFault.mutate()} disabled={!faultDescription || reportFault.isPending}>
              Invia Segnalazione
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Maintenance History */}
      {showMaintenance && maintenanceLogs && maintenanceLogs.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Wrench className="h-5 w-5" /> Ultime Manutenzioni
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {maintenanceLogs.map((log: any) => (
              <div key={log.id} className="flex justify-between text-sm border-b border-border pb-2 last:border-0">
                <div>
                  <p className="font-medium capitalize">{log.maintenance_type?.replace(/_/g, " ")}</p>
                  <p className="text-xs text-muted-foreground">{log.description}</p>
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                  {format(new Date(log.maintenance_date), "dd MMM", { locale: it })}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recent Fuel Logs */}
      {fuelLogs && fuelLogs.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Gauge className="h-5 w-5" /> Ultimi Rifornimenti
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {fuelLogs.slice(0, 5).map((log: any) => (
              <div key={log.id} className="flex justify-between text-sm border-b border-border pb-2 last:border-0">
                <div>
                  <p className="font-medium">{format(new Date(log.refuel_date), "dd MMM", { locale: it })}</p>
                  <p className="text-xs text-muted-foreground">{log.liters}L - {log.station || "N/D"}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium">€{log.total_cost?.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">{log.km_at_refuel?.toLocaleString()} km</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
