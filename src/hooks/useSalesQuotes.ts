import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type QuoteStatus = "bozza" | "inviato" | "accettato" | "rifiutato";
export type MachineType = "mono" | "colore" | "mfp";
export type MachineCondition = "nuovo" | "ricondizionato";

export interface SalesQuote {
  id: string;
  company_id: string | null;
  quote_number: string;
  client_id: string | null;
  client_name: string;
  client_email: string | null;
  client_phone: string | null;
  client_address: string | null;
  brand: string;
  model: string;
  machine_type: MachineType;
  machine_condition: MachineCondition;
  list_price: number;
  discount_percentage: number;
  discount_amount: number;
  final_price: number;
  installation_included: boolean;
  training_included: boolean;
  warranty_months: number;
  extended_warranty_months: number;
  extended_warranty_cost: number;
  old_machine_pickup: boolean;
  old_machine_brand: string | null;
  old_machine_model: string | null;
  old_machine_value: number;
  status: QuoteStatus;
  valid_days: number;
  valid_until: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  client?: { id: string; company_name: string } | null;
}

export interface CreateSalesQuoteData {
  client_id?: string | null;
  client_name: string;
  client_email?: string | null;
  client_phone?: string | null;
  client_address?: string | null;
  brand: string;
  model: string;
  machine_type?: MachineType;
  machine_condition?: MachineCondition;
  list_price: number;
  discount_percentage?: number;
  discount_amount?: number;
  final_price: number;
  installation_included?: boolean;
  training_included?: boolean;
  warranty_months?: number;
  extended_warranty_months?: number;
  extended_warranty_cost?: number;
  old_machine_pickup?: boolean;
  old_machine_brand?: string | null;
  old_machine_model?: string | null;
  old_machine_value?: number;
  notes?: string | null;
  valid_days?: number;
}

export const useSalesQuotes = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["sales_quotes", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("sales_quotes")
        .select("*, client:clients(id, company_name)")
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as SalesQuote[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useSalesQuote = (id: string | null) => {
  return useQuery({
    queryKey: ["sales_quote", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("sales_quotes")
        .select("*, client:clients(id, company_name)")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as SalesQuote;
    },
    enabled: !!id,
  });
};

export const useCreateSalesQuote = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (quoteData: CreateSalesQuoteData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("sales_quotes")
        .insert([{
          company_id: currentCompany.id,
          quote_number: `PV-TEMP-${Date.now()}`,
          client_id: quoteData.client_id || null,
          client_name: quoteData.client_name,
          client_email: quoteData.client_email || null,
          client_phone: quoteData.client_phone || null,
          client_address: quoteData.client_address || null,
          brand: quoteData.brand,
          model: quoteData.model,
          machine_type: quoteData.machine_type || "colore",
          machine_condition: quoteData.machine_condition || "nuovo",
          list_price: quoteData.list_price,
          discount_percentage: quoteData.discount_percentage || 0,
          discount_amount: quoteData.discount_amount || 0,
          final_price: quoteData.final_price,
          installation_included: quoteData.installation_included ?? true,
          training_included: quoteData.training_included ?? false,
          warranty_months: quoteData.warranty_months || 12,
          extended_warranty_months: quoteData.extended_warranty_months || 0,
          extended_warranty_cost: quoteData.extended_warranty_cost || 0,
          old_machine_pickup: quoteData.old_machine_pickup ?? false,
          old_machine_brand: quoteData.old_machine_brand || null,
          old_machine_model: quoteData.old_machine_model || null,
          old_machine_value: quoteData.old_machine_value || 0,
          notes: quoteData.notes || null,
          valid_days: quoteData.valid_days || 30,
        }])
        .select()
        .single();

      if (error) throw error;
      return data as SalesQuote;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales_quotes"] });
      toast.success("Preventivo vendita creato");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del preventivo");
      console.error(error);
    },
  });
};

export const useUpdateSalesQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, client, ...quoteData }: Partial<SalesQuote> & { id: string }) => {
      const { data, error } = await supabase
        .from("sales_quotes")
        .update(quoteData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as SalesQuote;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales_quotes"] });
      toast.success("Preventivo aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento");
      console.error(error);
    },
  });
};

export const useDeleteSalesQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("sales_quotes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales_quotes"] });
      toast.success("Preventivo eliminato");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione");
      console.error(error);
    },
  });
};

export const useUpdateSalesQuoteStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: QuoteStatus }) => {
      const { data, error } = await supabase
        .from("sales_quotes")
        .update({ status })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as SalesQuote;
    },
    onSuccess: (_, { status }) => {
      queryClient.invalidateQueries({ queryKey: ["sales_quotes"] });
      const messages: Record<QuoteStatus, string> = {
        bozza: "Preventivo tornato in bozza",
        inviato: "Preventivo inviato al cliente",
        accettato: "Preventivo accettato!",
        rifiutato: "Preventivo rifiutato",
      };
      toast.success(messages[status]);
    },
    onError: (error) => {
      toast.error("Errore nel cambio stato");
      console.error(error);
    },
  });
};
