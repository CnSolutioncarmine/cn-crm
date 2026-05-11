import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface VerizonAddressObject {
  AddressLine1?: string;
  AddressLine2?: string;
  Locality?: string;
  AdministrativeArea?: string;
  PostalCode?: string;
  Country?: string;
}

export interface VerizonVehicleLocation {
  VehicleNumber: string;
  VehicleName?: string;
  Latitude: number;
  Longitude: number;
  Speed: number;
  Heading: number;
  Address?: string | VerizonAddressObject;
  DtServer?: string;
  IgnitionStatus?: string;
  DisplayState?: number | string; // 0=Coverage, 1=Moving, 2=Stop, 3=Towing, 4=Idle or string
  Direction?: number;
  GeofenceName?: string;
  DeltaDistance?: number;
  DeltaTime?: number;
}

export interface VerizonVehicleStatus {
  VehicleNumber: string;
  DisplayState?: number;
  EngineMinutes?: number;
  IdleTime?: number;
  CurrentOdometer?: number;
  DriverName?: string;
  StoppedTimestamp?: string;
}

export interface VerizonVehicleEnriched extends VerizonVehicleLocation {
  EngineMinutes?: number;
  IdleTime?: number;
  CurrentOdometer?: number;
  DriverName?: string;
  StoppedTimestamp?: string;
  StoppedDuration?: string; // human readable
}

export function formatVerizonAddress(address: string | VerizonAddressObject | null | undefined): string {
  if (!address) return '';
  if (typeof address === 'string') return address;
  const parts = [
    address.AddressLine1,
    address.AddressLine2,
    address.Locality,
    address.AdministrativeArea,
    address.PostalCode,
  ].filter(Boolean);
  return parts.join(', ') || '';
}

// Normalize DisplayState from string or number to a consistent number
export function normalizeDisplayState(state?: string | number | null): number {
  if (state == null) return 0;
  if (typeof state === 'number') return state;
  const s = state.toLowerCase();
  if (s === 'moving') return 1;
  if (s === 'stop' || s === 'stopped') return 2;
  if (s === 'towing') return 3;
  if (s === 'idle') return 4;
  if (s === 'coverage') return 0;
  return 0;
}

export function getDisplayStateLabel(state?: number | string): string {
  const n = normalizeDisplayState(state);
  switch (n) {
    case 1: return 'In Movimento';
    case 2: return 'Fermo';
    case 3: return 'Traino';
    case 4: return 'Sosta Motore Acceso';
    default: return 'Sconosciuto';
  }
}

export function getDisplayStateColor(state?: number | string): string {
  const n = normalizeDisplayState(state);
  switch (n) {
    case 1: return 'hsl(142, 76%, 36%)'; // green
    case 2: return 'hsl(215, 20%, 65%)'; // gray
    case 3: return 'hsl(0, 84%, 60%)';   // red
    case 4: return 'hsl(32, 95%, 44%)';  // orange
    default: return 'hsl(215, 20%, 65%)';
  }
}

export function getDisplayStateBadgeClass(state?: number | string): string {
  const n = normalizeDisplayState(state);
  switch (n) {
    case 1: return 'bg-green-500/15 text-green-700 border-green-500/30';
    case 2: return 'bg-muted text-muted-foreground border-muted-foreground/30';
    case 3: return 'bg-destructive/15 text-destructive border-destructive/30';
    case 4: return 'bg-orange-500/15 text-orange-700 border-orange-500/30';
    default: return 'bg-muted text-muted-foreground border-muted-foreground/30';
  }
}

export interface VerizonMapping {
  id: string;
  company_id: string;
  vehicle_id: string | null;
  verizon_vehicle_number: string;
  last_lat: number | null;
  last_lon: number | null;
  last_speed: number | null;
  last_heading: number | null;
  last_address: string | null;
  last_sync_at: string | null;
}

async function callVerizonProxy(action: string, extra?: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('verizon-connect-proxy', {
    body: { action, ...extra },
  });
  if (error) throw new Error(error.message);
  if (!data?.success) throw new Error(data?.error || 'Unknown error');
  return data.data;
}

