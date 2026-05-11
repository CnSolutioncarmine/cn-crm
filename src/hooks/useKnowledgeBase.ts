import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface KnowledgeBaseArticle {
  id: string;
  company_id: string | null;
  title: string;
  slug: string | null;
  content: string;
  excerpt: string | null;
  category: string | null;
  subcategory: string | null;
  tags: string[];
  keywords: string[];
  related_ticket_types: string[];
  related_machine_brands: string[];
  related_machine_models: string[];
  views_count: number;
  helpful_count: number;
  not_helpful_count: number;
  linked_tickets_count: number;
  is_public: boolean;
  is_internal: boolean;
  is_draft: boolean;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

export type CreateArticleData = {
  title: string;
  content: string;
  excerpt?: string | null;
  category?: string | null;
  subcategory?: string | null;
  tags?: string[];
  keywords?: string[];
  related_ticket_types?: string[];
  related_machine_brands?: string[];
  related_machine_models?: string[];
  is_public?: boolean;
  is_internal?: boolean;
  is_draft?: boolean;
};

export function useKnowledgeBaseArticles(options?: { 
  category?: string; 
  isPublic?: boolean;
  isDraft?: boolean;
  search?: string;
}) {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['kb-articles', currentCompany?.id, options],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('knowledge_base_articles')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('updated_at', { ascending: false });
      
      if (options?.category) {
        query = query.eq('category', options.category);
      }
      if (options?.isPublic !== undefined) {
        query = query.eq('is_public', options.isPublic);
      }
      if (options?.isDraft !== undefined) {
        query = query.eq('is_draft', options.isDraft);
      }
      if (options?.search) {
        query = query.or(`title.ilike.%${options.search}%,content.ilike.%${options.search}%`);
      }
      
      const { data, error } = await query;
      
      if (error) throw error;
      return data as KnowledgeBaseArticle[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useKnowledgeBaseArticle(id: string | undefined) {
  return useQuery({
    queryKey: ['kb-article', id],
    queryFn: async () => {
      if (!id) return null;
      
      const { data, error } = await supabase
        .from('knowledge_base_articles')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      
      // Increment view count
      await supabase
        .from('knowledge_base_articles')
        .update({ views_count: (data.views_count || 0) + 1 })
        .eq('id', id);
      
      return data as KnowledgeBaseArticle;
    },
    enabled: !!id,
  });
}

export function useSearchKnowledgeBase(query: string, options?: { limit?: number }) {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['kb-search', currentCompany?.id, query],
    queryFn: async () => {
      if (!currentCompany?.id || !query || query.length < 2) return [];
      
      const { data, error } = await supabase
        .from('knowledge_base_articles')
        .select('id, title, excerpt, category, tags, helpful_count')
        .eq('company_id', currentCompany.id)
        .eq('is_draft', false)
        .or(`title.ilike.%${query}%,content.ilike.%${query}%,keywords.cs.{${query}}`)
        .order('helpful_count', { ascending: false })
        .limit(options?.limit || 10);
      
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id && !!query && query.length >= 2,
  });
}

export function useSuggestedArticles(ticketData: { 
  subject?: string; 
  description?: string; 
  ticket_type?: string;
  machine_brand?: string;
  machine_model?: string;
}) {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['kb-suggestions', currentCompany?.id, ticketData],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const searchTerms = [
        ticketData.subject,
        ticketData.description?.substring(0, 100),
      ].filter(Boolean).join(' ');
      
      let query = supabase
        .from('knowledge_base_articles')
        .select('id, title, excerpt, category, helpful_count')
        .eq('company_id', currentCompany.id)
        .eq('is_draft', false)
        .limit(5);
      
      if (ticketData.ticket_type) {
        query = query.contains('related_ticket_types', [ticketData.ticket_type]);
      }
      
      if (ticketData.machine_brand) {
        query = query.contains('related_machine_brands', [ticketData.machine_brand]);
      }
      
      if (searchTerms) {
        query = query.or(`title.ilike.%${searchTerms.split(' ')[0]}%,content.ilike.%${searchTerms.split(' ')[0]}%`);
      }
      
      const { data, error } = await query.order('helpful_count', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id && !!(ticketData.subject || ticketData.ticket_type),
  });
}

export function useCreateKBArticle() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  
  return useMutation({
    mutationFn: async (data: CreateArticleData) => {
      const { data: user } = await supabase.auth.getUser();
      
      const { data: result, error } = await supabase
        .from('knowledge_base_articles')
        .insert([{ 
          title: data.title,
          content: data.content,
          excerpt: data.excerpt,
          category: data.category,
          subcategory: data.subcategory,
          tags: data.tags || [],
          keywords: data.keywords || [],
          related_ticket_types: data.related_ticket_types || [],
          related_machine_brands: data.related_machine_brands || [],
          related_machine_models: data.related_machine_models || [],
          is_public: data.is_public ?? false,
          is_internal: data.is_internal ?? false,
          is_draft: data.is_draft ?? true,
          company_id: currentCompany?.id,
          created_by: user.user?.id,
          slug: data.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
        }])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kb-articles'] });
      toast.success('Articolo creato con successo');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useUpdateKBArticle() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<KnowledgeBaseArticle> & { id: string }) => {
      const { data: user } = await supabase.auth.getUser();
      
      const updateData: any = { 
        ...data, 
        updated_at: new Date().toISOString(),
        updated_by: user.user?.id,
      };
      
      // If publishing for first time
      if (data.is_draft === false && !data.published_at) {
        updateData.published_at = new Date().toISOString();
      }
      
      const { data: result, error } = await supabase
        .from('knowledge_base_articles')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kb-articles'] });
      queryClient.invalidateQueries({ queryKey: ['kb-article'] });
      toast.success('Articolo aggiornato');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useDeleteKBArticle() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('knowledge_base_articles')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kb-articles'] });
      toast.success('Articolo eliminato');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useMarkArticleHelpful() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ articleId, helpful }: { articleId: string; helpful: boolean }) => {
      const { data: article } = await supabase
        .from('knowledge_base_articles')
        .select('helpful_count, not_helpful_count')
        .eq('id', articleId)
        .single();
      
      if (!article) throw new Error('Articolo non trovato');
      
      const { error } = await supabase
        .from('knowledge_base_articles')
        .update({
          helpful_count: helpful ? article.helpful_count + 1 : article.helpful_count,
          not_helpful_count: !helpful ? article.not_helpful_count + 1 : article.not_helpful_count,
        })
        .eq('id', articleId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kb-article'] });
      toast.success('Grazie per il feedback!');
    },
  });
}

