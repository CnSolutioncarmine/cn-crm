import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type ProductCategory = 
  | "stampante" 
  | "computer" 
  | "server_networking" 
  | "cancelleria" 
  | "software"
  | "arredamento"
  | "carta"
  | "distruggi_documenti"
  | "espositori"
  | "igiene_pulizia"
  | "imballaggio"
  | "macchine_ufficio"
  | "organizzazione"
  | "protezione_sicurezza"
  | "registro_modulistica"
  | "scrittura"
  | "sistemi_archiviazione"
  | "tecnologia"
  | "toner_cartucce"
  | "etichette"
  | "arredamento_complementi"
  | "disegno_didattica"
  | "servizi_generali"
  | "archivio"
  | "blocchi_quaderni"
  | "spedizione"
  | "comunicazione_visiva"
  | "promotional";
export type MachineType = "mono" | "colore" | "mfp";

export interface TechnicalSpecs {
  category_name?: string;
  group_name?: string;
  subgroup_name?: string;
  attributes?: Record<string, string>;
  filters?: Record<string, string>;
  min_qty?: number;
  qty_per_unit?: number;
  selling_unit?: string;
  multiple_qty?: number;
}

export interface Product {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  sku: string | null;
  ean: string | null;
  product_category: ProductCategory;
  brand: string | null;
  model: string | null;
  image_url: string | null;
  purchase_price: number;
  last_purchase_price: number;
  recommended_sale_price: number;
  recommended_rental_fee: number;
  machine_type: MachineType | null;
  recommended_copy_cost_bw: number;
  recommended_copy_cost_color: number;
  included_copies_bw: number;
  included_copies_color: number;
  cpu: string | null;
  ram: string | null;
  storage: string | null;
  os: string | null;
  license_type: string | null;
  license_duration_months: number | null;
  users_included: number | null;
  is_active: boolean;
  is_manual: boolean;
  is_new: boolean;
  marked_new_at: string | null;
  stock_quantity: number;
  notes: string | null;
  technical_specs: string | TechnicalSpecs | null;
  brochure_url: string | null;
  datasheet_url: string | null;
  short_description: string | null;
  detailed_description: string | null;
  created_at: string;
  updated_at: string;
  ftp_last_sync: string | null;
  // Status fields
  product_status: 'stock' | 'obsolete' | 'discontinued' | 'on_order' | null;
  next_arrival_date: string | null;
  // Promo fields
  is_promo: boolean;
  promo_start_date: string | null;
  promo_end_date: string | null;
  promo_purchase_price: number | null;
  regular_purchase_price: number | null;
  requires_contract: boolean;
}

export interface CreateProductData {
  name: string;
  description?: string;
  sku?: string;
  product_category: ProductCategory;
  brand?: string;
  model?: string;
  image_url?: string;
  purchase_price?: number;
  last_purchase_price?: number;
  recommended_sale_price?: number;
  recommended_rental_fee?: number;
  machine_type?: MachineType;
  recommended_copy_cost_bw?: number;
  recommended_copy_cost_color?: number;
  included_copies_bw?: number;
  included_copies_color?: number;
  cpu?: string;
  ram?: string;
  storage?: string;
  os?: string;
  license_type?: string;
  license_duration_months?: number;
  users_included?: number;
  is_active?: boolean;
  is_manual?: boolean;
  stock_quantity?: number;
  notes?: string;
  technical_specs?: string | TechnicalSpecs;
  brochure_url?: string;
  datasheet_url?: string;
  requires_contract?: boolean;
}

export const useProducts = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["products", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Product[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useProductsByCategory = (category: ProductCategory) => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["products", category, currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("product_category", category)
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      return data as Product[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useCreateProduct = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (productData: CreateProductData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      // Serialize technical_specs if it's an object
      const dataToInsert = {
        ...productData,
        company_id: currentCompany.id,
        technical_specs: typeof productData.technical_specs === 'object' 
          ? JSON.stringify(productData.technical_specs) 
          : productData.technical_specs,
      };
      
      const { data, error } = await supabase
        .from("products")
        .insert(dataToInsert)
        .select()
        .single();

      if (error) throw error;
      return data as Product;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Prodotto creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del prodotto");
      console.error(error);
    },
  });
};

export const useUpdateProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...productData }: Partial<Product> & { id: string }) => {
      // Serialize technical_specs if it's an object
      const dataToUpdate = {
        ...productData,
        technical_specs: typeof productData.technical_specs === 'object' 
          ? JSON.stringify(productData.technical_specs) 
          : productData.technical_specs,
      };
      
      const { data, error } = await supabase
        .from("products")
        .update(dataToUpdate)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Product;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Prodotto aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del prodotto");
      console.error(error);
    },
  });
};

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Prodotto eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del prodotto");
      console.error(error);
    },
  });
};

export const fetchProductImage = async (brand: string, model: string): Promise<string | null> => {
  const searchTerm = encodeURIComponent(`${brand} ${model}`);
  
  try {
    return `https://via.placeholder.com/400x300/1a1a2e/ffffff?text=${searchTerm}`;
  } catch (error) {
    console.error("Error fetching product image:", error);
    return null;
  }
};
