import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type WebsiteProjectStatus = 
  | "attesa_materiali"
  | "in_lavorazione"
  | "revisione_cliente"
  | "completato"
  | "online";

export interface WebsiteProject {
  id: string;
  company_id: string;
  client_id: string;
  quote_id: string | null;
  project_name: string;
  status: WebsiteProjectStatus;
  assigned_team: string[];
  start_date: string | null;
  estimated_end_date: string | null;
  actual_end_date: string | null;
  domain: string | null;
  hosting_provider: string | null;
  notes: string | null;
  materials_completion_percent: number;
  last_material_update: string | null;
  created_at: string;
  updated_at: string;
  clients?: {
    company_name: string;
  };
  website_quotes?: {
    quote_number: string;
    website_type: string;
    package: string;
    price: number;
  };
}

export const useWebsiteProjects = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["website-projects", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("website_projects")
        .select(`
          *,
          clients (company_name, business_sign),
          website_quotes (quote_number, website_type, package, price)
        `)
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as WebsiteProject[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useWebsiteProject = (id: string | null) => {
  return useQuery({
    queryKey: ["website-project", id],
    queryFn: async () => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("website_projects")
        .select(`
          *,
          clients (company_name, legal_address, vat_number),
          website_quotes (*)
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as WebsiteProject;
    },
    enabled: !!id,
  });
};

export const useCustomerWebsiteProjects = (clientId: string | null) => {
  return useQuery({
    queryKey: ["customer-website-projects", clientId],
    queryFn: async () => {
      if (!clientId) return [];

      const { data, error } = await supabase
        .from("website_projects")
        .select(`
          *,
          website_quotes (quote_number, website_type, package, price)
        `)
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as WebsiteProject[];
    },
    enabled: !!clientId,
  });
};

export const useUpdateWebsiteProject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<WebsiteProject> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("website_projects")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["website-projects"] });
      queryClient.invalidateQueries({ queryKey: ["website-project", data.id] });
      toast.success("Progetto aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento");
      console.error(error);
    },
  });
};

export const useDeleteWebsiteProject = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("website_projects")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-projects"] });
      toast.success("Progetto eliminato");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione");
      console.error(error);
    },
  });
};
