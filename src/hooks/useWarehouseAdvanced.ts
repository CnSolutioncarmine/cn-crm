import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useToast } from '@/hooks/use-toast';

// Types
export interface WarehouseZone {
  id: string;
  company_id: string;
  warehouse_id: string;
  code: string;
  name: string;
  zone_type: string;
  temperature_controlled: boolean;
  min_temperature?: number;
  max_temperature?: number;
  capacity?: number;
  notes?: string;
  is_active: boolean;
  warehouse?: {
    id: string;
    name: string;
  };
}

export interface WarehouseLocation {
  id: string;
  company_id: string;
  zone_id: string;
  code: string;
  description?: string;
  aisle?: string;
  rack?: string;
  shelf?: string;
  bin?: string;
  barcode?: string;
  capacity?: number;
  is_active: boolean;
  zone?: WarehouseZone;
}

export interface InventoryLot {
  id: string;
  company_id: string;
  consumable_id: string;
  lot_number: string;
  batch_number?: string;
  serial_number?: string;
  manufacturing_date?: string;
  expiry_date?: string;
  supplier_id?: string;
  purchase_document_id?: string;
  purchase_price?: number;
  quantity_received: number;
  quantity_remaining: number;
  status: string;
  notes?: string;
  consumable?: {
    id: string;
    name: string;
    sku: string;
  };
}

export interface InventoryCount {
  id: string;
  company_id: string;
  warehouse_id: string;
  zone_id?: string;
  count_type: string;
  status: string;
  scheduled_date?: string;
  started_at?: string;
  completed_at?: string;
  notes?: string;
  total_items: number;
  counted_items: number;
  variance_items: number;
  warehouse?: {
    id: string;
    name: string;
  };
  zone?: WarehouseZone;
}

export interface InventoryCountLine {
  id: string;
  count_id: string;
  consumable_id: string;
  location_id?: string;
  lot_id?: string;
  expected_quantity: number;
  counted_quantity?: number;
  variance: number;
  unit_cost?: number;
  variance_value: number;
  status: string;
  notes?: string;
  consumable?: {
    id: string;
    name: string;
    sku: string;
  };
}

export interface ReorderSuggestion {
  id: string;
  company_id: string;
  consumable_id: string;
  warehouse_id?: string;
  current_quantity: number;
  min_quantity: number;
  max_quantity?: number;
  suggested_quantity: number;
  avg_daily_usage?: number;
  days_of_stock?: number;
  priority: string;
  supplier_id?: string;
  last_purchase_price?: number;
  status: string;
  consumable?: {
    id: string;
    name: string;
    sku: string;
  };
  warehouse?: {
    id: string;
    name: string;
  };
}

export interface StockReservation {
  id: string;
  company_id: string;
  consumable_id: string;
  warehouse_id: string;
  lot_id?: string;
  quantity: number;
  reference_type: string;
  reference_id: string;
  reserved_at: string;
  expires_at?: string;
  status: string;
  notes?: string;
  consumable?: {
    id: string;
    name: string;
    sku: string;
  };
  warehouse?: {
    id: string;
    name: string;
  };
}

