import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type ShippingCarrier = "GLS" | "BRT" | "SDA" | "Poste" | "DHL" | "UPS" | "FedEx" | "Altro";

export interface EcommerceShippingMethod {
  id: string;
  company_id: string | null;
  name: string;
  carrier: ShippingCarrier;
  description: string | null;
  base_cost: number;
  cost_per_kg: number;
  free_above: number | null;
  min_weight_kg: number | null;
  max_weight_kg: number | null;
  delivery_days_min: number | null;
  delivery_days_max: number | null;
  tracking_url_template: string | null;
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface EcommerceShippingZone {
  id: string;
  company_id: string | null;
  name: string;
  provinces: string[] | null;
  regions: string[] | null;
  cap_ranges: { from: string; to: string }[] | null;
  extra_cost: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Shipping Methods Hooks
export function useEcommerceShippingMethods() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ecommerce-shipping-methods", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("ecommerce_shipping_methods")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("sort_order");

      if (error) throw error;
      return data as EcommerceShippingMethod[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateShippingMethod() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (method: Omit<EcommerceShippingMethod, "id" | "company_id" | "created_at" | "updated_at">) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("ecommerce_shipping_methods")
        .insert({ ...method, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-shipping-methods"] });
      toast.success("Metodo spedizione creato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateShippingMethod() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...method }: Partial<EcommerceShippingMethod> & { id: string }) => {
      const { data, error } = await supabase
        .from("ecommerce_shipping_methods")
        .update(method)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-shipping-methods"] });
      toast.success("Metodo aggiornato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteShippingMethod() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ecommerce_shipping_methods")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-shipping-methods"] });
      toast.success("Metodo eliminato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Shipping Zones Hooks
export function useEcommerceShippingZones() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ecommerce-shipping-zones", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("ecommerce_shipping_zones")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("name");

      if (error) throw error;
      return data as EcommerceShippingZone[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateShippingZone() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (zone: Omit<EcommerceShippingZone, "id" | "company_id" | "created_at" | "updated_at">) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("ecommerce_shipping_zones")
        .insert({ ...zone, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-shipping-zones"] });
      toast.success("Zona creata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateShippingZone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...zone }: Partial<EcommerceShippingZone> & { id: string }) => {
      const { data, error } = await supabase
        .from("ecommerce_shipping_zones")
        .update(zone)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-shipping-zones"] });
      toast.success("Zona aggiornata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteShippingZone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ecommerce_shipping_zones")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-shipping-zones"] });
      toast.success("Zona eliminata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Shipping Cost Tiers
export type ShippingTierType = "warehouse_delivery" | "customer_delivery" | "floor_delivery";

export interface EcommerceShippingCostTier {
  id: string;
  company_id: string | null;
  tier_type: ShippingTierType;
  min_value: number;
  max_value: number | null;
  cost: number;
  sell_price: number | null;
  label: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export function useShippingCostTiers(tierType?: ShippingTierType) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ecommerce-shipping-cost-tiers", currentCompany?.id, tierType],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from("ecommerce_shipping_cost_tiers")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("sort_order");

      if (tierType) {
        query = query.eq("tier_type", tierType);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as EcommerceShippingCostTier[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpsertShippingCostTier() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (tier: Partial<EcommerceShippingCostTier> & { tier_type: ShippingTierType; min_value: number; cost: number }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      if (tier.id) {
        const { id, ...rest } = tier;
        const { data, error } = await supabase
          .from("ecommerce_shipping_cost_tiers")
          .update(rest)
          .eq("id", id)
          .select()
          .single();
        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase
          .from("ecommerce_shipping_cost_tiers")
          .insert({ ...tier, company_id: currentCompany.id })
          .select()
          .single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-shipping-cost-tiers"] });
      toast.success("Fascia salvata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteShippingCostTier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ecommerce_shipping_cost_tiers")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-shipping-cost-tiers"] });
      toast.success("Fascia eliminata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

/**
 * Utility: find the matching cost tier for a given value (order amount or weight)
 */
export function findMatchingTierCost(tiers: EcommerceShippingCostTier[], value: number): number | null {
  const sorted = [...tiers].filter(t => t.is_active).sort((a, b) => a.sort_order - b.sort_order);
  for (const tier of sorted) {
    const inMin = value >= tier.min_value;
    const inMax = tier.max_value === null || value <= tier.max_value;
    if (inMin && inMax) return tier.cost;
  }
  return null;
}
