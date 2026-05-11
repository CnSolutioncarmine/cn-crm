import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ProductCategory = "stampante" | "computer" | "server_networking" | "cancelleria" | "software";
export type PeriodicityType = "mensile" | "trimestrale" | "semestrale" | "annuale" | "biennale" | "quinquennale";

export interface RentalQuoteItem {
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
  machine_value: number | null;
  copy_cost_bw: number | null;
  copy_cost_color: number | null;
  included_copies_bw: number | null;
  included_copies_color: number | null;
  soglia_assoluta_mono: number | null;
  soglia_assoluta_colore: number | null;
  periodicita_copie: PeriodicityType | null;
  periodicita_canone: PeriodicityType | null;
  // Computer/Server
  cpu: string | null;
  ram: string | null;
  storage: string | null;
  os: string | null;
  // Software
  license_type: string | null;
  license_duration_months: number | null;
  users_included: number | null;
  // Costi
  monthly_fee: number;
  unit_price: number | null;
  notes: string | null;
  attach_brochure: boolean;
  attach_datasheet: boolean;
  // New fields - per-item copies
  eccedenza_bw: number | null;
  eccedenza_colore: number | null;
  eccedenza_scansioni: number | null;
  conguaglio_copie_bw: string | null;
  conguaglio_copie_colore: string | null;
  conguaglio_eccedenze: string | null;
  soglia_bw: number | null;
  soglia_colore: number | null;
  omaggi: string | null;
  // New fields - billing/type
  frequenza_fatturazione: string | null;
  nr_rate: number | null;
  tipo: string | null;
  list_price: number | null;
  discount_percentage: number | null;
  final_price: number | null;
  created_at: string;
}

export interface CreateRentalQuoteItemData {
  quote_id: string;
  product_category?: ProductCategory;
  brand?: string;
  model: string;
  description?: string;
  quantity?: number;
  machine_type?: "mono" | "colore" | "mfp";
  machine_condition?: "nuovo" | "ricondizionato";
  machine_value?: number;
  copy_cost_bw?: number;
  copy_cost_color?: number;
  included_copies_bw?: number;
  included_copies_color?: number;
  soglia_assoluta_mono?: number;
  soglia_assoluta_colore?: number;
  periodicita_copie?: PeriodicityType;
  periodicita_canone?: PeriodicityType;
  cpu?: string;
  ram?: string;
  storage?: string;
  os?: string;
  license_type?: string;
  license_duration_months?: number;
  users_included?: number;
  monthly_fee?: number;
  unit_price?: number;
  notes?: string;
  attach_brochure?: boolean;
  attach_datasheet?: boolean;
  // New fields
  eccedenza_bw?: number;
  eccedenza_colore?: number;
  eccedenza_scansioni?: number;
  conguaglio_copie_bw?: string;
  conguaglio_copie_colore?: string;
  conguaglio_eccedenze?: string;
  soglia_bw?: number;
  soglia_colore?: number;
  omaggi?: string;
  frequenza_fatturazione?: string;
  nr_rate?: number;
  tipo?: string;
  list_price?: number;
  discount_percentage?: number;
  final_price?: number;
}

export const useRentalQuoteItems = (quoteId?: string) => {
  return useQuery({
    queryKey: ["rental_quote_items", quoteId],
    queryFn: async () => {
      if (!quoteId) return [];
      const { data, error } = await supabase
        .from("rental_quote_items")
        .select("*")
        .eq("quote_id", quoteId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as RentalQuoteItem[];
    },
    enabled: !!quoteId,
  });
};

export const useCreateRentalQuoteItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (itemData: CreateRentalQuoteItemData) => {
      const { data, error } = await supabase
        .from("rental_quote_items")
        .insert([itemData])
        .select()
        .single();

      if (error) throw error;
      return data as RentalQuoteItem;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["rental_quote_items", data.quote_id] });
      toast.success("Prodotto aggiunto");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiunta del prodotto");
      console.error(error);
    },
  });
};

export const useUpdateRentalQuoteItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...itemData }: Partial<RentalQuoteItem> & { id: string }) => {
      const { data, error } = await supabase
        .from("rental_quote_items")
        .update(itemData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as RentalQuoteItem;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["rental_quote_items", data.quote_id] });
      toast.success("Prodotto aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del prodotto");
      console.error(error);
    },
  });
};

export const useDeleteRentalQuoteItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, quoteId }: { id: string; quoteId: string }) => {
      const { error } = await supabase.from("rental_quote_items").delete().eq("id", id);
      if (error) throw error;
      return quoteId;
    },
    onSuccess: (quoteId) => {
      queryClient.invalidateQueries({ queryKey: ["rental_quote_items", quoteId] });
      toast.success("Prodotto rimosso");
    },
    onError: (error) => {
      toast.error("Errore nella rimozione del prodotto");
      console.error(error);
    },
  });
};
