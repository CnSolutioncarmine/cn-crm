import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useToast } from '@/hooks/use-toast';

export interface Warehouse {
  id: string;
  company_id: string;
  name: string;
  code: string | null;
  address: string | null;
  city: string | null;
  is_default: boolean;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WarehouseInventory {
  id: string;
  company_id: string;
  warehouse_id: string;
  consumable_id: string;
  quantity: number;
  reserved_quantity: number;
  location_code: string | null;
  min_quantity: number;
  max_quantity: number | null;
  last_count_date: string | null;
  consumable?: {
    id: string;
    name: string;
    sku: string;
    consumable_type: string;
  } | null;
  warehouse?: {
    id: string;
    name: string;
    code: string | null;
  } | null;
}

export interface WarehouseMovement {
  id: string;
  company_id: string;
  warehouse_id: string;
  to_warehouse_id: string | null;
  consumable_id: string;
  movement_type: 'in' | 'out' | 'transfer' | 'adjustment' | 'return' | 'consumption';
  quantity: number;
  reference_type: string | null;
  reference_id: string | null;
  unit_cost: number | null;
  total_cost: number | null;
  notes: string | null;
  movement_date: string;
  created_by: string | null;
  created_at: string;
  from_zone_id?: string | null;
  to_zone_id?: string | null;
  from_location_id?: string | null;
  to_location_id?: string | null;
  lot_id?: string | null;
  batch_number?: string | null;
  barcode_scanned?: string | null;
  consumable?: {
    id: string;
    name: string;
    sku: string;
  } | null;
  warehouse?: {
    id: string;
    name: string;
    code: string | null;
  } | null;
  to_warehouse?: {
    id: string;
    name: string;
    code: string | null;
  } | null;
}

export function useWarehouses() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['warehouses', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from('warehouses')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('is_default', { ascending: false })
        .order('name');
      
      if (error) throw error;
      return data as Warehouse[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useWarehouseInventory(warehouseId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['warehouse-inventory', currentCompany?.id, warehouseId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('warehouse_inventory')
        .select(`
          *,
          consumable:consumables(id, name, sku, consumable_type),
          warehouse:warehouses(id, name, code)
        `)
        .eq('company_id', currentCompany.id);
      
      if (warehouseId) {
        query = query.eq('warehouse_id', warehouseId);
      }
      
      const { data, error } = await query.order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as unknown as WarehouseInventory[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useWarehouseMovements(warehouseId?: string, limit = 100) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['warehouse-movements', currentCompany?.id, warehouseId, limit],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('warehouse_movements')
        .select(`
          *,
          consumable:consumables(id, name, sku),
          warehouse:warehouses!warehouse_movements_warehouse_id_fkey(id, name, code),
          to_warehouse:warehouses!warehouse_movements_to_warehouse_id_fkey(id, name, code)
        `)
        .eq('company_id', currentCompany.id);
      
      if (warehouseId) {
        query = query.or(`warehouse_id.eq.${warehouseId},to_warehouse_id.eq.${warehouseId}`);
      }
      
      const { data, error } = await query
        .order('movement_date', { ascending: false })
        .limit(limit);
      
      if (error) throw error;
      return data as WarehouseMovement[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useLowStockAlerts() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['low-stock-alerts', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data: allData, error: allError } = await supabase
        .from('warehouse_inventory')
        .select(`
          *,
          consumable:consumables(id, name, sku, consumable_type),
          warehouse:warehouses(id, name, code)
        `)
        .eq('company_id', currentCompany.id);
      
      if (allError) throw allError;
      
      return (allData as unknown as WarehouseInventory[]).filter(
        item => item.quantity <= item.min_quantity && item.min_quantity > 0
      );
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateWarehouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<Warehouse>) => {
      const insertData = { ...data, company_id: currentCompany?.id } as any;
      const { data: result, error } = await supabase
        .from('warehouses')
        .insert(insertData)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      toast({ title: 'Magazzino creato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useUpdateWarehouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Warehouse> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('warehouses')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      toast({ title: 'Magazzino aggiornato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useCreateWarehouseMovement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<WarehouseMovement>) => {
      const insertData = { 
        ...data, 
        company_id: currentCompany?.id,
        total_cost: data.unit_cost && data.quantity ? data.unit_cost * data.quantity : null
      } as any;
      const { data: result, error } = await supabase
        .from('warehouse_movements')
        .insert(insertData)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warehouse-movements'] });
      queryClient.invalidateQueries({ queryKey: ['warehouse-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['low-stock-alerts'] });
      toast({ title: 'Movimento registrato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}
