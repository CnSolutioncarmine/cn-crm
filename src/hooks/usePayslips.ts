import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface Payslip {
  id: string;
  employee_id: string;
  period_month: number;
  period_year: number;
  file_url: string; // This is now the storage path, not a full URL
  file_name: string;
  gross_amount: number | null;
  net_amount: number | null;
  notes: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
  vacation_balance_days: number | null;
  vacation_used_ytd_days: number | null;
  permission_balance_hours: number | null;
  permission_used_ytd_hours: number | null;
  balances_extracted_at: string | null;
}

// Helper to get signed URL for private bucket
export async function getPayslipSignedUrl(filePath: string): Promise<string | null> {
  // If it's already a full URL (legacy data), extract the path
  const path = filePath.includes('/storage/v1/object/')
    ? filePath.split('/payslips/').pop() || filePath
    : filePath;
  
  const { data, error } = await supabase.storage
    .from("payslips")
    .createSignedUrl(path, 3600); // 1 hour expiry
  
  if (error) {
    console.error("Error creating signed URL:", error);
    return null;
  }
  return data.signedUrl;
}

// Helper to download payslip as blob (bypasses ad-blockers)
export async function downloadPayslipBlob(filePath: string): Promise<{ blob: Blob; filename: string } | null> {
  // If it's already a full URL (legacy data), extract the path
  const path = filePath.includes('/storage/v1/object/')
    ? filePath.split('/payslips/').pop() || filePath
    : filePath;
  
  const { data, error } = await supabase.storage
    .from("payslips")
    .download(path);
  
  if (error || !data) {
    console.error("Error downloading file:", error);
    return null;
  }
  
  // Extract filename from path
  const filename = path.split('/').pop() || 'busta-paga.pdf';
  
  return { blob: data, filename };
}

// Get payslips for a specific employee
export function useEmployeePayslips(employeeId: string | undefined) {
  return useQuery({
    queryKey: ["payslips", employeeId],
    queryFn: async () => {
      if (!employeeId) return [];
      
      const { data, error } = await supabase
        .from("payslips")
        .select("*")
        .eq("employee_id", employeeId)
        .order("period_year", { ascending: false })
        .order("period_month", { ascending: false });

      if (error) throw error;
      return data as Payslip[];
    },
    enabled: !!employeeId,
  });
}

// Get current user's payslips
export function useMyPayslips() {
  return useQuery({
    queryKey: ["my-payslips"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      // First get the employee id for the current user
      const { data: employee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!employee) return [];

      const { data, error } = await supabase
        .from("payslips")
        .select("*")
        .eq("employee_id", employee.id)
        .order("period_year", { ascending: false })
        .order("period_month", { ascending: false });

      if (error) throw error;
      return data as Payslip[];
    },
  });
}

