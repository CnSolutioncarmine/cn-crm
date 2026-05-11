import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface PriceList {
  id: string;
  company_id: string;
  code: string;
  name: string;
  description?: string;
  currency: string;
  is_default: boolean;
  valid_from?: string;
  valid_to?: string;
  is_active: boolean;
  category?: string;
  created_at: string;
  updated_at: string;
}

export interface PriceListItem {
  id: string;
  price_list_id: string;
  product_id: string;
  unit_price: number;
  min_quantity: number;
  discount_percent: number;
  valid_from?: string;
  valid_to?: string;
  created_at: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    image_url?: string | null;
    short_description?: string | null;
    description?: string | null;
  };
}

export interface CreatePriceListData {
  code: string;
  name: string;
  description?: string;
  currency?: string;
  is_default?: boolean;
  valid_from?: string;
  valid_to?: string;
  category?: string;
}

export interface CreatePriceListItemData {
  price_list_id: string;
  product_id: string;
  unit_price: number;
  min_quantity?: number;
  discount_percent?: number;
  valid_from?: string;
  valid_to?: string;
}

export function usePriceLists(category?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['price-lists', currentCompany?.id, category],
    queryFn: async () => {
      let query = supabase
        .from('price_lists')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .eq('is_active', true)
        .order('name');
      if (category) {
        query = query.eq('category', category);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data as PriceList[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function usePriceListCategories() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['price-list-categories', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('price_lists')
        .select('category')
        .eq('company_id', currentCompany?.id)
        .eq('is_active', true)
        .not('category', 'is', null);
      if (error) throw error;
      const categories = [...new Set((data || []).map(d => d.category as string).filter(Boolean))];
      return categories.sort();
    },
    enabled: !!currentCompany?.id,
  });
}

export function usePriceListItems(priceListId: string | null) {
  return useQuery({
    queryKey: ['price-list-items', priceListId],
    queryFn: async () => {
      if (!priceListId) return [];
      const { data, error } = await supabase
        .from('price_list_items')
        .select(`
          *,
          product:products(id, name, sku, image_url, short_description, description)
        `)
        .eq('price_list_id', priceListId)
        .order('created_at');
      if (error) throw error;
      return data as PriceListItem[];
    },
    enabled: !!priceListId,
  });
}

export function useCreatePriceList() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreatePriceListData) => {
      const { data: result, error } = await supabase
        .from('price_lists')
        .insert({
          ...data,
          company_id: currentCompany?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['price-lists'] });
      toast.success('Listino creato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

export function useUpdatePriceList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<PriceList> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('price_lists')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['price-lists'] });
      toast.success('Listino aggiornato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

export function useDeletePriceList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('price_lists')
        .update({ is_active: false })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['price-lists'] });
      toast.success('Listino eliminato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

export function useCreatePriceListItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreatePriceListItemData) => {
      const { data: result, error } = await supabase
        .from('price_list_items')
        .insert(data)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['price-list-items', data.price_list_id] });
      toast.success('Prezzo aggiunto');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

export function useUpdatePriceListItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<PriceListItem> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('price_list_items')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['price-list-items', data.price_list_id] });
      toast.success('Prezzo aggiornato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

export function useDeletePriceListItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, priceListId }: { id: string; priceListId: string }) => {
      const { error } = await supabase
        .from('price_list_items')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return { priceListId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['price-list-items', data.priceListId] });
      toast.success('Prezzo eliminato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Funzione per ottenere il prezzo di un prodotto da un listino
export function useProductPrice(productId: string | null, priceListId: string | null, quantity: number = 1) {
  return useQuery({
    queryKey: ['product-price', productId, priceListId, quantity],
    queryFn: async () => {
      if (!productId || !priceListId) return null;
      
      const { data, error } = await supabase
        .from('price_list_items')
        .select('*')
        .eq('price_list_id', priceListId)
        .eq('product_id', productId)
        .lte('min_quantity', quantity)
        .order('min_quantity', { ascending: false })
        .limit(1)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      return data as PriceListItem | null;
    },
    enabled: !!productId && !!priceListId,
  });
}
