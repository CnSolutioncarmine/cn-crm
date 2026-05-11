import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ProductCategory = "stampante" | "computer" | "server_networking" | "cancelleria" | "software";

export interface SalesQuoteItem {
  id: string;
  quote_id: string;
  product_category: ProductCategory;
  brand: string | null;
  model: string;
  description: string | null;
  quantity: number;
  // Stampante
  machine_type: "mono" | "colore" | "mfp" | null;
  machine_condition: "nuovo" | "ricondizionato" | null;
  // Computer/Server
  cpu: string | null;
  ram: string | null;
  storage: string | null;
  os: string | null;
  // Software
  license_type: string | null;
  license_duration_months: number | null;
  users_included: number | null;
  // Prezzi
  list_price: number;
  discount_percentage: number | null;
  discount_amount: number | null;
  final_price: number;
  warranty_months: number | null;
  notes: string | null;
  attach_brochure: boolean;
  attach_datasheet: boolean;
  created_at: string;
}

export interface CreateSalesQuoteItemData {
  quote_id: string;
  product_category?: ProductCategory;
  brand?: string;
  model: string;
  description?: string;
  quantity?: number;
  machine_type?: "mono" | "colore" | "mfp";
  machine_condition?: "nuovo" | "ricondizionato";
  cpu?: string;
  ram?: string;
  storage?: string;
  os?: string;
  license_type?: string;
  license_duration_months?: number;
  users_included?: number;
  list_price?: number;
  discount_percentage?: number;
  discount_amount?: number;
  final_price?: number;
  warranty_months?: number;
  notes?: string;
  attach_brochure?: boolean;
  attach_datasheet?: boolean;
}

export const useSalesQuoteItems = (quoteId?: string) => {
  return useQuery({
    queryKey: ["sales_quote_items", quoteId],
    queryFn: async () => {
      if (!quoteId) return [];
      const { data, error } = await supabase
        .from("sales_quote_items")
        .select("*")
        .eq("quote_id", quoteId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as SalesQuoteItem[];
    },
    enabled: !!quoteId,
  });
};

export const useCreateSalesQuoteItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (itemData: CreateSalesQuoteItemData) => {
      const { data, error } = await supabase
        .from("sales_quote_items")
        .insert([itemData])
        .select()
        .single();

      if (error) throw error;
      return data as SalesQuoteItem;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["sales_quote_items", data.quote_id] });
      toast.success("Prodotto aggiunto");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiunta del prodotto");
      console.error(error);
    },
  });
};

export const useUpdateSalesQuoteItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...itemData }: Partial<SalesQuoteItem> & { id: string }) => {
      const { data, error } = await supabase
        .from("sales_quote_items")
        .update(itemData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as SalesQuoteItem;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["sales_quote_items", data.quote_id] });
      toast.success("Prodotto aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del prodotto");
      console.error(error);
    },
  });
};

export const useDeleteSalesQuoteItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, quoteId }: { id: string; quoteId: string }) => {
      const { error } = await supabase.from("sales_quote_items").delete().eq("id", id);
      if (error) throw error;
      return quoteId;
    },
    onSuccess: (quoteId) => {
      queryClient.invalidateQueries({ queryKey: ["sales_quote_items", quoteId] });
      toast.success("Prodotto rimosso");
    },
    onError: (error) => {
      toast.error("Errore nella rimozione del prodotto");
      console.error(error);
    },
  });
};
