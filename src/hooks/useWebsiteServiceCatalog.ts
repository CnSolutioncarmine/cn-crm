import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { WebsiteItemCategory, RecurringPeriod } from "./useWebsiteQuoteItems";

export interface WebsiteServiceCatalogItem {
  id: string;
  company_id: string;
  category: WebsiteItemCategory;
  name: string;
  description: string | null;
  default_price: number;
  is_recurring: boolean;
  recurring_period: RecurringPeriod | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateServiceCatalogData {
  category: WebsiteItemCategory;
  name: string;
  description?: string;
  default_price?: number;
  is_recurring?: boolean;
  recurring_period?: RecurringPeriod;
  is_active?: boolean;
}

export function useWebsiteServiceCatalog() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['website-service-catalog', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('website_service_catalog')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('category', { ascending: true })
        .order('name', { ascending: true });

      if (error) throw error;
      return data as WebsiteServiceCatalogItem[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateServiceCatalogItem() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateServiceCatalogData) => {
      if (!currentCompany?.id) throw new Error('No company selected');
      
      const { data: result, error } = await supabase
        .from('website_service_catalog')
        .insert({ ...data, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['website-service-catalog', currentCompany?.id] });
      toast.success('Servizio aggiunto al catalogo');
    },
    onError: (error) => {
      console.error('Error creating service catalog item:', error);
      toast.error('Errore durante l\'aggiunta del servizio');
    },
  });
}

export function useUpdateServiceCatalogItem() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<WebsiteServiceCatalogItem> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('website_service_catalog')
        .update(data)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['website-service-catalog', currentCompany?.id] });
      toast.success('Servizio aggiornato');
    },
    onError: (error) => {
      console.error('Error updating service catalog item:', error);
      toast.error('Errore durante l\'aggiornamento del servizio');
    },
  });
}

export function useDeleteServiceCatalogItem() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('website_service_catalog')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['website-service-catalog', currentCompany?.id] });
      toast.success('Servizio eliminato dal catalogo');
    },
    onError: (error) => {
      console.error('Error deleting service catalog item:', error);
      toast.error('Errore durante l\'eliminazione del servizio');
    },
  });
}
