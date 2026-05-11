import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface ServicePriceList {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  is_default: boolean;
  is_active: boolean;
  // Call fee
  call_fee: number;
  call_fee_applies_lab: boolean;
  // Hourly rates
  hourly_rate_onsite: number;
  hourly_rate_lab: number;
  hourly_rate_remote: number;
  // Daily rate
  daily_rate: number;
  // Activity rate
  activity_rate: number;
  // Km costs
  km_rate: number;
  km_threshold_free: number;
  round_trip: boolean;
  use_km_tiers: boolean;
  // Multipliers
  overtime_multiplier: number;
  weekend_multiplier: number;
  holiday_multiplier: number;
  // Minimums
  min_billable_hours: number;
  min_billable_km: number;
  // Rounding
  billing_rounding: 'exact' | 'hour_fraction' | 'half_hour';
  created_at: string;
  updated_at: string;
}

export function useServicePriceLists() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["service_price_lists", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("service_price_lists")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("is_default", { ascending: false })
        .order("name", { ascending: true });

      if (error) throw error;
      return data as ServicePriceList[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useServicePriceList(id: string | undefined) {
  return useQuery({
    queryKey: ["service_price_lists", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("service_price_lists")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as ServicePriceList;
    },
    enabled: !!id,
  });
}

export function useDefaultPriceList() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["service_price_lists", "default", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from("service_price_lists")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_default", true)
        .maybeSingle();

      if (error) throw error;
      return data as ServicePriceList | null;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateServicePriceList() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Omit<Partial<ServicePriceList>, 'id' | 'created_at' | 'updated_at'> & { name: string }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      // If setting as default, unset others first
      if (data.is_default) {
        await supabase
          .from("service_price_lists")
          .update({ is_default: false })
          .eq("company_id", currentCompany.id);
      }
      
      const { data: result, error } = await supabase
        .from("service_price_lists")
        .insert([{ ...data, company_id: currentCompany.id }])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["service_price_lists"] });
      toast({
        title: "Listino creato",
        description: "Il listino prezzi è stato creato con successo.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile creare il listino: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateServicePriceList() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<ServicePriceList> & { id: string }) => {
      // If setting as default, unset others first
      if (data.is_default && currentCompany?.id) {
        await supabase
          .from("service_price_lists")
          .update({ is_default: false })
          .eq("company_id", currentCompany.id)
          .neq("id", id);
      }
      
      const { data: result, error } = await supabase
        .from("service_price_lists")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["service_price_lists"] });
      toast({
        title: "Listino aggiornato",
        description: "Le modifiche sono state salvate.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile aggiornare il listino: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useDeleteServicePriceList() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("service_price_lists")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["service_price_lists"] });
      toast({
        title: "Listino eliminato",
        description: "Il listino prezzi è stato rimosso.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare il listino: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Calculate ticket costs based on price list
export function calculateTicketCosts(
  priceList: ServicePriceList,
  interventionType: 'on_site' | 'laboratory' | 'remote',
  laborHours: number,
  distanceKm: number,
  isOvertime: boolean = false,
  isWeekend: boolean = false,
  isHoliday: boolean = false
) {
  let laborCost = 0;
  let callFee = 0;
  let kmCost = 0;
  
  // Labor cost based on intervention type
  const baseHourlyRate = interventionType === 'on_site' 
    ? priceList.hourly_rate_onsite 
    : interventionType === 'laboratory'
      ? priceList.hourly_rate_lab
      : priceList.hourly_rate_remote;
  
  // Apply rounding
  let roundedHours = laborHours;
  if (priceList.billing_rounding === 'hour_fraction') {
    roundedHours = Math.ceil(laborHours);
  } else if (priceList.billing_rounding === 'half_hour') {
    roundedHours = Math.ceil(laborHours * 2) / 2;
  }
  
  // Apply minimum billable hours
  const billableHours = Math.max(roundedHours, priceList.min_billable_hours);
  
  // Apply multipliers
  let multiplier = 1;
  if (isHoliday) multiplier = priceList.holiday_multiplier;
  else if (isWeekend) multiplier = priceList.weekend_multiplier;
  else if (isOvertime) multiplier = priceList.overtime_multiplier;
  
  laborCost = billableHours * baseHourlyRate * multiplier;
  
  // Call fee (only for on_site, or if applies to lab too)
  if (interventionType === 'on_site' || (interventionType === 'laboratory' && priceList.call_fee_applies_lab)) {
    callFee = priceList.call_fee;
  }
  
  // Km cost (only for on_site)
  if (interventionType === 'on_site' && distanceKm > 0) {
    const totalKm = priceList.round_trip ? distanceKm * 2 : distanceKm;
    const billableKm = Math.max(0, totalKm - priceList.km_threshold_free);
    kmCost = billableKm * priceList.km_rate;
  }
  
  return {
    laborCost,
    callFee,
    kmCost,
    totalCost: laborCost + callFee + kmCost,
    billableHours,
    billableKm: priceList.round_trip ? distanceKm * 2 : distanceKm
  };
}
