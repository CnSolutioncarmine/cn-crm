import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface VehicleDailyStat {
  id: string;
  company_id: string | null;
  vehicle_id: string;
  stat_date: string;
  odometer_km: number | null;
  daily_distance_km: number | null;
  engine_minutes: number | null;
  idle_minutes: number | null;
  estimated_fuel_cost: number | null;
  fuel_liters: number | null;
  verizon_vehicle_number: string | null;
  created_at: string;
}

export function useFleetDailyStats(fromDate?: string, toDate?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["fleet-daily-stats", currentCompany?.id, fromDate, toDate],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      let query = supabase
        .from("vehicle_daily_stats")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("stat_date", { ascending: false });

      if (fromDate) query = query.gte("stat_date", fromDate);
      if (toDate) query = query.lte("stat_date", toDate);

      const { data, error } = await query;
      if (error) throw error;
      return data as VehicleDailyStat[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useSaveFleetDailyStats() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (stats: Omit<VehicleDailyStat, "id" | "created_at">[]) => {
      if (!currentCompany?.id) throw new Error("No company");
      const rows = stats.map(s => ({ ...s, company_id: currentCompany.id }));
      const { error } = await supabase
        .from("vehicle_daily_stats")
        .upsert(rows, { onConflict: "vehicle_id,stat_date" });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fleet-daily-stats"] });
    },
    onError: (e) => toast.error("Errore salvataggio stats: " + e.message),
  });
}
