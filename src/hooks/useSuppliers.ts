import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useToast } from '@/hooks/use-toast';

export interface Supplier {
  id: string;
  company_id: string;
  code: string | null;
  name: string;
  vat_number: string | null;
  fiscal_code: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  country: string;
  phone: string | null;
  email: string | null;
  pec: string | null;
  website: string | null;
  payment_terms: number;
  payment_method: string | null;
  bank_name: string | null;
  iban: string | null;
  notes: string | null;
  is_active: boolean;
  rating: number | null;
  created_at: string;
  updated_at: string;
}

export interface SupplierContact {
  id: string;
  supplier_id: string;
  first_name: string;
  last_name: string;
  role: string | null;
  department: string | null;
  phone: string | null;
  mobile: string | null;
  email: string | null;
  is_primary: boolean;
  notes: string | null;
}

export interface PurchaseOrder {
  id: string;
  company_id: string;
  supplier_id: string;
  order_number: string | null;
  order_date: string;
  expected_delivery_date: string | null;
  actual_delivery_date: string | null;
  status: 'bozza' | 'inviato' | 'confermato' | 'parziale' | 'ricevuto' | 'annullato';
  warehouse_id: string | null;
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  vat_amount: number;
  total_amount: number;
  shipping_cost: number;
  payment_terms: number | null;
  notes: string | null;
  internal_notes: string | null;
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  supplier?: Supplier;
  lines?: PurchaseOrderLine[];
}

export interface PurchaseOrderLine {
  id: string;
  purchase_order_id: string;
  consumable_id: string | null;
  line_number: number | null;
  description: string;
  sku: string | null;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  vat_rate: number;
  line_total: number | null;
  received_quantity: number;
  notes: string | null;
}

export function useSuppliers() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['suppliers', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('name');
      
      if (error) throw error;
      return data as Supplier[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useSupplier(id: string | undefined) {
  return useQuery({
    queryKey: ['supplier', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return data as Supplier;
    },
    enabled: !!id,
  });
}

export function useSupplierContacts(supplierId: string | undefined) {
  return useQuery({
    queryKey: ['supplier-contacts', supplierId],
    queryFn: async () => {
      if (!supplierId) return [];
      const { data, error } = await supabase
        .from('supplier_contacts')
        .select('*')
        .eq('supplier_id', supplierId)
        .order('is_primary', { ascending: false })
        .order('last_name');
      
      if (error) throw error;
      return data as SupplierContact[];
    },
    enabled: !!supplierId,
  });
}

export function usePurchaseOrders(status?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['purchase-orders', currentCompany?.id, status],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('purchase_orders')
        .select(`
          *,
          supplier:suppliers(id, name, code)
        `)
        .eq('company_id', currentCompany.id);
      
      if (status) {
        query = query.eq('status', status);
      }
      
      const { data, error } = await query.order('order_date', { ascending: false });
      
      if (error) throw error;
      return data as PurchaseOrder[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function usePurchaseOrder(id: string | undefined) {
  return useQuery({
    queryKey: ['purchase-order', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('purchase_orders')
        .select(`
          *,
          supplier:suppliers(*),
          lines:purchase_order_lines(*)
        `)
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return data as PurchaseOrder;
    },
    enabled: !!id,
  });
}

export function useCreateSupplier() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<Supplier>) => {
      const insertData = { ...data, company_id: currentCompany?.id } as any;
      const { data: result, error } = await supabase
        .from('suppliers')
        .insert(insertData)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast({ title: 'Fornitore creato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useUpdateSupplier() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Supplier> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('suppliers')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast({ title: 'Fornitore aggiornato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useDeleteSupplier() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('suppliers')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast({ title: 'Fornitore eliminato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useCreatePurchaseOrder() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<PurchaseOrder> & { lines?: Partial<PurchaseOrderLine>[] }) => {
      const { lines, ...orderData } = data;
      
      // Generate order number
      const { data: orderNumber } = await supabase
        .rpc('generate_purchase_order_number', { p_company_id: currentCompany?.id });
      
      const { data: order, error: orderError } = await supabase
        .from('purchase_orders')
        .insert({ 
          ...orderData, 
          company_id: currentCompany?.id,
          order_number: orderNumber || `OA-${Date.now()}`
        })
        .select()
        .single();
      
      if (orderError) throw orderError;
      
      // Insert lines if provided
      if (lines && lines.length > 0) {
        const linesWithOrderId = lines.map((line, index) => ({
          ...line,
          purchase_order_id: order.id,
          line_number: index + 1,
          line_total: (line.quantity || 0) * (line.unit_price || 0) * (1 - (line.discount_percent || 0) / 100)
        }));
        
        const { error: linesError } = await supabase
          .from('purchase_order_lines')
          .insert(linesWithOrderId);
        
        if (linesError) throw linesError;
      }
      
      return order;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      toast({ title: 'Ordine di acquisto creato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useUpdatePurchaseOrder() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<PurchaseOrder> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('purchase_orders')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      toast({ title: 'Ordine aggiornato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}