// Upload payslip
export function useUploadPayslip() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      employeeId,
      file,
      periodMonth,
      periodYear,
      grossAmount,
      netAmount,
      notes,
    }: {
      employeeId: string;
      file: File;
      periodMonth: number;
      periodYear: number;
      grossAmount?: number;
      netAmount?: number;
      notes?: string;
    }) => {
      // Upload file to storage
      const fileExt = file.name.split('.').pop();
      const filePath = `${employeeId}/${periodYear}-${String(periodMonth).padStart(2, '0')}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from("payslips")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Get current employee for uploaded_by
      const { data: { user } } = await supabase.auth.getUser();
      const { data: currentEmployee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user?.id)
        .maybeSingle();

      // Insert payslip record - store path, not public URL (bucket is private)
      const { data: inserted, error: insertError } = await supabase
        .from("payslips")
        .upsert({
          employee_id: employeeId,
          period_month: periodMonth,
          period_year: periodYear,
          file_url: filePath, // Store path only, generate signed URL on download
          file_name: file.name,
          gross_amount: grossAmount || null,
          net_amount: netAmount || null,
          notes: notes || null,
          uploaded_by: currentEmployee?.id || null,
        }, {
          onConflict: 'employee_id,period_month,period_year',
        })
        .select("id")
        .single();

      if (insertError) throw insertError;

      // Estrazione automatica saldi ferie/permessi via AI (best-effort, non blocca l'upload)
      let extracted: {
        vacation_balance_days: number | null;
        vacation_used_ytd_days: number | null;
        permission_balance_hours: number | null;
        permission_used_ytd_hours: number | null;
      } | null = null;
      try {
        const { data: extractRes } = await supabase.functions.invoke(
          "extract-payslip-balances",
          { body: { payslip_id: inserted.id } },
        );
        if (extractRes?.success) extracted = extractRes.extracted;
      } catch (e) {
        console.warn("Estrazione saldi cedolino fallita:", e);
      }
      return { extracted };
    },
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ["payslips", variables.employeeId] });
      queryClient.invalidateQueries({ queryKey: ["my-payslips"] });
      queryClient.invalidateQueries({ queryKey: ["leave_balance", variables.employeeId] });
      const e = result?.extracted;
      const desc = e
        ? `Estratti automaticamente: ${e.vacation_balance_days ?? "?"} gg ferie, ${e.permission_balance_hours ?? "?"} h permessi residui.`
        : "Documento caricato. Estrazione automatica saldi non disponibile.";
      toast({
        title: "Busta paga caricata",
        description: desc,
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile caricare la busta paga: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Delete payslip
export function useDeletePayslip() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, employeeId }: { id: string; employeeId: string }) => {
      const { error } = await supabase
        .from("payslips")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["payslips", variables.employeeId] });
      queryClient.invalidateQueries({ queryKey: ["my-payslips"] });
      toast({
        title: "Busta paga eliminata",
        description: "Il documento è stato eliminato.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare la busta paga: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Helper to get month name
export const MONTH_NAMES = [
  "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
  "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"
];

// Re-estrai saldi da un cedolino già caricato
export function useExtractPayslipBalances() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ payslipId }: { payslipId: string; employeeId: string }) => {
      const { data, error } = await supabase.functions.invoke(
        "extract-payslip-balances",
        { body: { payslip_id: payslipId } },
      );
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Estrazione fallita");
      return data.extracted;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["payslips", vars.employeeId] });
      queryClient.invalidateQueries({ queryKey: ["leave_balance", vars.employeeId] });
      toast({ title: "Saldi aggiornati", description: "Saldi ferie/permessi estratti dal cedolino." });
    },
    onError: (error) => {
      toast({
        title: "Errore estrazione",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

// Correzione manuale dei saldi su un cedolino
export function useUpdatePayslipBalances() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({
      payslipId,
      employeeId: _employeeId,
      vacation_balance_days,
      vacation_used_ytd_days,
      permission_balance_hours,
      permission_used_ytd_hours,
    }: {
      payslipId: string;
      employeeId: string;
      vacation_balance_days: number | null;
      vacation_used_ytd_days: number | null;
      permission_balance_hours: number | null;
      permission_used_ytd_hours: number | null;
    }) => {
      const { error } = await supabase
        .from("payslips")
        .update({
          vacation_balance_days,
          vacation_used_ytd_days,
          permission_balance_hours,
          permission_used_ytd_hours,
          balances_extracted_at: new Date().toISOString(),
        })
        .eq("id", payslipId);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["payslips", vars.employeeId] });
      queryClient.invalidateQueries({ queryKey: ["leave_balance", vars.employeeId] });
      toast({ title: "Saldi aggiornati manualmente" });
    },
    onError: (error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

// Recupera l'ultimo cedolino con saldi estratti per un dipendente
export function useLatestPayslipBalances(employeeId: string | undefined) {
  return useQuery({
    queryKey: ["latest-payslip-balances", employeeId],
    queryFn: async () => {
      if (!employeeId) return null;
      const { data, error } = await supabase
        .from("payslips")
        .select(
          "id, period_month, period_year, vacation_balance_days, vacation_used_ytd_days, permission_balance_hours, permission_used_ytd_hours, balances_extracted_at",
        )
        .eq("employee_id", employeeId)
        .not("balances_extracted_at", "is", null)
        .order("period_year", { ascending: false })
        .order("period_month", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!employeeId,
  });
}
