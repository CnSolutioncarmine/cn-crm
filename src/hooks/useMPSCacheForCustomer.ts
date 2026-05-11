import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface CustomerMPSDeviceData {
  id: string;
  mps_device_id: string;
  serial_number: string | null;
  machine_id: string | null;
  customer_description: string | null;
  product_brand: string | null;
  product_model: string | null;
  is_offline: boolean;
  last_update: string | null;
  counter_mono: number | null;
  counter_color: number | null;
  monthly_mono_volume: number | null;
  monthly_color_volume: number | null;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  drum_black: number | null;
  drum_cyan: number | null;
  drum_magenta: number | null;
  drum_yellow: number | null;
  maintenance_kit_black: number | null;
  maintenance_kit_color: number | null;
  fuser_unit: number | null;
  waste_toner: number | null;
  transfer_belt: number | null;
  transfer_roller: number | null;
  device_status: string | null;
  device_status_description: string | null;
  panel_message: string | null;
  last_error_message: string | null;
  alerts_data: any[];
}

// MPS SupplyType values
export const SUPPLY_TYPE_MAP: Record<number, string> = {
  1: 'drum',
  2: 'maintenance_kit',
  3: 'toner',
  4: 'waste_toner',
  5: 'fuser',
  6: 'transfer_belt',
  7: 'transfer_roller',
};

// Consumable types for UI
export type ConsumableType = 'toner' | 'drum' | 'maintenance' | 'waste' | 'fuser' | 'transfer';

export interface ConsumableInfo {
  type: ConsumableType;
  name: string;
  label: string;
  level: number | null;
  color?: string;
  bgClass: string;
  textClass: string;
  replacementsCount: number;
  stockQuantity: number;
  exhaustionDate?: string;
}

// Hook per clienti: non filtra per company_id, filtra per machine_id
export function useCustomerMPSData(machineId: string | null) {
  return useQuery({
    queryKey: ["customer-mps-data", machineId],
    queryFn: async () => {
      if (!machineId) return null;
      
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("*")
        .eq("machine_id", machineId)
        .maybeSingle();
      
      if (error) throw error;
      return data as CustomerMPSDeviceData | null;
    },
    enabled: !!machineId,
    staleTime: 2 * 60 * 1000,
  });
}

// Hook per caricare tutti i dati MPS per le macchine di un cliente
export function useCustomerMachinesMPS(machineIds: string[]) {
  return useQuery({
    queryKey: ["customer-machines-mps", machineIds],
    queryFn: async () => {
      if (!machineIds.length) return [];
      
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("*")
        .in("machine_id", machineIds);
      
      if (error) throw error;
      return (data || []) as CustomerMPSDeviceData[];
    },
    enabled: machineIds.length > 0,
    staleTime: 2 * 60 * 1000,
  });
}

// Utility per calcolo stima esaurimento
export function calculateExhaustionEstimate(
  currentLevel: number | null,
  monthlyVolume: number | null,
  tonerYield: number = 12000 // Default yield
): { pagesRemaining: number | null; exhaustionDate: string | null } {
  if (currentLevel === null || monthlyVolume === null || monthlyVolume <= 0) {
    return { pagesRemaining: null, exhaustionDate: null };
  }

  // Pagine residue stimate
  const pagesRemaining = Math.round((currentLevel / 100) * tonerYield);
  
  // Giorni residui basati sul volume mensile
  const daysRemaining = Math.round((pagesRemaining / monthlyVolume) * 30);
  
  if (daysRemaining <= 0) {
    return { pagesRemaining, exhaustionDate: null };
  }
  
  const exhaustionDate = new Date();
  exhaustionDate.setDate(exhaustionDate.getDate() + daysRemaining);
  
  return { 
    pagesRemaining, 
    exhaustionDate: exhaustionDate.toISOString().split('T')[0]
  };
}

// Mappa yield per modelli comuni
export const TONER_YIELD_MAP: Record<string, number> = {
  'EPSON WF-M5799': 40000,
  'EPSON WF-C5790': 10000,
  'KYOCERA ECOSYS': 15000,
  'KYOCERA TASKalfa': 25000,
  'RICOH IM C': 22000,
  'RICOH MP C': 18000,
  'DEFAULT': 12000,
};

export function getTonerYield(brand: string | null, model: string | null): number {
  if (!brand || !model) return TONER_YIELD_MAP.DEFAULT;
  
  const fullName = `${brand} ${model}`.toUpperCase();
  
  for (const [key, yield_] of Object.entries(TONER_YIELD_MAP)) {
    if (fullName.includes(key.toUpperCase())) {
      return yield_;
    }
  }
  
  return TONER_YIELD_MAP.DEFAULT;
}

// Interface per componenti di usura dal modello
export interface ModelWearComponent {
  id: string;
  component_name: string;
  component_type: string | null;
  lifecycle_pages: number | null;
  lifecycle_months: number | null;
  lifecycle_jobs: number | null;
  replacement_notes: string | null;
}

// Hook per caricare i componenti di usura definiti nel modello della macchina
export function useMachineWearComponents(machineId: string | null) {
  return useQuery({
    queryKey: ["machine-wear-components", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      
      // Prima ottengo il model_id dalla macchina
      const { data: machine, error: machineError } = await supabase
        .from("machines")
        .select("model_id")
        .eq("id", machineId)
        .single();
      
      if (machineError || !machine?.model_id) return [];
      
      // Poi ottengo i componenti di usura del modello
      const { data, error } = await supabase
        .from("model_wear_components")
        .select("*")
        .eq("model_id", machine.model_id);
      
      if (error) throw error;
      return (data || []) as ModelWearComponent[];
    },
    enabled: !!machineId,
    staleTime: 5 * 60 * 1000, // 5 minuti cache
  });
}
