import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { syncQuoteTotals } from "./useWebsiteQuoteTotalsSync";

export type WebsiteItemCategory = 
  | 'sviluppo'
  | 'hosting'
  | 'dominio'
  | 'seo'
  | 'manutenzione'
  | 'marketing'
  | 'ads'
  | 'social'
  | 'email'
  | 'grafica'
  | 'contenuti'
  | 'formazione'
  | 'extra';

export type RecurringPeriod = 'mensile' | 'annuale';

export interface WebsiteQuoteItem {
  id: string;
  quote_id: string;
  category: WebsiteItemCategory;
  name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  is_recurring: boolean;
  recurring_period: RecurringPeriod | null;
  discount_percent: number;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CreateWebsiteQuoteItemData {
  quote_id: string;
  category: WebsiteItemCategory;
  name: string;
  description?: string;
  quantity?: number;
  unit_price?: number;
  is_recurring?: boolean;
  recurring_period?: RecurringPeriod;
  discount_percent?: number;
  notes?: string;
  sort_order?: number;
}

export const CATEGORY_CONFIG: Record<WebsiteItemCategory, { label: string; color: string; icon: string }> = {
  sviluppo: { label: 'Sviluppo Web', color: 'bg-blue-100 text-blue-800', icon: 'Code' },
  hosting: { label: 'Hosting', color: 'bg-green-100 text-green-800', icon: 'Server' },
  dominio: { label: 'Dominio', color: 'bg-purple-100 text-purple-800', icon: 'Globe' },
  seo: { label: 'SEO', color: 'bg-orange-100 text-orange-800', icon: 'Search' },
  manutenzione: { label: 'Manutenzione', color: 'bg-yellow-100 text-yellow-800', icon: 'Wrench' },
  marketing: { label: 'Marketing', color: 'bg-pink-100 text-pink-800', icon: 'Megaphone' },
  ads: { label: 'Sponsorizzate/Ads', color: 'bg-red-100 text-red-800', icon: 'Target' },
  social: { label: 'Social Media', color: 'bg-sky-100 text-sky-800', icon: 'Users' },
  email: { label: 'Email Marketing', color: 'bg-amber-100 text-amber-800', icon: 'Mail' },
  grafica: { label: 'Grafica', color: 'bg-indigo-100 text-indigo-800', icon: 'Palette' },
  contenuti: { label: 'Contenuti', color: 'bg-teal-100 text-teal-800', icon: 'FileText' },
  formazione: { label: 'Formazione', color: 'bg-cyan-100 text-cyan-800', icon: 'GraduationCap' },
  extra: { label: 'Extra', color: 'bg-gray-100 text-gray-800', icon: 'Plus' },
};

export function useWebsiteQuoteItems(quoteId?: string) {
  return useQuery({
    queryKey: ['website-quote-items', quoteId],
    queryFn: async () => {
      if (!quoteId) return [];
      
      const { data, error } = await supabase
        .from('website_quote_items')
        .select('*')
        .eq('quote_id', quoteId)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return data as WebsiteQuoteItem[];
    },
    enabled: !!quoteId,
  });
}

export function useCreateWebsiteQuoteItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateWebsiteQuoteItemData) => {
      const { data: result, error } = await supabase
        .from('website_quote_items')
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: async (_, variables) => {
      await syncQuoteTotals(variables.quote_id);
      queryClient.invalidateQueries({ queryKey: ['website-quote-items', variables.quote_id] });
      queryClient.invalidateQueries({ queryKey: ['website-quotes'] });
      toast.success('Voce aggiunta');
    },
    onError: (error) => {
      console.error('Error creating website quote item:', error);
      toast.error('Errore durante l\'aggiunta della voce');
    },
  });
}

export function useUpdateWebsiteQuoteItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<WebsiteQuoteItem> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('website_quote_items')
        .update(data)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: async (result) => {
      await syncQuoteTotals(result.quote_id);
      queryClient.invalidateQueries({ queryKey: ['website-quote-items', result.quote_id] });
      queryClient.invalidateQueries({ queryKey: ['website-quotes'] });
      toast.success('Voce aggiornata');
    },
    onError: (error) => {
      console.error('Error updating website quote item:', error);
      toast.error('Errore durante l\'aggiornamento della voce');
    },
  });
}

export function useDeleteWebsiteQuoteItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, quoteId }: { id: string; quoteId: string }) => {
      const { error } = await supabase
        .from('website_quote_items')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return { quoteId };
    },
    onSuccess: async (result) => {
      await syncQuoteTotals(result.quoteId);
      queryClient.invalidateQueries({ queryKey: ['website-quote-items', result.quoteId] });
      queryClient.invalidateQueries({ queryKey: ['website-quotes'] });
      toast.success('Voce eliminata');
    },
    onError: (error) => {
      console.error('Error deleting website quote item:', error);
      toast.error('Errore durante l\'eliminazione della voce');
    },
  });
}

export function useBulkCreateWebsiteQuoteItems() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (items: CreateWebsiteQuoteItemData[]) => {
      if (items.length === 0) return [];
      
      const { data, error } = await supabase
        .from('website_quote_items')
        .insert(items)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: async (_, variables) => {
      if (variables.length > 0) {
        await syncQuoteTotals(variables[0].quote_id);
        queryClient.invalidateQueries({ queryKey: ['website-quote-items', variables[0].quote_id] });
        queryClient.invalidateQueries({ queryKey: ['website-quotes'] });
      }
    },
    onError: (error) => {
      console.error('Error bulk creating website quote items:', error);
      toast.error('Errore durante l\'aggiunta delle voci');
    },
  });
}

// Helper to calculate totals
export function calculateItemTotal(item: WebsiteQuoteItem): number {
  const subtotal = item.quantity * item.unit_price;
  const discount = subtotal * (item.discount_percent / 100);
  return subtotal - discount;
}

export function calculateQuoteTotals(items: WebsiteQuoteItem[]) {
  const oneTimeItems = items.filter(i => !i.is_recurring);
  const recurringItems = items.filter(i => i.is_recurring);
  
  const oneTimeTotal = oneTimeItems.reduce((sum, item) => sum + calculateItemTotal(item), 0);
  
  const monthlyRecurring = recurringItems
    .filter(i => i.recurring_period === 'mensile')
    .reduce((sum, item) => sum + calculateItemTotal(item), 0);
  
  const annualRecurring = recurringItems
    .filter(i => i.recurring_period === 'annuale')
    .reduce((sum, item) => sum + calculateItemTotal(item), 0);

  return {
    oneTimeTotal,
    monthlyRecurring,
    annualRecurring,
    totalRecurringAnnual: (monthlyRecurring * 12) + annualRecurring,
  };
}
