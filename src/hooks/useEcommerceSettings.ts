import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface EcommerceSettings {
  id: string;
  company_id: string | null;
  store_name: string;
  store_domain: string | null;
  allowed_domains: string[] | null;
  default_markup_percent: number;
  min_order_amount: number;
  vat_rate: number;
  free_shipping_threshold: number | null;
  default_shipping_cost: number;
  enable_stripe: boolean;
  enable_bank_transfer: boolean;
  stripe_publishable_key: string | null;
  bank_iban: string | null;
  bank_beneficiary: string | null;
  bank_bic: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Loyalty fields
  loyalty_enabled: boolean;
  points_per_euro: number;
  points_expiry_months: number;
  welcome_bonus_points: number;
  // Pixel & Feed fields
  fb_pixel_id: string | null;
  fb_access_token: string | null;
  tiktok_pixel_id: string | null;
  tiktok_access_token: string | null;
  feed_enabled: boolean;
}

export function useEcommerceSettings() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ecommerce-settings", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from("ecommerce_settings")
        .select("*")
        .eq("company_id", currentCompany.id)
        .maybeSingle();

      if (error) throw error;
      return data as EcommerceSettings | null;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateEcommerceSettings() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (settings: Partial<EcommerceSettings>) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("ecommerce_settings")
        .insert({ 
          ...settings, 
          company_id: currentCompany.id,
          store_name: settings.store_name || currentCompany.name || "E-Commerce"
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-settings"] });
      toast.success("Impostazioni e-commerce create");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateEcommerceSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...settings }: Partial<EcommerceSettings> & { id: string }) => {
      const { data, error } = await supabase
        .from("ecommerce_settings")
        .update(settings)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-settings"] });
      toast.success("Impostazioni salvate");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Hook combinato per ottenere o creare le impostazioni
export function useEcommerceSettingsWithDefault() {
  const { data: settings, isLoading } = useEcommerceSettings();
  const createSettings = useCreateEcommerceSettings();
  const { currentCompany } = useCompanyContext();

  const initializeSettings = async () => {
    if (!settings && currentCompany?.id && !createSettings.isPending) {
      await createSettings.mutateAsync({
        store_name: currentCompany.name || "E-Commerce",
        store_domain: "",
        default_markup_percent: 25,
        min_order_amount: 0,
        vat_rate: 22,
        free_shipping_threshold: 100,
        default_shipping_cost: 7.90,
        enable_stripe: true,
        enable_bank_transfer: true,
        bank_iban: currentCompany.bank_iban || null,
        bank_beneficiary: currentCompany.bank_beneficiary || null,
        bank_bic: currentCompany.bank_bic || null,
        contact_email: currentCompany.email || null,
        contact_phone: currentCompany.phone || null,
      });
    }
  };

  return { 
    settings, 
    isLoading, 
    initializeSettings,
    isInitializing: createSettings.isPending 
  };
}
