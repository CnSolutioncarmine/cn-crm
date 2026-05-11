import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Wrench, AlertTriangle, CheckCircle } from "lucide-react";
import { differenceInMonths, format } from "date-fns";
import { it } from "date-fns/locale";
import { useVehicles, Vehicle, useVehicleMaintenanceLogs } from "@/hooks/useVehicles";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";

interface MaintenanceAlert {
  vehicleId: string;
  licensePlate: string;
  type: string;
  severity: "ok" | "warning" | "critical";
  message: string;
  kmRemaining?: number;
  monthsRemaining?: number;
}

const DEFAULT_THRESHOLDS = [
  { type: "Tagliando", intervalKm: 15000, intervalMonths: 12 },
  { type: "Cambio olio", intervalKm: 10000, intervalMonths: 6 },
  { type: "Controllo freni", intervalKm: 30000, intervalMonths: 24 },
  { type: "Cambio pneumatici", intervalKm: 40000, intervalMonths: 36 },
];

export function PredictiveMaintenanceAlerts() {
  const { currentCompany } = useCompanyContext();
  const { data: vehicles } = useVehicles();

  // Fetch custom thresholds
  const { data: customThresholds } = useQuery({
    queryKey: ["maintenance-thresholds", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from("vehicle_maintenance_thresholds")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true);
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentCompany?.id,
  });

  // Fetch all maintenance logs
  const { data: allLogs } = useQuery({
    queryKey: ["all-maintenance-logs", currentCompany?.id],
    queryFn: async () => {
      if (!vehicles) return [];
      const ids = vehicles.map(v => v.id);
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from("vehicle_maintenance_log")
        .select("*")
        .in("vehicle_id", ids)
        .order("maintenance_date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!vehicles && vehicles.length > 0,
  });

  const alerts = useMemo(() => {
    if (!vehicles) return [];
    const result: MaintenanceAlert[] = [];

    for (const vehicle of vehicles) {
      if (vehicle.status === "dismesso") continue;

      const vehicleLogs = allLogs?.filter(l => l.vehicle_id === vehicle.id) || [];
      const thresholds = customThresholds?.filter(t => !t.vehicle_id || t.vehicle_id === vehicle.id) || [];
      const effectiveThresholds = thresholds.length > 0
        ? thresholds.map(t => ({ type: t.maintenance_type, intervalKm: t.interval_km || 15000, intervalMonths: t.interval_months || 12 }))
        : DEFAULT_THRESHOLDS;

      for (const threshold of effectiveThresholds) {
        const lastLog = vehicleLogs.find(l => l.maintenance_type.toLowerCase().includes(threshold.type.toLowerCase()));
        const lastKm = lastLog?.km_at_maintenance || 0;
        const lastDate = lastLog?.maintenance_date ? new Date(lastLog.maintenance_date) : null;
        const currentKm = vehicle.current_km || 0;

        // Check km-based threshold
        const kmSinceLast = currentKm - lastKm;
        const kmRemaining = threshold.intervalKm - kmSinceLast;

        // Check time-based threshold
        const monthsSinceLast = lastDate ? differenceInMonths(new Date(), lastDate) : 999;
        const monthsRemaining = threshold.intervalMonths - monthsSinceLast;

        let severity: "ok" | "warning" | "critical" = "ok";
        let message = "";

        if (kmRemaining <= 0 || monthsRemaining <= 0) {
          severity = "critical";
          message = `${threshold.type} SCADUTO`;
          if (kmRemaining <= 0) message += ` (${Math.abs(kmRemaining)} km oltre)`;
          if (monthsRemaining <= 0) message += ` (${Math.abs(monthsRemaining)} mesi oltre)`;
        } else if (kmRemaining <= 2000 || monthsRemaining <= 1) {
          severity = "warning";
          message = `${threshold.type} imminente: ${kmRemaining} km / ${monthsRemaining} mesi rimanenti`;
        } else {
          continue; // Skip OK items
        }

        result.push({
          vehicleId: vehicle.id,
          licensePlate: vehicle.license_plate,
          type: threshold.type,
          severity,
          message,
          kmRemaining,
          monthsRemaining,
        });
      }
    }

    return result.sort((a, b) => {
      const sev = { critical: 0, warning: 1, ok: 2 };
      return sev[a.severity] - sev[b.severity];
    });
  }, [vehicles, allLogs, customThresholds]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Wrench className="h-4 w-4" />
          Manutenzione Predittiva
          {alerts.filter(a => a.severity === "critical").length > 0 && (
            <Badge variant="destructive" className="ml-2">
              {alerts.filter(a => a.severity === "critical").length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <div className="text-center py-4">
            <CheckCircle className="h-6 w-6 text-green-500 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Tutti i veicoli sono in regola</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {alerts.map((alert, i) => (
              <div
                key={`${alert.vehicleId}-${alert.type}-${i}`}
                className={`flex items-start gap-3 p-3 rounded-lg border ${
                  alert.severity === "critical" ? "border-destructive/50 bg-destructive/5" : "border-orange-200 bg-orange-50 dark:bg-orange-950/10"
                }`}
              >
                <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${
                  alert.severity === "critical" ? "text-destructive" : "text-orange-500"
                }`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-xs">{alert.licensePlate}</Badge>
                    <Badge variant={alert.severity === "critical" ? "destructive" : "secondary"} className="text-xs">
                      {alert.severity === "critical" ? "Scaduto" : "Imminente"}
                    </Badge>
                  </div>
                  <p className="text-sm mt-1">{alert.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
