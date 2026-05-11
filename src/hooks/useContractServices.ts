import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";

export interface PreferredDays {
  [key: string]: boolean;
  mon: boolean;
  tue: boolean;
  wed: boolean;
  thu: boolean;
  fri: boolean;
  sat: boolean;
  sun: boolean;
  holiday: boolean;
}

export interface ContractService {
  id: string;
  contract_id: string;
  company_id: string | null;
  service_code: string;
  service_code_2: string | null;
  service_name: string;
  quantity: number;
  recurrence: string;
  preferred_days: PreferredDays;
  alert_days: number;
  billing_type: string;
  payment_method: string | null;
  single_charge: boolean;
  service_delivery_on: string;
  unit_price: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateContractServiceInput {
  contract_id: string;
  service_code: string;
  service_code_2?: string;
  service_name: string;
  quantity?: number;
  recurrence?: string;
  preferred_days?: PreferredDays;
  alert_days?: number;
  billing_type?: string;
  payment_method?: string;
  single_charge?: boolean;
  service_delivery_on?: string;
  unit_price?: number;
  is_active?: boolean;
}

export function useContractServices(contractId: string | undefined) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["contract-services", contractId, currentCompany?.id],
    queryFn: async () => {
      if (!contractId) return [];

      let query = supabase
        .from("contract_services")
        .select("*")
        .eq("contract_id", contractId)
        .order("created_at", { ascending: true });

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []).map((item) => ({
        ...item,
        preferred_days: (item.preferred_days as unknown as PreferredDays) || {
          mon: false, tue: false, wed: false, thu: false, fri: false, sat: false, sun: false, holiday: false
        },
      })) as ContractService[];
    },
    enabled: !!contractId,
  });
}

export function useCreateContractService() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: CreateContractServiceInput) => {
      const preferredDays = input.preferred_days || {
        mon: false, tue: false, wed: false, thu: false, fri: false, sat: false, sun: false, holiday: false
      };
      
      const { data, error } = await supabase
        .from("contract_services")
        .insert({
          contract_id: input.contract_id,
          service_code: input.service_code,
          service_code_2: input.service_code_2,
          service_name: input.service_name,
          quantity: input.quantity,
          recurrence: input.recurrence,
          preferred_days: preferredDays as unknown as Json,
          alert_days: input.alert_days,
          billing_type: input.billing_type,
          payment_method: input.payment_method,
          single_charge: input.single_charge,
          service_delivery_on: input.service_delivery_on,
          unit_price: input.unit_price,
          is_active: input.is_active,
          company_id: currentCompany?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["contract-services", variables.contract_id],
      });
      toast.success("Servizio creato con successo");
    },
    onError: (error) => {
      console.error("Error creating contract service:", error);
      toast.error("Errore nella creazione del servizio");
    },
  });
}

export function useUpdateContractService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      contractId,
      preferred_days,
      ...updates
    }: Partial<ContractService> & { id: string; contractId: string }) => {
      const updateData: Record<string, unknown> = { ...updates };
      if (preferred_days) {
        updateData.preferred_days = preferred_days as unknown as Json;
      }
      
      const { data, error } = await supabase
        .from("contract_services")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return { ...data, contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["contract-services", data.contractId],
      });
      toast.success("Servizio aggiornato con successo");
    },
    onError: (error) => {
      console.error("Error updating contract service:", error);
      toast.error("Errore nell'aggiornamento del servizio");
    },
  });
}

export function useDeleteContractService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      contractId,
    }: {
      id: string;
      contractId: string;
    }) => {
      const { error } = await supabase
        .from("contract_services")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["contract-services", data.contractId],
      });
      toast.success("Servizio eliminato con successo");
    },
    onError: (error) => {
      console.error("Error deleting contract service:", error);
      toast.error("Errore nell'eliminazione del servizio");
    },
  });
}
