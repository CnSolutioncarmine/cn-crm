import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type EmploymentType = 'dipendente' | 'collaboratore' | 'tecnico_esterno';
export type CompanyRole = 'ufficio' | 'commerciale' | 'tecnico' | 'direzione';
export type EmployeeStatus = 'attivo' | 'sospeso' | 'cessato';

export interface Employee {
  id: string;
  company_id: string | null;
  user_id: string | null;
  first_name: string;
  last_name: string;
  fiscal_code: string | null;
  birth_date: string | null;
  birth_place: string | null;
  address: string | null;
  city: string | null;
  postal_code: string | null;
  province: string | null;
  phone: string | null;
  mobile: string | null;
  personal_email: string | null;
  work_email: string | null;
  employment_type: EmploymentType;
  company_role: CompanyRole;
  is_technician: boolean;
  department: string | null;
  job_title: string | null;
  manager_id: string | null;
  hire_date: string | null;
  end_date: string | null;
  status: EmployeeStatus;
  notes: string | null;
  commission_percentage: number | null;
  created_at: string;
  updated_at: string;
  manager?: Employee | null;
}

export interface CreateEmployeeData {
  first_name: string;
  last_name: string;
  fiscal_code?: string;
  birth_date?: string;
  birth_place?: string;
  address?: string;
  city?: string;
  postal_code?: string;
  province?: string;
  phone?: string;
  mobile?: string;
  personal_email?: string;
  work_email?: string;
  employment_type?: EmploymentType;
  company_role?: CompanyRole;
  is_technician?: boolean;
  department?: string;
  job_title?: string;
  manager_id?: string;
  hire_date?: string;
  status?: EmployeeStatus;
  notes?: string;
  commission_percentage?: number;
}

export function useEmployees() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["employees", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("employees")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("last_name", { ascending: true });

      if (error) throw error;
      return data as Employee[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useEmployee(id: string | undefined) {
  return useQuery({
    queryKey: ["employees", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("employees")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as Employee;
    },
    enabled: !!id,
  });
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateEmployeeData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data: result, error } = await supabase
        .from("employees")
        .insert([{ ...data, company_id: currentCompany.id }])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast({
        title: "Dipendente creato",
        description: "Il dipendente è stato aggiunto con successo.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile creare il dipendente: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Employee> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("employees")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast({
        title: "Dipendente aggiornato",
        description: "Le modifiche sono state salvate.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile aggiornare il dipendente: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("employees")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast({
        title: "Dipendente eliminato",
        description: "Il dipendente è stato rimosso.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare il dipendente: " + error.message,
        variant: "destructive",
      });
    },
  });
}
