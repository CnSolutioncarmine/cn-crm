import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type WebsiteItemCategory =
  | 'design'
  | 'sviluppo'
  | 'hosting'
  | 'dominio'
  | 'manutenzione'
  | 'seo'
  | 'marketing'
  | 'contenuti'
  | 'altro';

export interface WebsiteQuoteItemTemplate {
  id: string;
  company_id: string | null;
  category: WebsiteItemCategory;
  name: string;
  description: string | null;
  unit_price: number;
  is_recurring: boolean;
  recurring_period: 'mensile' | 'annuale' | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateWebsiteQuoteItemTemplateData {
  category: WebsiteItemCategory;
  name: string;
  description?: string;
  unit_price: number;
  is_recurring?: boolean;
  recurring_period?: 'mensile' | 'annuale' | null;
  is_active?: boolean;
}

export const CATEGORY_CONFIG: Record<WebsiteItemCategory, { label: string; color: string }> = {
  design: { label: "Design", color: "bg-purple-100 text-purple-800" },
  sviluppo: { label: "Sviluppo", color: "bg-blue-100 text-blue-800" },
  hosting: { label: "Hosting", color: "bg-green-100 text-green-800" },
  dominio: { label: "Dominio", color: "bg-yellow-100 text-yellow-800" },
  manutenzione: { label: "Manutenzione", color: "bg-orange-100 text-orange-800" },
  seo: { label: "SEO", color: "bg-pink-100 text-pink-800" },
  marketing: { label: "Marketing", color: "bg-red-100 text-red-800" },
  contenuti: { label: "Contenuti", color: "bg-indigo-100 text-indigo-800" },
  altro: { label: "Altro", color: "bg-gray-100 text-gray-800" },
};

export function useWebsiteQuoteItemTemplates() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["website-quote-item-templates", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("website_quote_item_templates")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("category", { ascending: true })
        .order("name", { ascending: true });

      if (error) throw error;
      return data as WebsiteQuoteItemTemplate[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateWebsiteQuoteItemTemplate() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateWebsiteQuoteItemTemplateData) => {
      if (!currentCompany?.id) throw new Error("No company selected");

      const { data: result, error } = await supabase
        .from("website_quote_item_templates")
        .insert({
          ...data,
          company_id: currentCompany.id,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-quote-item-templates"] });
      toast.success("Template voce creato");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del template");
      console.error(error);
    },
  });
}

export function useUpdateWebsiteQuoteItemTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<WebsiteQuoteItemTemplate> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("website_quote_item_templates")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-quote-item-templates"] });
      toast.success("Template voce aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del template");
      console.error(error);
    },
  });
}

export function useDeleteWebsiteQuoteItemTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("website_quote_item_templates")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-quote-item-templates"] });
      toast.success("Template voce eliminato");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del template");
      console.error(error);
    },
  });
}
