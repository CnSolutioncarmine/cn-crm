import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface SalesPriceList {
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
  list_type?: string;
  applies_to_ecommerce?: boolean;
  auto_assign_to_new_clients?: boolean;
  created_at: string;
  updated_at: string;
}

export interface PriceListMarkupRule {
  id: string;
  price_list_id: string;
  company_id?: string;
  rule_type: 'macro_category' | 'category' | 'brand' | 'subgroup' | 'sku';
  rule_value: string;
  markup_percent: number;
  discount_percent: number;
  priority: number;
  is_active: boolean;
  created_at: string;
}

export interface CreateSalesPriceListData {
  code: string;
  name: string;
  description?: string;
  currency?: string;
  is_default?: boolean;
  valid_from?: string;
  valid_to?: string;
  list_type?: string;
  applies_to_ecommerce?: boolean;
  auto_assign_to_new_clients?: boolean;
}

export interface CreateMarkupRuleData {
  price_list_id: string;
  rule_type: 'macro_category' | 'category' | 'brand' | 'subgroup' | 'sku';
  rule_value: string;
  markup_percent: number;
  discount_percent?: number;
  priority?: number;
}

// Hook per ottenere tutti i listini vendita
export function useSalesPriceLists() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['sales-price-lists', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('price_lists')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      return data as SalesPriceList[];
    },
    enabled: !!currentCompany?.id,
  });
}

// Hook per ottenere listini e-commerce
export function useEcommercePriceLists() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['ecommerce-price-lists', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('price_lists')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .eq('is_active', true)
        .eq('applies_to_ecommerce', true)
        .order('name');
      if (error) throw error;
      return data as SalesPriceList[];
    },
    enabled: !!currentCompany?.id,
  });
}

// Hook per ottenere il listino di un cliente
export function useClientPriceList(clientId: string | null) {
  return useQuery({
    queryKey: ['client-price-list', clientId],
    queryFn: async () => {
      if (!clientId) return null;
      
      const { data, error } = await supabase
        .from('clients')
        .select(`
          sales_price_list_id,
          price_list:price_lists(*)
        `)
        .eq('id', clientId)
        .single();
      
      if (error) throw error;
      return data?.price_list as SalesPriceList | null;
    },
    enabled: !!clientId,
  });
}

// Hook per ottenere le regole markup di un listino
export function usePriceListMarkupRules(priceListId: string | null) {
  return useQuery({
    queryKey: ['price-list-markup-rules', priceListId],
    queryFn: async () => {
      if (!priceListId) return [];
      
      const { data, error } = await supabase
        .from('price_list_markup_rules')
        .select('*')
        .eq('price_list_id', priceListId)
        .eq('is_active', true)
        .order('priority', { ascending: false });
      
      if (error) throw error;
      return data as PriceListMarkupRule[];
    },
    enabled: !!priceListId,
  });
}

// Hook per ottenere clienti associati a un listino
export function useClientsWithPriceList(priceListId: string | null) {
  return useQuery({
    queryKey: ['clients-with-price-list', priceListId],
    queryFn: async () => {
      if (!priceListId) return [];
      
      const { data, error } = await supabase
        .from('clients')
        .select('id, company_name, vat_number')
        .eq('sales_price_list_id', priceListId)
        .order('company_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!priceListId,
  });
}

// Mutation: Creare listino vendita
export function useCreateSalesPriceList() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateSalesPriceListData) => {
      const { data: result, error } = await supabase
        .from('price_lists')
        .insert({
          ...data,
          company_id: currentCompany?.id,
          list_type: data.list_type || 'products',
          applies_to_ecommerce: data.applies_to_ecommerce ?? true,
        })
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-price-lists'] });
      queryClient.invalidateQueries({ queryKey: ['ecommerce-price-lists'] });
      toast.success('Listino creato con successo');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Mutation: Aggiornare listino vendita
export function useUpdateSalesPriceList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<SalesPriceList> & { id: string }) => {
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
      queryClient.invalidateQueries({ queryKey: ['sales-price-lists'] });
      queryClient.invalidateQueries({ queryKey: ['ecommerce-price-lists'] });
      toast.success('Listino aggiornato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Mutation: Eliminare listino (soft delete)
export function useDeleteSalesPriceList() {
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
      queryClient.invalidateQueries({ queryKey: ['sales-price-lists'] });
      queryClient.invalidateQueries({ queryKey: ['ecommerce-price-lists'] });
      toast.success('Listino eliminato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Mutation: Creare regola markup
export function useCreateMarkupRule() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateMarkupRuleData) => {
      const { data: result, error } = await supabase
        .from('price_list_markup_rules')
        .insert({
          ...data,
          company_id: currentCompany?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['price-list-markup-rules', data.price_list_id] });
      toast.success('Regola creata');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Mutation: Aggiornare regola markup
export function useUpdateMarkupRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<PriceListMarkupRule> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('price_list_markup_rules')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['price-list-markup-rules', data.price_list_id] });
      toast.success('Regola aggiornata');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Mutation: Eliminare regola markup
export function useDeleteMarkupRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, priceListId }: { id: string; priceListId: string }) => {
      const { error } = await supabase
        .from('price_list_markup_rules')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return { priceListId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['price-list-markup-rules', data.priceListId] });
      toast.success('Regola eliminata');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Mutation: Assegnare listino a cliente
export function useAssignPriceListToClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ clientId, priceListId }: { clientId: string; priceListId: string | null }) => {
      const { error } = await supabase
        .from('clients')
        .update({ sales_price_list_id: priceListId })
        .eq('id', clientId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-price-list'] });
      queryClient.invalidateQueries({ queryKey: ['clients-with-price-list'] });
      toast.success('Listino assegnato al cliente');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Mutation: Assegnazione massiva listino
export function useBulkAssignPriceList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ clientIds, priceListId }: { clientIds: string[]; priceListId: string }) => {
      // Aggiornare troppi ID in un'unica query può causare timeout o request troppo grande.
      // Eseguiamo quindi l'update a blocchi.
      const CHUNK_SIZE = 200;

      for (let i = 0; i < clientIds.length; i += CHUNK_SIZE) {
        const chunk = clientIds.slice(i, i + CHUNK_SIZE);

        const { error } = await supabase
          .from('clients')
          .update({ sales_price_list_id: priceListId })
          .in('id', chunk);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients-with-price-list'] });
      toast.success('Listino assegnato ai clienti selezionati');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Hook per ottenere il listino default per e-commerce
export function useDefaultEcommercePriceList() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['default-ecommerce-price-list', currentCompany?.id],
    queryFn: async () => {
      // Prima cerca listino con auto_assign_to_new_clients = true
      let { data, error } = await supabase
        .from('price_lists')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .eq('is_active', true)
        .eq('applies_to_ecommerce', true)
        .eq('auto_assign_to_new_clients', true)
        .limit(1)
        .single();
      
      if (!data) {
        // Fallback: cerca listino default
        const result = await supabase
          .from('price_lists')
          .select('*')
          .eq('company_id', currentCompany?.id)
          .eq('is_active', true)
          .eq('applies_to_ecommerce', true)
          .eq('is_default', true)
          .limit(1)
          .single();
        data = result.data;
        error = result.error;
      }
      
      if (error && error.code !== 'PGRST116') throw error;
      return data as SalesPriceList | null;
    },
    enabled: !!currentCompany?.id,
  });
}
