import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface SupplierFtpConfig {
  id: string;
  company_id: string | null;
  supplier_name: string;
  ftp_host: string;
  ftp_port: number;
  ftp_user: string;
  ftp_password_encrypted: string | null;
  products_file_pattern: string | null;
  assets_file_pattern: string | null;
  stock_file_pattern: string | null;
  products_sync_hours: number;
  stock_sync_minutes: number;
  field_mapping: unknown;
  apply_default_markup: boolean;
  is_active: boolean;
  last_products_sync: string | null;
  last_stock_sync: string | null;
  last_sync_status: "success" | "error" | "running" | null;
  last_sync_log: string | null;
  created_at: string;
  updated_at: string;
  // Asset sync fields
  assets_sync_days: number;
  assets_sync_enabled: boolean;
  assets_sync_on_new_products: boolean;
  last_assets_sync: string | null;
}

export interface FtpSyncLog {
  id: string;
  company_id: string | null;
  config_id: string | null;
  sync_type: "products" | "stock" | "images";
  started_at: string;
  completed_at: string | null;
  status: "running" | "success" | "error";
  total_records: number | null;
  inserted: number | null;
  updated: number | null;
  errors: number | null;
  error_details: unknown[] | null;
  created_at: string;
}

export function useSupplierFtpConfig() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["supplier-ftp-config", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from("supplier_ftp_config")
        .select("*")
        .eq("company_id", currentCompany.id)
        .maybeSingle();

      if (error) throw error;
      return data as SupplierFtpConfig | null;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateFtpConfig() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (config: Partial<SupplierFtpConfig>) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const insertData = {
        company_id: currentCompany.id,
        supplier_name: config.supplier_name || "PBS Holding / Desktoo",
        ftp_host: config.ftp_host || "",
        ftp_port: config.ftp_port || 21,
        ftp_user: config.ftp_user || "",
        ftp_password_encrypted: config.ftp_password_encrypted || null,
        products_file_pattern: config.products_file_pattern || null,
        assets_file_pattern: config.assets_file_pattern || null,
        stock_file_pattern: config.stock_file_pattern || null,
        products_sync_hours: config.products_sync_hours || 4,
        stock_sync_minutes: config.stock_sync_minutes || 30,
        apply_default_markup: config.apply_default_markup ?? true,
        is_active: config.is_active ?? true,
      };

      const { data, error } = await supabase
        .from("supplier_ftp_config")
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["supplier-ftp-config"] });
      toast.success("Configurazione FTP salvata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateFtpConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...config }: Partial<SupplierFtpConfig> & { id: string }) => {
      // Remove field_mapping from the update to avoid type issues
      const { field_mapping, ...safeConfig } = config;
      
      const { data, error } = await supabase
        .from("supplier_ftp_config")
        .update(safeConfig)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["supplier-ftp-config"] });
      toast.success("Configurazione aggiornata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useFtpSyncLogs() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ftp-sync-logs", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("ftp_sync_logs")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("started_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return data as FtpSyncLog[];
    },
    enabled: !!currentCompany?.id,
  });
}
