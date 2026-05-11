import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface FinancingBank {
  id: string;
  company_id: string | null;
  name: string;
  code: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const useFinancingBanks = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["financing-banks", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await (supabase
        .from("financing_banks" as any)
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .order("name") as any);

      if (error) throw error;
      return (data || []) as FinancingBank[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useCreateFinancingBank = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (bank: Partial<FinancingBank>) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await (supabase
        .from("financing_banks" as any)
        .insert({ ...bank, company_id: currentCompany.id })
        .select()
        .single() as any);

      if (error) throw error;
      return data as FinancingBank;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financing-banks"] });
      toast.success("Banca creata");
    },
    onError: (error: Error) => {
      toast.error("Errore nella creazione: " + error.message);
    },
  });
};

export const useUpdateFinancingBank = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<FinancingBank> & { id: string }) => {
      const { data: result, error } = await (supabase
        .from("financing_banks" as any)
        .update(data)
        .eq("id", id)
        .select()
        .single() as any);

      if (error) throw error;
      return result as FinancingBank;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financing-banks"] });
      toast.success("Banca aggiornata");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiornamento: " + error.message);
    },
  });
};
