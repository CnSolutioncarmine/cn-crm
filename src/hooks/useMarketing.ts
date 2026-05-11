import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

// Helper to get current company
function useCurrentCompany() {
  const { currentCompany } = useCompanyContext();
  return { currentCompany };
}

// Types
export interface MarketingCampaign {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  campaign_type: 'email' | 'newsletter' | 'automation' | 'sms';
  status: 'draft' | 'scheduled' | 'active' | 'paused' | 'completed' | 'cancelled';
  start_date: string | null;
  end_date: string | null;
  budget: number | null;
  target_audience: string | null;
  segment_id: string | null;
  template_id: string | null;
  subject: string | null;
  content: any;
  settings: any;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EmailTemplate {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  category: string;
  subject: string;
  html_content: string;
  text_content: string | null;
  variables: any[];
  thumbnail_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ContactSegment {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  segment_type: 'static' | 'dynamic';
  criteria: any;
  contact_count: number;
  is_active: boolean;
  created_at: string;
}

export interface MarketingAutomation {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  trigger_type: 'new_client' | 'new_opportunity' | 'ticket_opened' | 'ticket_closed' | 'contract_expiring' | 'birthday' | 'custom';
  trigger_config: any;
  actions: any[];
  is_active: boolean;
  execution_count: number;
  last_executed_at: string | null;
  created_at: string;
}

export interface NewsletterSubscriber {
  id: string;
  company_id: string;
  email: string;
  name: string | null;
  client_id: string | null;
  contact_id: string | null;
  status: 'active' | 'unsubscribed' | 'bounced' | 'complained';
  source: string;
  subscribed_at: string;
  tags: string[];
  created_at: string;
}

export interface CampaignStatistics {
  id: string;
  campaign_id: string;
  total_sent: number;
  total_delivered: number;
  total_opened: number;
  total_clicked: number;
  total_bounced: number;
  total_unsubscribed: number;
  unique_opens: number;
  unique_clicks: number;
  open_rate: number;
  click_rate: number;
  bounce_rate: number;
  calculated_at: string;
}

// Campaigns Hooks
export function useCampaigns() {
  const { currentCompany } = useCurrentCompany();
  
  return useQuery({
    queryKey: ['marketing-campaigns', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('marketing_campaigns')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as MarketingCampaign[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCampaign(id: string | undefined) {
  const { currentCompany } = useCurrentCompany();
  
  return useQuery({
    queryKey: ['marketing-campaign', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('marketing_campaigns')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!currentCompany?.id,
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCurrentCompany();
  
  return useMutation({
    mutationFn: async (data: Partial<Omit<MarketingCampaign, 'id' | 'created_at' | 'updated_at' | 'company_id'>> & { name: string }) => {
      const { data: result, error } = await supabase
        .from('marketing_campaigns')
        .insert([{ ...data, company_id: currentCompany?.id } as any])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketing-campaigns'] });
      toast.success('Campagna creata con successo');
    },
    onError: (error: any) => {
      toast.error('Errore nella creazione della campagna: ' + error.message);
    },
  });
}

export function useUpdateCampaign() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<MarketingCampaign> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('marketing_campaigns')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketing-campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['marketing-campaign'] });
      toast.success('Campagna aggiornata');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'aggiornamento: ' + error.message);
    },
  });
}

export function useDeleteCampaign() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('marketing_campaigns')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketing-campaigns'] });
      toast.success('Campagna eliminata');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'eliminazione: ' + error.message);
    },
  });
}

// Email Templates Hooks
export function useEmailTemplates() {
  const { currentCompany } = useCurrentCompany();
  
  return useQuery({
    queryKey: ['email-templates', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('email_templates')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as EmailTemplate[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateEmailTemplate() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCurrentCompany();
  
  return useMutation({
    mutationFn: async (data: Partial<Omit<EmailTemplate, 'id' | 'created_at' | 'company_id'>> & { name: string; subject: string; html_content: string }) => {
      const { data: result, error } = await supabase
        .from('email_templates')
        .insert([{ ...data, company_id: currentCompany?.id } as any])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-templates'] });
      toast.success('Template creato con successo');
    },
    onError: (error: any) => {
      toast.error('Errore nella creazione del template: ' + error.message);
    },
  });
}

export function useUpdateEmailTemplate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<EmailTemplate> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('email_templates')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-templates'] });
      toast.success('Template aggiornato');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'aggiornamento: ' + error.message);
    },
  });
}

export function useDeleteEmailTemplate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('email_templates')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-templates'] });
      toast.success('Template eliminato');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'eliminazione: ' + error.message);
    },
  });
}