// === Zone Hooks ===
export function useWarehouseZones(warehouseId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['warehouse-zones', currentCompany?.id, warehouseId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('warehouse_zones')
        .select('*, warehouse:warehouses(id, name)')
        .eq('company_id', currentCompany.id);
      
      if (warehouseId) {
        query = query.eq('warehouse_id', warehouseId);
      }
      
      const { data, error } = await query.order('code');
      if (error) throw error;
      return data as unknown as WarehouseZone[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateWarehouseZone() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<WarehouseZone>) => {
      const insertData = { ...data, company_id: currentCompany?.id };
      const { data: result, error } = await supabase
        .from('warehouse_zones')
        .insert(insertData as any)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warehouse-zones'] });
      toast({ title: 'Zona creata con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useUpdateWarehouseZone() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<WarehouseZone> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('warehouse_zones')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warehouse-zones'] });
      toast({ title: 'Zona aggiornata con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

// === Location Hooks ===
export function useWarehouseLocations(zoneId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['warehouse-locations', currentCompany?.id, zoneId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('warehouse_locations')
        .select('*, zone:warehouse_zones(id, code, name, warehouse_id)')
        .eq('company_id', currentCompany.id);
      
      if (zoneId) {
        query = query.eq('zone_id', zoneId);
      }
      
      const { data, error } = await query.order('code');
      if (error) throw error;
      return data as unknown as WarehouseLocation[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateWarehouseLocation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<WarehouseLocation>) => {
      const insertData = { ...data, company_id: currentCompany?.id };
      const { data: result, error } = await supabase
        .from('warehouse_locations')
        .insert(insertData as any)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warehouse-locations'] });
      toast({ title: 'Ubicazione creata con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

// === Lot Hooks ===
export function useInventoryLots(consumableId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['inventory-lots', currentCompany?.id, consumableId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('inventory_lots')
        .select('*, consumable:consumables(id, name, sku)')
        .eq('company_id', currentCompany.id);
      
      if (consumableId) {
        query = query.eq('consumable_id', consumableId);
      }
      
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as InventoryLot[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useExpiringLots(daysAhead = 30) {
  const { currentCompany } = useCompanyContext();
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + daysAhead);

  return useQuery({
    queryKey: ['expiring-lots', currentCompany?.id, daysAhead],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('inventory_lots')
        .select('*, consumable:consumables(id, name, sku)')
        .eq('company_id', currentCompany.id)
        .eq('status', 'available')
        .lte('expiry_date', expiryDate.toISOString().split('T')[0])
        .gt('quantity_remaining', 0)
        .order('expiry_date');
      
      if (error) throw error;
      return data as unknown as InventoryLot[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateInventoryLot() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<InventoryLot>) => {
      const insertData = { 
        ...data, 
        company_id: currentCompany?.id,
        quantity_remaining: data.quantity_received || 0
      };
      const { data: result, error } = await supabase
        .from('inventory_lots')
        .insert(insertData as any)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory-lots'] });
      toast({ title: 'Lotto creato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

// === Inventory Count Hooks ===
export function useInventoryCounts(warehouseId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['inventory-counts', currentCompany?.id, warehouseId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('inventory_counts')
        .select('*, warehouse:warehouses(id, name), zone:warehouse_zones(id, code, name)')
        .eq('company_id', currentCompany.id);
      
      if (warehouseId) {
        query = query.eq('warehouse_id', warehouseId);
      }
      
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as InventoryCount[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useInventoryCountLines(countId: string) {
  return useQuery({
    queryKey: ['inventory-count-lines', countId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inventory_count_lines')
        .select('*, consumable:consumables(id, name, sku)')
        .eq('count_id', countId)
        .order('created_at');
      
      if (error) throw error;
      return data as unknown as InventoryCountLine[];
    },
    enabled: !!countId,
  });
}

export function useCreateInventoryCount() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<InventoryCount>) => {
      const insertData = { ...data, company_id: currentCompany?.id };
      const { data: result, error } = await supabase
        .from('inventory_counts')
        .insert(insertData as any)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory-counts'] });
      toast({ title: 'Inventario creato con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useUpdateInventoryCountLine() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, counted_quantity, notes }: { id: string; counted_quantity: number; notes?: string }) => {
      const { data: result, error } = await supabase
        .from('inventory_count_lines')
        .update({ 
          counted_quantity, 
          notes,
          counted_at: new Date().toISOString(),
          status: 'counted'
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory-count-lines'] });
      toast({ title: 'Conteggio salvato' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

// === Reorder Suggestions Hooks ===
export function useReorderSuggestions() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['reorder-suggestions', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('reorder_suggestions')
        .select('*, consumable:consumables(id, name, sku), warehouse:warehouses(id, name)')
        .eq('company_id', currentCompany.id)
        .eq('status', 'pending')
        .order('priority')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as unknown as ReorderSuggestion[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpdateReorderSuggestion() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { data: result, error } = await supabase
        .from('reorder_suggestions')
        .update({ 
          status,
          processed_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reorder-suggestions'] });
      toast({ title: 'Suggerimento aggiornato' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

// === Stock Reservations Hooks ===
export function useStockReservations(warehouseId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['stock-reservations', currentCompany?.id, warehouseId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('stock_reservations')
        .select('*, consumable:consumables(id, name, sku), warehouse:warehouses(id, name)')
        .eq('company_id', currentCompany.id)
        .eq('status', 'active');
      
      if (warehouseId) {
        query = query.eq('warehouse_id', warehouseId);
      }
      
      const { data, error } = await query.order('reserved_at', { ascending: false });
      if (error) throw error;
      return data as unknown as StockReservation[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateStockReservation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<StockReservation>) => {
      const insertData = { ...data, company_id: currentCompany?.id };
      const { data: result, error } = await supabase
        .from('stock_reservations')
        .insert(insertData as any)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock-reservations'] });
      queryClient.invalidateQueries({ queryKey: ['warehouse-inventory'] });
      toast({ title: 'Prenotazione creata con successo' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useCancelStockReservation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data: result, error } = await supabase
        .from('stock_reservations')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock-reservations'] });
      queryClient.invalidateQueries({ queryKey: ['warehouse-inventory'] });
      toast({ title: 'Prenotazione annullata' });
    },
    onError: (error: Error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

// === Barcode Lookup ===
export function useBarcodeLookup() {
  const { currentCompany } = useCompanyContext();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (barcode: string) => {
      if (!currentCompany?.id) throw new Error('No company selected');
      
      const { data, error } = await supabase
        .rpc('lookup_barcode', { 
          p_barcode: barcode, 
          p_company_id: currentCompany.id 
        });
      
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Barcode non trovato');
      }
      return data[0];
    },
    onError: (error: Error) => {
      toast({ title: 'Barcode non trovato', description: error.message, variant: 'destructive' });
    },
  });
}