// Hook per linkare articoli ai ticket
export function useLinkArticleToTicket() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ ticketId, articleId, linkType = 'manual' }: { 
      ticketId: string; 
      articleId: string; 
      linkType?: 'suggested' | 'manual' | 'auto';
    }) => {
      const { data: user } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from('ticket_kb_links')
        .insert([{
          ticket_id: ticketId,
          article_id: articleId,
          link_type: linkType,
          linked_by: user.user?.id,
        }]);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-kb-links'] });
      toast.success('Articolo collegato al ticket');
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate')) {
        toast.info('Articolo già collegato');
      } else {
        toast.error(`Errore: ${error.message}`);
      }
    },
  });
}

export function useTicketKBLinks(ticketId: string | undefined) {
  return useQuery({
    queryKey: ['ticket-kb-links', ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      
      const { data, error } = await supabase
        .from('ticket_kb_links')
        .select(`
          *,
          article:knowledge_base_articles(id, title, excerpt, category, helpful_count)
        `)
        .eq('ticket_id', ticketId);
      
      if (error) throw error;
      return data;
    },
    enabled: !!ticketId,
  });
}

// Categories helper
export function useKBCategories() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['kb-categories', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('knowledge_base_articles')
        .select('category')
        .eq('company_id', currentCompany.id)
        .not('category', 'is', null);
      
      if (error) throw error;
      
      const categories = [...new Set(data.map(d => d.category))].filter(Boolean);
      return categories as string[];
    },
    enabled: !!currentCompany?.id,
  });
}