// Contact Segments Hooks
export function useContactSegments() {
  const { currentCompany } = useCurrentCompany();
  
  return useQuery({
    queryKey: ['contact-segments', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contact_segments')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as ContactSegment[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateContactSegment() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCurrentCompany();
  
  return useMutation({
    mutationFn: async (data: Partial<Omit<ContactSegment, 'id' | 'created_at' | 'company_id'>> & { name: string }) => {
      const { data: result, error } = await supabase
        .from('contact_segments')
        .insert([{ ...data, company_id: currentCompany?.id } as any])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact-segments'] });
      toast.success('Segmento creato con successo');
    },
    onError: (error: any) => {
      toast.error('Errore nella creazione del segmento: ' + error.message);
    },
  });
}

export function useUpdateContactSegment() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<ContactSegment> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('contact_segments')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact-segments'] });
      toast.success('Segmento aggiornato');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'aggiornamento: ' + error.message);
    },
  });
}

export function useDeleteContactSegment() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('contact_segments')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact-segments'] });
      toast.success('Segmento eliminato');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'eliminazione: ' + error.message);
    },
  });
}

// Marketing Automations Hooks
export function useMarketingAutomations() {
  const { currentCompany } = useCurrentCompany();
  
  return useQuery({
    queryKey: ['marketing-automations', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('marketing_automations')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as MarketingAutomation[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateMarketingAutomation() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCurrentCompany();
  
  return useMutation({
    mutationFn: async (data: Partial<Omit<MarketingAutomation, 'id' | 'created_at' | 'company_id' | 'execution_count' | 'last_executed_at'>> & { name: string; trigger_type: string }) => {
      const { data: result, error } = await supabase
        .from('marketing_automations')
        .insert([{ ...data, company_id: currentCompany?.id } as any])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketing-automations'] });
      toast.success('Automazione creata con successo');
    },
    onError: (error: any) => {
      toast.error('Errore nella creazione dell\'automazione: ' + error.message);
    },
  });
}

export function useUpdateMarketingAutomation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<MarketingAutomation> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('marketing_automations')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketing-automations'] });
      toast.success('Automazione aggiornata');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'aggiornamento: ' + error.message);
    },
  });
}

export function useDeleteMarketingAutomation() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('marketing_automations')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['marketing-automations'] });
      toast.success('Automazione eliminata');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'eliminazione: ' + error.message);
    },
  });
}

// Newsletter Subscribers Hooks
export function useNewsletterSubscribers() {
  const { currentCompany } = useCurrentCompany();
  
  return useQuery({
    queryKey: ['newsletter-subscribers', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('newsletter_subscribers')
        .select('*, clients(company_name)')
        .eq('company_id', currentCompany?.id)
        .order('subscribed_at', { ascending: false });
      
      if (error) throw error;
      return data as (NewsletterSubscriber & { clients: { company_name: string } | null })[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateNewsletterSubscriber() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCurrentCompany();
  
  return useMutation({
    mutationFn: async (data: Partial<Omit<NewsletterSubscriber, 'id' | 'created_at' | 'company_id'>> & { email: string }) => {
      const { data: result, error } = await supabase
        .from('newsletter_subscribers')
        .insert([{ ...data, company_id: currentCompany?.id } as any])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['newsletter-subscribers'] });
      toast.success('Iscritto aggiunto con successo');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'aggiunta dell\'iscritto: ' + error.message);
    },
  });
}

export function useUpdateNewsletterSubscriber() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<NewsletterSubscriber> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('newsletter_subscribers')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['newsletter-subscribers'] });
      toast.success('Iscritto aggiornato');
    },
    onError: (error: any) => {
      toast.error('Errore nell\'aggiornamento: ' + error.message);
    },
  });
}

export function useDeleteNewsletterSubscriber() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('newsletter_subscribers')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['newsletter-subscribers'] });
      toast.success('Iscritto rimosso');
    },
    onError: (error: any) => {
      toast.error('Errore nella rimozione: ' + error.message);
    },
  });
}

// Marketing Stats Hook
export function useMarketingStats() {
  const { currentCompany } = useCurrentCompany();
  
  return useQuery({
    queryKey: ['marketing-stats', currentCompany?.id],
    queryFn: async () => {
      const [campaignsResult, subscribersResult, emailSendsResult] = await Promise.all([
        supabase
          .from('marketing_campaigns')
          .select('id, status')
          .eq('company_id', currentCompany?.id),
        supabase
          .from('newsletter_subscribers')
          .select('id, status')
          .eq('company_id', currentCompany?.id),
        supabase
          .from('email_sends')
          .select('id, status')
          .eq('company_id', currentCompany?.id)
      ]);
      
      const campaigns = campaignsResult.data || [];
      const subscribers = subscribersResult.data || [];
      const emailSends = emailSendsResult.data || [];
      
      return {
        totalCampaigns: campaigns.length,
        activeCampaigns: campaigns.filter(c => c.status === 'active').length,
        totalSubscribers: subscribers.filter(s => s.status === 'active').length,
        totalEmailsSent: emailSends.filter(e => e.status === 'sent' || e.status === 'delivered').length,
        totalOpened: emailSends.filter(e => e.status === 'opened' || e.status === 'clicked').length,
        openRate: emailSends.length > 0 
          ? (emailSends.filter(e => e.status === 'opened' || e.status === 'clicked').length / emailSends.length * 100).toFixed(1)
          : '0',
      };
    },
    enabled: !!currentCompany?.id,
  });
}
