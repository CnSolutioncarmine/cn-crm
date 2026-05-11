import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";

// Company ID for the storefront
const STOREFRONT_COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

export interface EcommerceProfile {
  id: string;
  user_id: string;
  company_name: string | null;
  vat_number: string | null;
  email: string | null;
  phone: string | null;
}

export interface EcommerceClient {
  id: string;
  company_name: string;
  vat_number: string | null;
  sales_price_list_id: string | null;
  price_list?: {
    id: string;
    name: string;
    code: string;
  } | null;
}

export interface EcommerceAuthData {
  profile: EcommerceProfile | null;
  client: EcommerceClient | null;
  clientId: string | null;
  priceListId: string | null;
  priceListName: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

/**
 * Hook to get e-commerce authentication data including the linked client_id
 * for personalized pricing based on the user's VAT number.
 */
export function useEcommerceAuth(): EcommerceAuthData {
  const { user, loading: authLoading } = useAuthContext();

  // Fetch user's profile
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["ecommerce-profile", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      
      const { data, error } = await supabase
        .from("profiles")
        .select("id, user_id, company_name, vat_number, email, phone")
        .eq("user_id", user.id)
        .maybeSingle();
      
      if (error) {
        console.error("Error fetching profile:", error);
        return null;
      }
      
      return data as EcommerceProfile | null;
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 10, // 10 minutes
  });

  // Fetch linked client based on VAT number (strip country prefix for matching)
  const normalizedVat = profile?.vat_number?.replace(/^[A-Z]{2}/i, '').trim() || null;

  const { data: client, isLoading: clientLoading } = useQuery({
    queryKey: ["ecommerce-client", normalizedVat, STOREFRONT_COMPANY_ID],
    queryFn: async () => {
      if (!normalizedVat) return null;
      
      // Match client by VAT number within the storefront company
      const { data, error } = await supabase
        .from("clients")
        .select(`
          id,
          company_name,
          vat_number,
          sales_price_list_id,
          price_list:price_lists(id, name, code)
        `)
        .eq("company_id", STOREFRONT_COMPANY_ID)
        .eq("vat_number", normalizedVat)
        .maybeSingle();
      
      if (error) {
        console.error("Error fetching client:", error);
        return null;
      }
      
      return data as EcommerceClient | null;
    },
    enabled: !!normalizedVat,
    staleTime: 1000 * 60 * 10, // 10 minutes
  });

  const isLoading = authLoading || profileLoading || clientLoading;

  return {
    profile,
    client,
    clientId: client?.id || null,
    priceListId: client?.sales_price_list_id || null,
    priceListName: client?.price_list?.name || null,
    isAuthenticated: !!user,
    isLoading,
  };
}
