import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useToast } from '@/hooks/use-toast';

export interface CustomerLedgerEntry {
  id: string;
  company_id: string;
  client_id: string;
  invoice_id: string | null;
  document_type: 'fattura' | 'nota_credito' | 'anticipo' | 'altro';
  document_number: string | null;
  document_date: string;
  due_date: string;
  amount: number;
  paid_amount: number;
  balance: number;
  status: 'aperto' | 'parziale' | 'chiuso' | 'contestato' | 'inesigibile';
  payment_method: string | null;
  notes: string | null;
  last_reminder_date: string | null;
  reminder_count: number;
  created_at: string;
  updated_at: string;
  client?: {
    id: string;
    company_name: string;
  };
}

export interface PaymentReceived {
  id: string;
  company_id: string;
  client_id: string;
  payment_date: string;
  amount: number;
  payment_method: string | null;
  bank_account: string | null;
  reference: string | null;
  notes: string | null;
  is_advance: boolean;
  created_by: string | null;
  created_at: string;
  client?: {
    id: string;
    company_name: string;
  };
  allocations?: PaymentAllocation[];
}

export interface PaymentAllocation {
  id: string;
  payment_id: string;
  ledger_entry_id: string;
  amount: number;
  created_at: string;
  ledger_entry?: CustomerLedgerEntry;
}

export interface PaymentReminder {
  id: string;
  company_id: string;
  client_id: string;
  ledger_entry_id: string | null;
  reminder_type: 'email' | 'letter' | 'phone' | 'legal';
  reminder_level: number;
  sent_date: string | null;
  due_amount: number | null;
  notes: string | null;
  response: string | null;
  response_date: string | null;
  created_by: string | null;
  created_at: string;
  client?: {
    id: string;
    company_name: string;
  };
}

export interface AgingBucket {
  label: string;
  count: number;
  total: number;
  entries: CustomerLedgerEntry[];
}

export function useCustomerLedger(clientId?: string, status?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['customer-ledger', currentCompany?.id, clientId, status],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('customer_ledger')
        .select(`
          *,
          client:clients(id, company_name)
        `)
        .eq('company_id', currentCompany.id);
      
      if (clientId) {
        query = query.eq('client_id', clientId);
      }
      
      if (status) {
        query = query.eq('status', status);
      }
      
      const { data, error } = await query.order('due_date', { ascending: true });
      
      if (error) throw error;
      return data as CustomerLedgerEntry[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useAgingAnalysis() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['aging-analysis', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('customer_ledger')
        .select(`
          *,
          client:clients(id, company_name)
        `)
        .eq('company_id', currentCompany.id)
        .in('status', ['aperto', 'parziale'])
        .order('due_date', { ascending: true });
      
      if (error) throw error;
      
      const entries = data as CustomerLedgerEntry[];
      const today = new Date();
      
      const buckets: AgingBucket[] = [
        { label: 'Non scaduto', count: 0, total: 0, entries: [] },
        { label: '1-30 giorni', count: 0, total: 0, entries: [] },
        { label: '31-60 giorni', count: 0, total: 0, entries: [] },
        { label: '61-90 giorni', count: 0, total: 0, entries: [] },
        { label: 'Oltre 90 giorni', count: 0, total: 0, entries: [] },
      ];
      
      entries.forEach(entry => {
        const dueDate = new Date(entry.due_date);
        const daysDiff = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        
        let bucketIndex = 0;
        if (daysDiff <= 0) bucketIndex = 0;
        else if (daysDiff <= 30) bucketIndex = 1;
        else if (daysDiff <= 60) bucketIndex = 2;
        else if (daysDiff <= 90) bucketIndex = 3;
        else bucketIndex = 4;
        
        buckets[bucketIndex].count++;
        buckets[bucketIndex].total += entry.balance;
        buckets[bucketIndex].entries.push(entry);
      });
      
      return buckets;
    },
    enabled: !!currentCompany?.id,
  });
}

export function usePaymentsReceived(clientId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['payments-received', currentCompany?.id, clientId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('payments_received')
        .select(`
          *,
          client:clients(id, company_name),
          allocations:payment_allocations(*)
        `)
        .eq('company_id', currentCompany.id);
      
      if (clientId) {
        query = query.eq('client_id', clientId);
      }
      
      const { data, error } = await query.order('payment_date', { ascending: false });
      
      if (error) throw error;
      return data as PaymentReceived[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function usePaymentReminders(clientId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['payment-reminders', currentCompany?.id, clientId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('payment_reminders')
        .select(`
          *,
          client:clients(id, company_name)
        `)
        .eq('company_id', currentCompany.id);
      
      if (clientId) {
        query = query.eq('client_id', clientId);
      }
      
      const { data, error } = await query.order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as PaymentReminder[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateLedgerEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<CustomerLedgerEntry>) => {
      const insertData = { ...data, company_id: currentCompany?.id } as any;
      const { data: result, error } = await supabase
        .from('customer_ledger')
        .insert(insertData)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['aging-analysis'] });
      toast({ title: 'Scadenza registrata con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useCreatePayment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<PaymentReceived> & { allocations?: { ledger_entry_id: string; amount: number }[] }) => {
      const { allocations, ...paymentData } = data;
      const insertData = { ...paymentData, company_id: currentCompany?.id } as any;
      
      const { data: payment, error: paymentError } = await supabase
        .from('payments_received')
        .insert(insertData)
        .select()
        .single();
      
      if (paymentError) throw paymentError;
      
      // Insert allocations if provided
      if (allocations && allocations.length > 0) {
        const allocationsWithPaymentId = allocations.map(a => ({
          ...a,
          payment_id: payment.id
        }));
        
        const { error: allocError } = await supabase
          .from('payment_allocations')
          .insert(allocationsWithPaymentId);
        
        if (allocError) throw allocError;
      }
      
      return payment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments-received'] });
      queryClient.invalidateQueries({ queryKey: ['customer-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['aging-analysis'] });
      toast({ title: 'Incasso registrato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useCreateReminder() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<PaymentReminder>) => {
      const insertData = { ...data, company_id: currentCompany?.id } as any;
      const { data: result, error } = await supabase
        .from('payment_reminders')
        .insert(insertData)
        .select()
        .single();
      
      if (error) throw error;
      
      // Update ledger entry reminder count if linked
      if (data.ledger_entry_id) {
        // Get current count and increment
        const { data: current } = await supabase
          .from('customer_ledger')
          .select('reminder_count')
          .eq('id', data.ledger_entry_id)
          .single();
        
        await supabase
          .from('customer_ledger')
          .update({ 
            last_reminder_date: new Date().toISOString().split('T')[0],
            reminder_count: (current?.reminder_count || 0) + 1
          })
          .eq('id', data.ledger_entry_id);
      }
      
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-reminders'] });
      queryClient.invalidateQueries({ queryKey: ['customer-ledger'] });
      toast({ title: 'Sollecito registrato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useUpdateLedgerEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<CustomerLedgerEntry> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('customer_ledger')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['aging-analysis'] });
      toast({ title: 'Scadenza aggiornata con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}
