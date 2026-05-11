import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import type { Client } from "./useClients";

export function useLeads() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["leads", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("status", "lead")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Client[];
    },
    enabled: !!currentCompany?.id,
  });
}

export interface CommercialAgent {
  id: string;
  first_name: string;
  last_name: string;
}

export function useCommercialAgents() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["commercial-agents", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("employees")
        .select("id, first_name, last_name")
        .eq("company_id", currentCompany.id)
        .eq("company_role", "commerciale")
        .eq("status", "attivo")
        .order("last_name", { ascending: true });

      if (error) throw error;
      return data as CommercialAgent[];
    },
    enabled: !!currentCompany?.id,
  });
}
