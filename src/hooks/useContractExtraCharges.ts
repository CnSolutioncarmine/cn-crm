import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ContractExtraCharge {
  id: string;
  contract_id: string;
  charge_type: string;
  enabled: boolean;
  rate_type: string | null;
  rate_value: number;
  distance_mode: string | null;
  reduced_rate_enabled: boolean;
  reduced_rate_percent: number;
  reduced_rate_after_minutes: number;
  from_price_list: boolean;
  notes: string | null;
}

export const CHARGE_TYPES = [
  { value: 'travel_time', label: 'Tempo di viaggio' },
  { value: 'call_out', label: 'Diritto di chiamata' },
  { value: 'mileage', label: 'Rimborso chilometrico' },
  { value: 'vehicles', label: 'Automezzi' },
  { value: 'equipment', label: 'Attrezzature' },
  { value: 'services', label: 'Prestazioni' },
  { value: 'parts', label: 'Ricambi' },
  { value: 'consumables', label: 'Consumabili' },
];

export function useContractExtraCharges(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const chargesQuery = useQuery({
    queryKey: ["contract-extra-charges", contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contract_extra_charges")
        .select("*")
        .eq("contract_id", contractId);

      if (error) throw error;
      return data as ContractExtraCharge[];
    },
    enabled: !!contractId,
  });

  const saveCharge = useMutation({
    mutationFn: async (charge: Partial<ContractExtraCharge> & { charge_type: string }) => {
      const existing = chargesQuery.data?.find(c => c.charge_type === charge.charge_type);

      if (existing) {
        const { data, error } = await supabase
          .from("contract_extra_charges")
          .update(charge)
          .eq("id", existing.id)
          .select()
          .single();

        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase
          .from("contract_extra_charges")
          .insert({
            contract_id: contractId,
            company_id: currentCompany?.id,
            ...charge,
          })
          .select()
          .single();

        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-extra-charges", contractId] });
      toast.success("Addebito salvato");
    },
    onError: (error) => {
      toast.error("Errore nel salvataggio: " + error.message);
    },
  });

  const deleteCharge = useMutation({
    mutationFn: async (chargeId: string) => {
      const { error } = await supabase
        .from("contract_extra_charges")
        .delete()
        .eq("id", chargeId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-extra-charges", contractId] });
      toast.success("Addebito eliminato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });

  // Helper to get charge by type
  const getChargeByType = (type: string) => {
    return chargesQuery.data?.find(c => c.charge_type === type);
  };

  return {
    charges: chargesQuery.data || [],
    isLoading: chargesQuery.isLoading,
    saveCharge,
    deleteCharge,
    getChargeByType,
  };
}
