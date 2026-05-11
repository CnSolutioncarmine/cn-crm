import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ContractLaborSettings {
  id: string;
  contract_id: string;
  price_list_type: string;
  charge_code: string | null;
  intervention_enabled: boolean;
  installation_enabled: boolean;
  hotline_enabled: boolean;
  remote_assistance_enabled: boolean;
  labor_charge_mode: string;
  min_billable_minutes: number;
  rounding_minutes: number;
  fractional_billing: boolean;
  lab_non_billable_minutes: number;
  lab_min_billable_minutes: number;
  onsite_non_billable_minutes: number;
  onsite_min_billable_minutes: number;
  reduced_rate_enabled: boolean;
  reduced_rate_percent: number;
  reduced_rate_fixed: number;
  reduced_rate_after_minutes: number;
  created_at: string;
  updated_at: string;
}

export function useContractLaborSettings(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ["contract-labor-settings", contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contract_labor_settings")
        .select("*")
        .eq("contract_id", contractId)
        .maybeSingle();

      if (error) throw error;
      return data as ContractLaborSettings | null;
    },
    enabled: !!contractId,
  });

  const saveSettings = useMutation({
    mutationFn: async (settings: Partial<ContractLaborSettings>) => {
      const existing = settingsQuery.data;

      if (existing) {
        const { data, error } = await supabase
          .from("contract_labor_settings")
          .update({
            ...settings,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id)
          .select()
          .single();

        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase
          .from("contract_labor_settings")
          .insert({
            contract_id: contractId,
            company_id: currentCompany?.id,
            ...settings,
          })
          .select()
          .single();

        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-labor-settings", contractId] });
      toast.success("Impostazioni manodopera salvate");
    },
    onError: (error) => {
      toast.error("Errore nel salvataggio: " + error.message);
    },
  });

  return {
    settings: settingsQuery.data,
    isLoading: settingsQuery.isLoading,
    saveSettings,
  };
}
