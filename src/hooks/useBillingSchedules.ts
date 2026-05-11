import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type BillingType = "canone" | "copie" | "entrambi";
export type BillingFrequency = "mensile" | "bimestrale" | "trimestrale" | "quadrimestrale" | "semestrale" | "annuale";

export interface BillingSchedule {
  id: string;
  company_id: string | null;
  contract_id: string;
  billing_type: BillingType;
  frequency: BillingFrequency;
  next_billing_date: string;
  last_billing_date: string | null;
  last_invoice_id: string | null;
  is_active: boolean;
  billing_day: number | null;
  advance_billing: boolean;
  created_at: string;
  updated_at: string;
  // Joined
  contract?: {
    id: string;
    contract_number: string;
    monthly_fee: number;
    client: {
      id: string;
      company_name: string;
    } | null;
  } | null;
}

export interface CreateBillingScheduleData {
  contract_id: string;
  billing_type: BillingType;
  frequency: BillingFrequency;
  next_billing_date: string;
  billing_day?: number | null;
  advance_billing?: boolean;
}

export const useBillingSchedules = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["billing-schedules", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("billing_schedules")
        .select(`
          *,
          contract:contracts(
            id, 
            contract_number, 
            monthly_fee,
            client:clients!contracts_client_id_fkey(id, company_name)
          )
        `)
        .eq("company_id", currentCompany.id)
        .order("next_billing_date", { ascending: true });

      if (error) throw error;
      return data as BillingSchedule[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useDueBillingSchedules = () => {
  const { currentCompany } = useCompanyContext();
  const today = new Date().toISOString().split("T")[0];

  return useQuery({
    queryKey: ["billing-schedules", "due", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("billing_schedules")
        .select(`
          *,
          contract:contracts(
            id, 
            contract_number, 
            monthly_fee,
            client:clients!contracts_client_id_fkey(id, company_name)
          )
        `)
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .lte("next_billing_date", today)
        .order("next_billing_date", { ascending: true });

      if (error) throw error;
      return data as BillingSchedule[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useCreateBillingSchedule = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (scheduleData: CreateBillingScheduleData) => {
      const { data, error } = await supabase
        .from("billing_schedules")
        .insert({
          ...scheduleData,
          company_id: currentCompany?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data as BillingSchedule;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing-schedules"] });
      toast.success("Programmazione fatturazione creata");
    },
    onError: (error) => {
      toast.error("Errore nella creazione della programmazione");
      console.error(error);
    },
  });
};

export const useUpdateBillingSchedule = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...scheduleData }: Partial<BillingSchedule> & { id: string }) => {
      const { data, error } = await supabase
        .from("billing_schedules")
        .update(scheduleData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as BillingSchedule;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing-schedules"] });
      toast.success("Programmazione aggiornata");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento");
      console.error(error);
    },
  });
};

export const useDeleteBillingSchedule = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("billing_schedules")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing-schedules"] });
      toast.success("Programmazione eliminata");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione");
      console.error(error);
    },
  });
};

// Helper per calcolare la prossima data di fatturazione
export const getNextBillingDate = (
  currentDate: Date,
  frequency: BillingFrequency,
  billingDay?: number
): Date => {
  const next = new Date(currentDate);
  const day = billingDay || next.getDate();

  switch (frequency) {
    case "mensile":
      next.setMonth(next.getMonth() + 1);
      break;
    case "bimestrale":
      next.setMonth(next.getMonth() + 2);
      break;
    case "trimestrale":
      next.setMonth(next.getMonth() + 3);
      break;
    case "quadrimestrale":
      next.setMonth(next.getMonth() + 4);
      break;
    case "semestrale":
      next.setMonth(next.getMonth() + 6);
      break;
    case "annuale":
      next.setFullYear(next.getFullYear() + 1);
      break;
  }

  // Set the billing day
  const lastDayOfMonth = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(day, lastDayOfMonth));

  return next;
};
