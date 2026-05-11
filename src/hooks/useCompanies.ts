import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Company {
  id: string;
  name: string;
  vat_number: string | null;
  fiscal_code: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  phone: string | null;
  email: string | null;
  pec: string | null;
  sdi: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  website: string | null;
  description: string | null;
  sede_logistica_address: string | null;
  sede_logistica_lat: number | null;
  sede_logistica_lon: number | null;
  ai_assistant_name: string | null;
  // Bank details for wire transfers
  bank_name: string | null;
  bank_iban: string | null;
  bank_bic: string | null;
  bank_beneficiary: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateCompanyData {
  name: string;
  vat_number?: string;
  fiscal_code?: string;
  address?: string;
  city?: string;
  province?: string;
  postal_code?: string;
  phone?: string;
  email?: string;
  pec?: string;
  sdi?: string;
  logo_url?: string;
  favicon_url?: string;
  primary_color?: string;
  secondary_color?: string;
  website?: string;
  description?: string;
  sede_logistica_address?: string;
  sede_logistica_lat?: number;
  sede_logistica_lon?: number;
  ai_assistant_name?: string;
  // Bank details
  bank_name?: string;
  bank_iban?: string;
  bank_bic?: string;
  bank_beneficiary?: string;
}

export function useCompanies() {
  return useQuery({
    queryKey: ["companies"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select("*")
        .order("name");

      if (error) throw error;
      return data as Company[];
    },
  });
}

export function useCreateCompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (company: CreateCompanyData) => {
      const { data, error } = await supabase
        .from("companies")
        .insert(company)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      toast.success("Azienda creata con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione: " + error.message);
    },
  });
}

export function useUpdateCompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...company }: Partial<Company> & { id: string }) => {
      const { data, error } = await supabase
        .from("companies")
        .update(company)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      toast.success("Azienda aggiornata");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento: " + error.message);
    },
  });
}

export function useDeleteCompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("companies")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      toast.success("Azienda eliminata");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione: " + error.message);
    },
  });
}

// Company Memberships
export interface CompanyMembershipWithUser {
  id: string;
  user_id: string;
  company_id: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  is_default: boolean;
  created_at: string;
  employee?: {
    first_name: string;
    last_name: string;
    work_email: string | null;
  };
}

export function useCompanyMemberships(companyId: string | null) {
  return useQuery({
    queryKey: ["company-memberships", companyId],
    queryFn: async () => {
      if (!companyId) return [];

      const { data, error } = await supabase
        .from("company_memberships")
        .select(`
          *,
          employees:user_id (first_name, last_name, work_email)
        `)
        .eq("company_id", companyId);

      if (error) throw error;
      return data as unknown as CompanyMembershipWithUser[];
    },
    enabled: !!companyId,
  });
}

export function useAddCompanyMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { user_id: string; company_id: string; role: 'owner' | 'admin' | 'member' | 'viewer' }) => {
      const { data: result, error } = await supabase
        .from("company_memberships")
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["company-memberships", variables.company_id] });
      toast.success("Membro aggiunto");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useRemoveCompanyMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, companyId }: { id: string; companyId: string }) => {
      const { error } = await supabase
        .from("company_memberships")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return companyId;
    },
    onSuccess: (companyId) => {
      queryClient.invalidateQueries({ queryKey: ["company-memberships", companyId] });
      toast.success("Membro rimosso");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}
