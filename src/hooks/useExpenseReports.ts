import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type ExpenseType = 'carburante' | 'autostrada' | 'vitto' | 'alloggio' | 'trasporto' | 'altro';
export type ExpenseStatus = 'bozza' | 'inviata' | 'approvata' | 'rifiutata' | 'rimborsata';

export interface ExpenseItem {
  id: string;
  expense_report_id: string;
  expense_type: ExpenseType;
  description: string | null;
  amount: number;
  expense_date: string;
  receipt_url: string | null;
  created_at: string;
}

export interface ExpenseReport {
  id: string;
  employee_id: string;
  report_date: string;
  description: string;
  status: ExpenseStatus;
  total_amount: number;
  approved_by: string | null;
  approved_at: string | null;
  reimbursed_at: string | null;
  rejection_reason: string | null;
  client_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  employee?: {
    first_name: string;
    last_name: string;
  };
  items?: ExpenseItem[];
}

export function useExpenseReports(employeeId?: string) {
  return useQuery({
    queryKey: ["expense_reports", employeeId],
    queryFn: async () => {
      let query = supabase
        .from("expense_reports")
        .select(`
          *,
          employee:employees!expense_reports_employee_id_fkey(first_name, last_name)
        `)
        .order("created_at", { ascending: false });

      if (employeeId) {
        query = query.eq("employee_id", employeeId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ExpenseReport[];
    },
  });
}

export function usePendingExpenseReports() {
  return useQuery({
    queryKey: ["expense_reports", "pending"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("expense_reports")
        .select(`
          *,
          employee:employees!expense_reports_employee_id_fkey(first_name, last_name)
        `)
        .eq("status", "inviata")
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as ExpenseReport[];
    },
  });
}

export function useExpenseReportWithItems(reportId: string | undefined) {
  return useQuery({
    queryKey: ["expense_reports", reportId, "items"],
    queryFn: async () => {
      if (!reportId) return null;
      
      const { data: report, error: reportError } = await supabase
        .from("expense_reports")
        .select("*")
        .eq("id", reportId)
        .maybeSingle();

      if (reportError) throw reportError;
      if (!report) return null;

      const { data: items, error: itemsError } = await supabase
        .from("expense_items")
        .select("*")
        .eq("expense_report_id", reportId)
        .order("expense_date", { ascending: false });

      if (itemsError) throw itemsError;

      return { ...report, items } as ExpenseReport;
    },
    enabled: !!reportId,
  });
}

export function useCreateExpenseReport() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: { employee_id: string; description: string; report_date?: string; client_id?: string; notes?: string }) => {
      const { data: result, error } = await supabase
        .from("expense_reports")
        .insert([data])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({
        title: "Nota spese creata",
        description: "Puoi ora aggiungere le voci di spesa.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile creare la nota spese: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useAddExpenseItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: { expense_report_id: string; expense_type: ExpenseType; amount: number; expense_date: string; description?: string }) => {
      const { data: result, error } = await supabase
        .from("expense_items")
        .insert([data])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({
        title: "Voce aggiunta",
        description: "La spesa è stata aggiunta alla nota.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile aggiungere la voce: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useSubmitExpenseReport() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (reportId: string) => {
      const { data: result, error } = await supabase
        .from("expense_reports")
        .update({ status: "inviata" })
        .eq("id", reportId)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({
        title: "Nota inviata",
        description: "La nota spese è stata inviata per approvazione.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile inviare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useApproveExpenseReport() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, approvedBy }: { id: string; approvedBy: string }) => {
      const { data: result, error } = await supabase
        .from("expense_reports")
        .update({
          status: "approvata",
          approved_by: approvedBy,
          approved_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({
        title: "Nota approvata",
        description: "La nota spese è stata approvata.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile approvare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useRejectExpenseReport() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const { data: result, error } = await supabase
        .from("expense_reports")
        .update({
          status: "rifiutata",
          rejection_reason: reason,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({
        title: "Nota rifiutata",
        description: "La nota spese è stata rifiutata.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile rifiutare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useMarkExpenseReimbursed() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data: result, error } = await supabase
        .from("expense_reports")
        .update({
          status: "rimborsata",
          reimbursed_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({
        title: "Rimborso completato",
        description: "La nota spese è stata segnata come rimborsata.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Errore: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateExpenseReport() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string; description?: string; notes?: string; report_date?: string; status?: ExpenseStatus }) => {
      const { data: result, error } = await supabase
        .from("expense_reports")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({ title: "Nota aggiornata", description: "Modifiche salvate." });
    },
    onError: (error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

export function useUpdateExpenseItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string; expense_type?: ExpenseType; amount?: number; expense_date?: string; description?: string | null; receipt_url?: string | null }) => {
      const { data: result, error } = await supabase
        .from("expense_items")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({ title: "Voce aggiornata", description: "Modifiche salvate." });
    },
    onError: (error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

export function useDeleteExpenseItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("expense_items")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({ title: "Voce eliminata", description: "La voce è stata rimossa." });
    },
    onError: (error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

export function useDuplicateExpenseReport() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (reportId: string) => {
      // Get original report
      const { data: original, error: fetchError } = await supabase
        .from("expense_reports")
        .select("*")
        .eq("id", reportId)
        .single();
      if (fetchError) throw fetchError;

      // Create new report as draft
      const { data: newReport, error: createError } = await supabase
        .from("expense_reports")
        .insert({
          employee_id: original.employee_id,
          description: original.description + " (copia)",
          report_date: new Date().toISOString().split("T")[0],
          status: "bozza",
          client_id: original.client_id,
          notes: original.notes,
        })
        .select()
        .single();
      if (createError) throw createError;

      // Copy items
      const { data: items, error: itemsError } = await supabase
        .from("expense_items")
        .select("*")
        .eq("expense_report_id", reportId);
      if (itemsError) throw itemsError;

      if (items && items.length > 0) {
        const newItems = items.map(item => ({
          expense_report_id: newReport.id,
          expense_type: item.expense_type,
          amount: item.amount,
          expense_date: item.expense_date,
          description: item.description,
        }));
        await supabase.from("expense_items").insert(newItems);
      }

      return newReport;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({ title: "Nota duplicata", description: "Creata una copia in bozza." });
    },
    onError: (error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}
