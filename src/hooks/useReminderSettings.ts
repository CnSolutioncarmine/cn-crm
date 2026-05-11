import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useToast } from '@/hooks/use-toast';

export interface ReminderSettings {
  id: string;
  company_id: string;
  is_enabled: boolean;
  level1_days: number;
  level2_days: number;
  level3_days: number;
  level4_days: number;
  level1_subject: string;
  level1_body: string;
  level2_subject: string;
  level2_body: string;
  level3_subject: string;
  level3_body: string;
  level4_subject: string;
  level4_body: string;
  sender_email: string | null;
  sender_name: string | null;
  cc_email: string | null;
  bcc_email: string | null;
  min_amount: number;
  excluded_clients: string[];
  send_time: string;
  send_days: number[];
  created_at: string;
  updated_at: string;
}

export interface ReminderLog {
  id: string;
  company_id: string;
  reminder_id: string | null;
  ledger_entry_id: string | null;
  client_id: string | null;
  reminder_level: number;
  sent_at: string;
  recipient_email: string | null;
  subject: string | null;
  status: string;
  error_message: string | null;
  opened_at: string | null;
  clicked_at: string | null;
  client?: {
    id: string;
    company_name: string;
  };
}

export function useReminderSettings() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['reminder-settings', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from('reminder_settings')
        .select('*')
        .eq('company_id', currentCompany.id)
        .maybeSingle();
      
      if (error) throw error;
      return data as ReminderSettings | null;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpsertReminderSettings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<ReminderSettings>) => {
      if (!currentCompany?.id) throw new Error('No company selected');
      
      // Check if settings exist
      const { data: existing } = await supabase
        .from('reminder_settings')
        .select('id')
        .eq('company_id', currentCompany.id)
        .maybeSingle();
      
      if (existing) {
        // Update
        const { data: result, error } = await supabase
          .from('reminder_settings')
          .update(data as any)
          .eq('id', existing.id)
          .select()
          .single();
        
        if (error) throw error;
        return result;
      } else {
        // Insert
        const insertData = { ...data, company_id: currentCompany.id } as any;
        const { data: result, error } = await supabase
          .from('reminder_settings')
          .insert(insertData)
          .select()
          .single();
        
        if (error) throw error;
        return result;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminder-settings'] });
      toast({ title: 'Impostazioni salvate con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useReminderLogs() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['reminder-logs', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('reminder_logs')
        .select(`
          *,
          client:clients(id, company_name)
        `)
        .eq('company_id', currentCompany.id)
        .order('sent_at', { ascending: false })
        .limit(100);
      
      if (error) throw error;
      return data as ReminderLog[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useSendReminders() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ dryRun = false, entryIds = [] }: { dryRun?: boolean; entryIds?: string[] }) => {
      if (!currentCompany?.id) throw new Error('No company selected');
      
      const { data, error } = await supabase.functions.invoke('send-payment-reminders', {
        body: {
          company_id: currentCompany.id,
          dry_run: dryRun,
          entry_ids: entryIds,
        },
      });
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['reminder-logs'] });
      queryClient.invalidateQueries({ queryKey: ['customer-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['payment-reminders'] });
      
      if (data.dry_run) {
        toast({ 
          title: 'Anteprima completata', 
          description: `${data.results?.length || 0} solleciti da inviare` 
        });
      } else {
        toast({ 
          title: 'Solleciti inviati', 
          description: `${data.sent || 0} inviati, ${data.failed || 0} falliti` 
        });
      }
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}