export function useVerizonMappings() {
  const { currentCompany } = useCompanyContext();
  return useQuery({
    queryKey: ['verizon-mappings', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from('verizon_vehicle_mappings')
        .select('*')
        .eq('company_id', currentCompany.id);
      if (error) throw error;
      return data as VerizonMapping[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useVerizonAllLocations(enabled = true) {
  const { data: mappings } = useVerizonMappings();

  return useQuery({
    queryKey: ['verizon', 'all-locations', mappings?.map(m => m.verizon_vehicle_number)],
    queryFn: async () => {
      if (!mappings || mappings.length === 0) return [];
      const vehicleNumbers = mappings.map(m => m.verizon_vehicle_number);
      const raw = await callVerizonProxy('get-multiple-locations', { vehicleNumbers });
      if (Array.isArray(raw)) {
        return raw.map((loc: any) => ({
          VehicleNumber: loc.VehicleNumber || '',
          VehicleName: loc.VehicleName || '',
          Latitude: loc.Latitude || 0,
          Longitude: loc.Longitude || 0,
          Speed: loc.Speed || 0,
          Heading: typeof loc.Heading === 'number' ? loc.Heading : 0,
          Address: formatVerizonAddress(loc.Address),
          DtServer: loc.UpdateUTC || loc.DtServer || '',
          IgnitionStatus: loc.DisplayState || loc.IgnitionStatus || '',
          DisplayState: loc.DisplayState ?? undefined,
          Direction: typeof loc.Direction === 'number' ? loc.Direction : (typeof loc.Heading === 'number' ? loc.Heading : 0),
          GeofenceName: loc.GeoFenceName || loc.GeofenceName || '',
          DeltaDistance: loc.DeltaDistance || 0,
          DeltaTime: loc.DeltaTime || 0,
        })) as VerizonVehicleLocation[];
      }
      return [];
    },
    refetchInterval: 60 * 1000, // 60 seconds
    enabled: enabled && !!mappings && mappings.length > 0,
  });
}

export function useVerizonAllStatuses(enabled = true) {
  const { data: mappings } = useVerizonMappings();

  return useQuery({
    queryKey: ['verizon', 'all-statuses', mappings?.map(m => m.verizon_vehicle_number)],
    queryFn: async () => {
      if (!mappings || mappings.length === 0) return [];
      const vehicleNumbers = mappings.map(m => m.verizon_vehicle_number);
      const raw = await callVerizonProxy('get-multiple-statuses', { vehicleNumbers });
      if (Array.isArray(raw)) {
        return raw.map((s: any) => ({
          VehicleNumber: s.VehicleNumber || '',
          DisplayState: s.DisplayState ?? undefined,
          EngineMinutes: s.EngineMinutes || 0,
          IdleTime: s.IdleTime || 0,
          CurrentOdometer: s.CurrentOdometer || 0,
          DriverName: s.DriverName || '',
          StoppedTimestamp: s.StoppedTimestamp || s.StopTimestamp || '',
        })) as VerizonVehicleStatus[];
      }
      return [];
    },
    refetchInterval: 60 * 1000,
    enabled: enabled && !!mappings && mappings.length > 0,
  });
}

function formatDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60000);
  if (totalMin < 1) return 'appena adesso';
  if (totalMin < 60) return `${totalMin} min`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}g ${remHours}h` : `${days}g`;
}

export function useVerizonEnrichedData(enabled = true) {
  const { data: locations, isLoading: locLoading, error: locError } = useVerizonAllLocations(enabled);
  const { data: statuses } = useVerizonAllStatuses(enabled);

  const enriched: VerizonVehicleEnriched[] = (locations || []).map(loc => {
    const status = statuses?.find(s => s.VehicleNumber === loc.VehicleNumber);
    const rawDisplayState = status?.DisplayState ?? loc.DisplayState;
    
    // Detect stale data: if last update > 10 min ago and state is "Moving", override to "Stop"
    const STALE_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes
    let effectiveDisplayState = rawDisplayState;
    const lastUpdate = loc.DtServer ? new Date(loc.DtServer).getTime() : 0;
    const isStale = lastUpdate > 0 && (Date.now() - lastUpdate) > STALE_THRESHOLD_MS;
    
    if (isStale && normalizeDisplayState(rawDisplayState) === 1) {
      // Vehicle was "Moving" but data is stale — it's not really moving
      effectiveDisplayState = 2; // Stop
    }
    
    // Also check: Speed is 0 but state says Moving
    if (normalizeDisplayState(rawDisplayState) === 1 && loc.Speed === 0) {
      effectiveDisplayState = 2; // Stop
    }

    const merged: VerizonVehicleEnriched = {
      ...loc,
      DisplayState: effectiveDisplayState,
      EngineMinutes: status?.EngineMinutes,
      IdleTime: status?.IdleTime,
      CurrentOdometer: status?.CurrentOdometer,
      DriverName: status?.DriverName,
      StoppedTimestamp: status?.StoppedTimestamp,
    };

    // Calculate stopped duration from last update time for stopped/idle vehicles
    const nState = normalizeDisplayState(merged.DisplayState);
    if (nState === 2 || nState === 4) {
      // Use StoppedTimestamp if available, otherwise use DtServer (last update time)
      const stoppedRef = merged.StoppedTimestamp 
        ? new Date(merged.StoppedTimestamp).getTime() 
        : lastUpdate;
      if (stoppedRef && !isNaN(stoppedRef)) {
        merged.StoppedDuration = formatDuration(Date.now() - stoppedRef);
      }
    }

    return merged;
  });

  return { data: enriched, isLoading: locLoading, error: locError };
}

export function useVerizonCachedLocations() {
  const { data: mappings } = useVerizonMappings();
  
  return (mappings || [])
    .filter(m => m.last_lat && m.last_lon)
    .map(m => ({
      VehicleNumber: m.verizon_vehicle_number,
      Latitude: m.last_lat!,
      Longitude: m.last_lon!,
      Speed: m.last_speed || 0,
      Heading: m.last_heading || 0,
      Address: m.last_address || '',
      DtServer: m.last_sync_at || '',
    } as VerizonVehicleLocation));
}

export function useSaveVerizonMapping() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (mapping: { verizon_vehicle_number: string; vehicle_id: string | null }) => {
      if (!currentCompany?.id) throw new Error('No company');
      const { data, error } = await supabase
        .from('verizon_vehicle_mappings')
        .upsert({
          company_id: currentCompany.id,
          verizon_vehicle_number: mapping.verizon_vehicle_number,
          vehicle_id: mapping.vehicle_id,
        }, { onConflict: 'company_id,verizon_vehicle_number' })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verizon-mappings'] });
      toast.success('Mappatura salvata');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useAddVerizonVehicle() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (verizonVehicleNumber: string) => {
      if (!currentCompany?.id) throw new Error('No company');
      const { data, error } = await supabase
        .from('verizon_vehicle_mappings')
        .insert({
          company_id: currentCompany.id,
          verizon_vehicle_number: verizonVehicleNumber,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verizon-mappings'] });
      toast.success('Veicolo aggiunto');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteVerizonMapping() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('verizon_vehicle_mappings')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verizon-mappings'] });
      toast.success('Veicolo rimosso');
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useSyncVerizonLocations() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error('No company');
      
      const { data: mappings, error: mErr } = await supabase
        .from('verizon_vehicle_mappings')
        .select('verizon_vehicle_number')
        .eq('company_id', currentCompany.id);
      if (mErr) throw mErr;
      if (!mappings || mappings.length === 0) throw new Error('Nessun veicolo configurato');

      const vehicleNumbers = mappings.map(m => m.verizon_vehicle_number);
      const locations = await callVerizonProxy('get-multiple-locations', { vehicleNumbers });

      if (!Array.isArray(locations)) return;

      for (const loc of locations as VerizonVehicleLocation[]) {
        await supabase
          .from('verizon_vehicle_mappings')
          .update({
            last_lat: loc.Latitude,
            last_lon: loc.Longitude,
            last_speed: loc.Speed,
            last_heading: loc.Heading,
            last_address: formatVerizonAddress(loc.Address) || null,
            last_sync_at: new Date().toISOString(),
          })
          .eq('company_id', currentCompany.id)
          .eq('verizon_vehicle_number', loc.VehicleNumber);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verizon-mappings'] });
      queryClient.invalidateQueries({ queryKey: ['verizon', 'all-locations'] });
      queryClient.invalidateQueries({ queryKey: ['verizon', 'all-statuses'] });
      toast.success('Posizioni sincronizzate');
    },
    onError: (e: Error) => toast.error('Errore sincronizzazione: ' + e.message),
  });
}

export function useTestVerizonConnection() {
  return useMutation({
    mutationFn: async () => {
      return await callVerizonProxy('test-token');
    },
    onSuccess: () => toast.success('Connessione Verizon Connect OK'),
    onError: (e: Error) => toast.error('Errore connessione: ' + e.message),
  });
}
