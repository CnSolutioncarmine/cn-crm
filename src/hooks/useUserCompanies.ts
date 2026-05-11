import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type CompanyRoleType = "owner" | "admin" | "member" | "viewer";

export interface UserCompanyMembership {
  id: string;
  company_id: string;
  user_id: string;
  role: CompanyRoleType;
  is_default: boolean;
  company: {
    id: string;
    name: string;
    logo_url: string | null;
  };
}

export interface CompanyOption {
  id: string;
  name: string;
  logo_url: string | null;
}

// Get all companies (for the selector)
export function useAllCompanies() {
  return useQuery({
    queryKey: ["all-companies"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, logo_url")
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      return data as CompanyOption[];
    },
  });
}

// Get company memberships for a specific user
export function useUserCompanyMemberships(userId: string | null) {
  return useQuery({
    queryKey: ["user-company-memberships", userId],
    queryFn: async () => {
      if (!userId) return [];

      const { data, error } = await supabase
        .from("company_memberships")
        .select(`
          id,
          company_id,
          user_id,
          role,
          is_default,
          companies:company_id (
            id,
            name,
            logo_url
          )
        `)
        .eq("user_id", userId);

      if (error) throw error;

      return (data || []).map((m: any) => ({
        id: m.id,
        company_id: m.company_id,
        user_id: m.user_id,
        role: m.role,
        is_default: m.is_default,
        company: m.companies,
      })) as UserCompanyMembership[];
    },
    enabled: !!userId,
  });
}

// Add a company membership
export function useAddCompanyMembership() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      userId,
      companyId,
      role,
      isDefault = false,
    }: {
      userId: string;
      companyId: string;
      role: CompanyRoleType;
      isDefault?: boolean;
    }) => {
      // Check if membership already exists
      const { data: existing } = await supabase
        .from("company_memberships")
        .select("id")
        .eq("user_id", userId)
        .eq("company_id", companyId)
        .single();

      if (existing) {
        throw new Error("L'utente ha già accesso a questa azienda");
      }

      const { error } = await supabase
        .from("company_memberships")
        .insert([{ user_id: userId, company_id: companyId, role, is_default: isDefault }]);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["user-company-memberships", variables.userId] });
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] });
      toast({
        title: "Azienda aggiunta",
        description: "L'utente può ora accedere all'azienda.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

// Update a company membership role
export function useUpdateCompanyMembership() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      membershipId,
      role,
      isDefault,
    }: {
      membershipId: string;
      role?: CompanyRoleType;
      isDefault?: boolean;
    }) => {
      const updates: any = {};
      if (role !== undefined) updates.role = role;
      if (isDefault !== undefined) updates.is_default = isDefault;

      const { error } = await supabase
        .from("company_memberships")
        .update(updates)
        .eq("id", membershipId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-company-memberships"] });
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] });
      toast({
        title: "Aggiornato",
        description: "Appartenenza aziendale aggiornata.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile aggiornare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Remove a company membership
export function useRemoveCompanyMembership() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (membershipId: string) => {
      const { error } = await supabase
        .from("company_memberships")
        .delete()
        .eq("id", membershipId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-company-memberships"] });
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] });
      toast({
        title: "Rimosso",
        description: "Accesso all'azienda revocato.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile rimuovere: " + error.message,
        variant: "destructive",
      });
    },
  });
}
