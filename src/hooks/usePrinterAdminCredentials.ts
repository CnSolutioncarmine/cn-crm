import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface PrinterAdminCredentialMeta {
  id: string;
  serial_number: string | null;
  ip_address: string | null;
  brand: string | null;
  model: string | null;
  username: string;
  notes: string | null;
  last_used_at: string | null;
  last_login_success: boolean | null;
  updated_at: string;
}

export interface PrinterCredentialRequest {
  id: string;
  serial_number: string | null;
  ip_address: string;
  brand: string | null;
  model: string | null;
  endpoint_path: string | null;
  reason: string | null;
  status: string;
  attempted_default_users: string[] | null;
  requested_at: string;
  agent_instance_id: string | null;
}

/**
 * Hook per gestire credenziali admin della singola macchina (vault cifrato).
 * Le password non vengono mai esposte: solo metadati. Per salvare si chiama
 * l'edge function `printer-credentials-vault` che cifra lato server.
 */
export function usePrinterAdminCredentials(machineId: string | null, opts: {
  serial_number?: string | null;
  ip_address?: string | null;
  brand?: string | null;
  model?: string | null;
}) {
  const { currentCompany } = useCompanyContext();
  const qc = useQueryClient();
  const companyId = currentCompany?.id ?? null;
  const key = ["printer-admin-cred", companyId, opts.serial_number, opts.ip_address];

  const { data: credential, isLoading } = useQuery({
    queryKey: key,
    queryFn: async (): Promise<PrinterAdminCredentialMeta | null> => {
      if (!companyId) return null;
      let q = supabase
        .from("printer_admin_credentials")
        .select("id, serial_number, ip_address, brand, model, username, notes, last_used_at, last_login_success, updated_at")
        .eq("company_id", companyId);
      if (opts.serial_number) q = q.eq("serial_number", opts.serial_number);
      else if (opts.ip_address) q = q.eq("ip_address", opts.ip_address).is("serial_number", null);
      else return null;
      const { data, error } = await q.maybeSingle();
      if (error) throw error;
      return (data as PrinterAdminCredentialMeta | null) ?? null;
    },
    enabled: !!companyId && !!machineId && (!!opts.serial_number || !!opts.ip_address),
  });

  const save = useMutation({
    mutationFn: async (input: { username: string; password: string; notes?: string; request_id?: string | null }) => {
      if (!companyId) throw new Error("Company non selezionata");
      if (!opts.serial_number && !opts.ip_address) throw new Error("Mancano serial o IP");
      const { data, error } = await supabase.functions.invoke("printer-credentials-vault", {
        body: {
          action: "upsert",
          company_id: companyId,
          serial_number: opts.serial_number || null,
          ip_address: opts.ip_address || null,
          brand: opts.brand || null,
          model: opts.model || null,
          username: input.username,
          password: input.password,
          notes: input.notes || null,
          request_id: input.request_id || null,
        },
      });
      if (error) throw error;
      if ((data as { error?: string })?.error) throw new Error((data as { error?: string }).error);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["printer-cred-requests", companyId] });
      toast.success("Credenziali admin salvate (cifrate)");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!companyId || !credential) return;
      const { error } = await supabase.functions.invoke("printer-credentials-vault", {
        body: { action: "delete", id: credential.id, company_id: companyId },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      toast.success("Credenziali rimosse");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    credential,
    isLoading,
    saveCredential: save.mutate,
    isSaving: save.isPending,
    removeCredential: remove.mutate,
    isRemoving: remove.isPending,
  };
}

/**
 * Lista delle richieste credenziali pending per la company corrente.
 * Permette al CRM di sapere quali stampanti hanno respinto le default e
 * richiedono inserimento manuale.
 */
export function usePrinterCredentialRequests(filters?: {
  serial_number?: string | null;
  ip_address?: string | null;
  status?: string;
}) {
  const { currentCompany } = useCompanyContext();
  const qc = useQueryClient();
  const companyId = currentCompany?.id ?? null;
  const key = ["printer-cred-requests", companyId, filters?.serial_number, filters?.ip_address, filters?.status ?? "pending"];

  const { data: requests, isLoading } = useQuery({
    queryKey: key,
    queryFn: async (): Promise<PrinterCredentialRequest[]> => {
      if (!companyId) return [];
      let q = supabase
        .from("printer_credential_requests")
        .select("id, serial_number, ip_address, brand, model, endpoint_path, reason, status, attempted_default_users, requested_at, agent_instance_id")
        .eq("company_id", companyId)
        .eq("status", filters?.status ?? "pending")
        .order("requested_at", { ascending: false });
      if (filters?.serial_number) q = q.eq("serial_number", filters.serial_number);
      if (filters?.ip_address) q = q.eq("ip_address", filters.ip_address);
      const { data, error } = await q;
      if (error) throw error;
      return (data as PrinterCredentialRequest[]) ?? [];
    },
    enabled: !!companyId,
  });

  const ignore = useMutation({
    mutationFn: async (request_id: string) => {
      if (!companyId) throw new Error("Company mancante");
      const { data, error } = await supabase.functions.invoke("printer-credentials-vault", {
        body: { action: "ignore_request", request_id, company_id: companyId },
      });
      if (error) throw error;
      if ((data as { error?: string })?.error) throw new Error((data as { error?: string }).error);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["printer-cred-requests", companyId] });
      toast.success("Richiesta ignorata");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    requests: requests ?? [],
    isLoading,
    ignoreRequest: ignore.mutate,
    isIgnoring: ignore.isPending,
  };
}