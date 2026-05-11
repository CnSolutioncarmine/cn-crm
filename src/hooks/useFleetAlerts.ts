import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { Vehicle } from "./useVehicles";
import { VerizonVehicleEnriched } from "./useVerizonConnect";
import { isBefore, addDays, format } from "date-fns";

export interface FleetAlert {
  id: string;
  company_id: string | null;
  vehicle_id: string;
  alert_type: string;
  title: string;
  message: string | null;
  severity: string;
  is_read: boolean;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export function useFleetAlerts(unreadOnly = false) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["fleet-alerts", currentCompany?.id, unreadOnly],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      let query = supabase
        .from("fleet_alerts")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (unreadOnly) query = query.eq("is_read", false);

      const { data, error } = await query;
      if (error) throw error;
      return data as FleetAlert[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useMarkAlertRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from("fleet_alerts")
        .update({ is_read: true })
        .eq("id", alertId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["fleet-alerts"] }),
  });
}

export function useCreateFleetAlert() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (alert: {
      vehicle_id: string;
      alert_type: string;
      title: string;
      message?: string;
      severity?: string;
      metadata?: Record<string, unknown>;
    }) => {
      if (!currentCompany?.id) throw new Error("No company");
      const { error } = await supabase.from("fleet_alerts").insert([{
        company_id: currentCompany.id,
        vehicle_id: alert.vehicle_id,
        alert_type: alert.alert_type,
        title: alert.title,
        message: alert.message,
        severity: alert.severity || "warning",
        metadata: alert.metadata as any,
      }]);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["fleet-alerts"] }),
  });
}

/**
 * Check vehicles for alert conditions and create alerts
 */
export function useFleetAlertChecker() {
  const createAlert = useCreateFleetAlert();

  const checkAlerts = async (
    vehicles: Vehicle[],
    enrichedLocations: VerizonVehicleEnriched[],
    mappings: { vehicle_id: string | null; verizon_vehicle_number: string }[]
  ) => {
    for (const vehicle of vehicles) {
      const mapping = mappings.find(m => m.vehicle_id === vehicle.id);
      const verizonData = mapping
        ? enrichedLocations.find(l => l.VehicleNumber === mapping.verizon_vehicle_number)
        : null;

      // 1. Idle engine > 30 min
      if (verizonData?.IdleTime && verizonData.IdleTime > 30) {
        await createAlert.mutateAsync({
          vehicle_id: vehicle.id,
          alert_type: "idle_engine",
          title: `Motore al minimo: ${vehicle.license_plate}`,
          message: `Il veicolo ${vehicle.license_plate} è fermo a motore acceso da ${verizonData.IdleTime} minuti.`,
          severity: verizonData.IdleTime > 60 ? "critical" : "warning",
          metadata: { idle_minutes: verizonData.IdleTime },
        });
      }

      // 2. Expiry warnings (30 days)
      const expiryChecks = [
        { field: vehicle.insurance_expiry, label: "Assicurazione" },
        { field: vehicle.tax_expiry, label: "Bollo" },
        { field: vehicle.revision_expiry, label: "Revisione" },
      ];
      for (const check of expiryChecks) {
        if (check.field && isBefore(new Date(check.field), addDays(new Date(), 30))) {
          await createAlert.mutateAsync({
            vehicle_id: vehicle.id,
            alert_type: "expiry_warning",
            title: `${check.label} in scadenza: ${vehicle.license_plate}`,
            message: `${check.label} scade il ${format(new Date(check.field), "dd/MM/yyyy")}`,
            severity: isBefore(new Date(check.field), new Date()) ? "critical" : "warning",
            metadata: { expiry_type: check.label, expiry_date: check.field },
          });
        }
      }
    }
  };

  return { checkAlerts, isChecking: createAlert.isPending };
}
