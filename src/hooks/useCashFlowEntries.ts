import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useToast } from "@/hooks/use-toast";

export interface CashFlowEntry {
  id: string;
  company_id: string | null;
  entry_type: "income" | "expense" | "forecast";
  category: string;
  description: string | null;
  amount: number;
  entry_date: string;
  is_recurring: boolean | null;
  recurring_period: "monthly" | "quarterly" | "yearly" | null;
  source_type: "contract" | "invoice" | "expense" | "manual" | null;
  source_id: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export type CashFlowEntryInput = Omit<CashFlowEntry, "id" | "created_at" | "updated_at">;

export const EXPENSE_CATEGORIES = [
  { value: "affitto", label: "Affitto" },
  { value: "utenze", label: "Utenze (luce, gas, acqua, internet)" },
  { value: "stipendi", label: "Stipendi e costi personale" },
  { value: "contributi", label: "Contributi (INPS, INAIL)" },
  { value: "manutenzione", label: "Manutenzione attrezzature" },
  { value: "software", label: "Software e licenze" },
  { value: "marketing", label: "Marketing e pubblicità" },
  { value: "consulenze", label: "Consulenze (commercialista, legale)" },
  { value: "assicurazioni", label: "Assicurazioni" },
  { value: "leasing", label: "Leasing e rate" },
  { value: "tasse", label: "Tasse e imposte" },
  { value: "forniture", label: "Forniture ufficio" },
  { value: "viaggi", label: "Viaggi e trasferte" },
  { value: "formazione", label: "Formazione" },
  { value: "altro_costo", label: "Altro costo" },
];

export const INCOME_CATEGORIES = [
  { value: "vendita_prodotti", label: "Vendita prodotti" },
  { value: "servizi", label: "Prestazioni di servizi" },
  { value: "noleggio", label: "Canoni di noleggio" },
  { value: "manutenzione_contratti", label: "Contratti manutenzione" },
  { value: "rimborsi", label: "Rimborsi ricevuti" },
  { value: "interessi", label: "Interessi attivi" },
  { value: "altro_entrata", label: "Altra entrata" },
];

export function useCashFlowEntries(filters?: {
  entryType?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
}) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["cash-flow-entries", currentCompany?.id, filters],
    queryFn: async () => {
      let query = supabase
        .from("cash_flow_entries")
        .select("*")
        .order("entry_date", { ascending: false });

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      if (filters?.entryType && filters.entryType !== "all") {
        query = query.eq("entry_type", filters.entryType);
      }

      if (filters?.category && filters.category !== "all") {
        query = query.eq("category", filters.category);
      }

      if (filters?.startDate) {
        query = query.gte("entry_date", filters.startDate);
      }

      if (filters?.endDate) {
        query = query.lte("entry_date", filters.endDate);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as CashFlowEntry[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateCashFlowEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (entry: Omit<CashFlowEntryInput, "company_id">) => {
      const { data, error } = await supabase
        .from("cash_flow_entries")
        .insert({
          ...entry,
          company_id: currentCompany?.id,
          source_type: "manual",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cash-flow-entries"] });
      queryClient.invalidateQueries({ queryKey: ["cash-flow-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["monthly-revenue"] });
      toast({
        title: "Voce aggiunta",
        description: "La voce è stata registrata correttamente.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile aggiungere la voce: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateCashFlowEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...entry }: Partial<CashFlowEntry> & { id: string }) => {
      const { data, error } = await supabase
        .from("cash_flow_entries")
        .update({
          ...entry,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cash-flow-entries"] });
      queryClient.invalidateQueries({ queryKey: ["cash-flow-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["monthly-revenue"] });
      toast({
        title: "Voce aggiornata",
        description: "Le modifiche sono state salvate.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile aggiornare la voce: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useDeleteCashFlowEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("cash_flow_entries")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cash-flow-entries"] });
      queryClient.invalidateQueries({ queryKey: ["cash-flow-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["monthly-revenue"] });
      toast({
        title: "Voce eliminata",
        description: "La voce è stata rimossa.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare la voce: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useCostsSummary() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["costs-summary", currentCompany?.id],
    queryFn: async () => {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
      
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split("T")[0];
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split("T")[0];

      // Current month costs
      const { data: currentMonthData, error: currentError } = await supabase
        .from("cash_flow_entries")
        .select("*")
        .eq("company_id", currentCompany?.id)
        .eq("entry_type", "expense")
        .gte("entry_date", startOfMonth)
        .lte("entry_date", endOfMonth);

      if (currentError) throw currentError;

      // Last month costs
      const { data: lastMonthData, error: lastError } = await supabase
        .from("cash_flow_entries")
        .select("*")
        .eq("company_id", currentCompany?.id)
        .eq("entry_type", "expense")
        .gte("entry_date", startOfLastMonth)
        .lte("entry_date", endOfLastMonth);

      if (lastError) throw lastError;

      // Recurring costs
      const { data: recurringData, error: recurringError } = await supabase
        .from("cash_flow_entries")
        .select("*")
        .eq("company_id", currentCompany?.id)
        .eq("entry_type", "expense")
        .eq("is_recurring", true);

      if (recurringError) throw recurringError;

      const currentMonthTotal = currentMonthData?.reduce((sum, e) => sum + Number(e.amount), 0) || 0;
      const lastMonthTotal = lastMonthData?.reduce((sum, e) => sum + Number(e.amount), 0) || 0;
      
      const fixedMonthly = recurringData?.filter(e => e.recurring_period === "monthly")
        .reduce((sum, e) => sum + Number(e.amount), 0) || 0;
      
      const variableThisMonth = currentMonthData?.filter(e => !e.is_recurring)
        .reduce((sum, e) => sum + Number(e.amount), 0) || 0;

      const annualProjection = fixedMonthly * 12 + variableThisMonth * 12;

      const trend = lastMonthTotal > 0 
        ? ((currentMonthTotal - lastMonthTotal) / lastMonthTotal) * 100 
        : 0;

      return {
        fixedMonthly,
        variableThisMonth,
        totalThisMonth: currentMonthTotal,
        annualProjection,
        trend,
        recurringCount: recurringData?.length || 0,
      };
    },
    enabled: !!currentCompany?.id,
  });
}
