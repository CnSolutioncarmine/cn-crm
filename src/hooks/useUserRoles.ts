import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type AppRole = 'admin' | 'user' | 'hr' | 'commerciale' | 'responsabile_tecnico' | 'customer';

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export interface UserWithRole {
  id: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
  work_email: string | null;
  company_role: string;
  status: string;
  role?: AppRole | null;
  role_id?: string | null;
  company_count?: number;
}

export function useUsersWithRoles() {
  return useQuery({
    queryKey: ["users-with-roles"],
    queryFn: async () => {
      // Get all employees
      const { data: employees, error: empError } = await supabase
        .from("employees")
        .select("id, user_id, first_name, last_name, work_email, company_role, status")
        .order("last_name", { ascending: true });

      if (empError) throw empError;

      // Get all user roles
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("*");

      if (rolesError) throw rolesError;

      // Get all company memberships to count companies per user
      const { data: memberships, error: membershipsError } = await supabase
        .from("company_memberships")
        .select("user_id, company_id");

      if (membershipsError) throw membershipsError;

      // Count companies per user
      const companyCountByUser = new Map<string, number>();
      memberships?.forEach(m => {
        const count = companyCountByUser.get(m.user_id) || 0;
        companyCountByUser.set(m.user_id, count + 1);
      });

      // Merge employees with their roles and company count
      const usersWithRoles: UserWithRole[] = employees.map(emp => {
        const userRole = roles?.find(r => r.user_id === emp.user_id);
        return {
          ...emp,
          role: userRole?.role as AppRole | undefined,
          role_id: userRole?.id,
          company_count: emp.user_id ? (companyCountByUser.get(emp.user_id) || 0) : 0,
        };
      });

      return usersWithRoles;
    },
  });
}

export function useAssignRole() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ userId, role, existingRoleId }: { 
      userId: string; 
      role: AppRole; 
      existingRoleId?: string | null;
    }) => {
      if (existingRoleId) {
        // Update existing role
        const { error } = await supabase
          .from("user_roles")
          .update({ role })
          .eq("id", existingRoleId);

        if (error) throw error;
      } else {
        // Insert new role
        const { error } = await supabase
          .from("user_roles")
          .insert([{ user_id: userId, role }]);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] });
      queryClient.invalidateQueries({ queryKey: ["user-role"] });
      toast({
        title: "Ruolo assegnato",
        description: "Il ruolo è stato aggiornato con successo.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile assegnare il ruolo: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useRemoveRole() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (roleId: string) => {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("id", roleId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] });
      queryClient.invalidateQueries({ queryKey: ["user-role"] });
      toast({
        title: "Ruolo rimosso",
        description: "Il ruolo è stato rimosso con successo.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile rimuovere il ruolo: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Delete user account (admin only)
export function useDeleteUserAccount() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ userId, employeeId }: { userId: string; employeeId: string }) => {
      // First, remove the user_id from the employee record
      const { error: empError } = await supabase
        .from("employees")
        .update({ user_id: null })
        .eq("id", employeeId);

      if (empError) throw empError;

      // Delete user roles
      const { error: roleError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId);

      if (roleError) console.error("Error deleting roles:", roleError);

      // Delete module permissions
      const { error: permError } = await supabase
        .from("module_permissions")
        .delete()
        .eq("user_id", userId);

      if (permError) console.error("Error deleting permissions:", permError);

      // Delete company memberships
      const { error: memberError } = await supabase
        .from("company_memberships")
        .delete()
        .eq("user_id", userId);

      if (memberError) console.error("Error deleting memberships:", memberError);

      // Note: We cannot delete from auth.users directly from client
      // The user account remains but is now orphaned
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast({
        title: "Account eliminato",
        description: "L'account utente è stato scollegato dal dipendente.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare l'account: " + error.message,
        variant: "destructive",
      });
    },
  });
}
