import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Product, CreateProductData } from "./useProducts";
import { Json } from "@/integrations/supabase/types";

export interface PaginatedProductsParams {
  page: number;
  pageSize: number;
  search?: string;
  category?: string;
  source?: string; // 'all', 'manual', 'desktoo'
}

export interface PaginatedProductsResult {
  products: Product[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
}

export const useProductsPaginated = (params: PaginatedProductsParams) => {
  const { currentCompany } = useCompanyContext();
  const { page, pageSize, search, category, source } = params;

  return useQuery({
    queryKey: ["products-paginated", currentCompany?.id, page, pageSize, search, category, source],
    queryFn: async (): Promise<PaginatedProductsResult> => {
      if (!currentCompany?.id) {
        return { products: [], totalCount: 0, totalPages: 0, currentPage: 1 };
      }

      const { data, error } = await supabase.rpc('get_products_paginated', {
        p_company_id: currentCompany.id,
        p_page: page,
        p_page_size: pageSize,
        p_search: search || null,
        p_category: category || null,
        p_source: source || null,
      });

      if (error) {
        console.error('Error fetching paginated products:', error);
        throw error;
      }

      // Handle RPC response - it returns an array with one row containing products and total_count
      const result = Array.isArray(data) && data.length > 0 ? data[0] : null;
      // Parse products from JSONB - it could be an array or null
      const productsJson = result?.products as Json;
      const products = (Array.isArray(productsJson) ? productsJson : []) as unknown as Product[];
      const totalCount = Number(result?.total_count) || 0;

      return {
        products,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSize),
        currentPage: page,
      };
    },
    enabled: !!currentCompany?.id,
    staleTime: 1000 * 60 * 5, // 5 minuti - i dati restano freschi
    gcTime: 1000 * 60 * 30, // 30 minuti - mantiene in cache
    refetchOnWindowFocus: false, // Non ricarica quando si torna sulla tab
    refetchOnMount: false, // Non ricarica al mount se i dati sono in cache
  });
};

export const useCreateProductPaginated = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (productData: CreateProductData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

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
      queryClient.invalidateQueries({ queryKey: ["products-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Prodotto creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del prodotto");
      console.error(error);
    },
  });
};

export const useUpdateProductPaginated = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...productData }: Partial<Product> & { id: string }) => {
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
      queryClient.invalidateQueries({ queryKey: ["products-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Prodotto aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del prodotto");
      console.error(error);
    },
  });
};

export const useDeleteProductPaginated = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Prodotto eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del prodotto");
      console.error(error);
    },
  });
};
