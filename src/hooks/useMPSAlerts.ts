import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface MPSAlertConfig {
  id: string;
  company_id: string | null;
  alert_type: string;
  threshold: number | null;
  severity: string;
  notify_email: boolean | null;
  notify_app: boolean | null;
  auto_create_ticket: boolean | null;
  auto_create_order: boolean | null;
  recipients: string[];
  enabled: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface MPSAlertLog {
  id: string;
  company_id: string | null;
  config_id: string | null;
  alert_type: string;
  mps_device_id: string | null;
  machine_id: string | null;
  client_id: string | null;
  device_name: string | null;
  message: string;
  details: Record<string, unknown> | null;
  severity: string;
  acknowledged: boolean | null;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  resolved: boolean | null;
  resolved_at: string | null;
  ticket_id: string | null;
  order_id: string | null;
  created_at: string;
}

export const ALERT_TYPES = [
  { value: "device_offline", label: "Dispositivo Offline", icon: "WifiOff" },
  { value: "toner_critical", label: "Toner Critico (<10%)", icon: "AlertTriangle" },
  { value: "toner_low", label: "Toner Basso (<20%)", icon: "AlertCircle" },
  { value: "error", label: "Errore Dispositivo", icon: "XCircle" },
  { value: "counter_anomaly", label: "Anomalia Contatori", icon: "TrendingUp" },
  { value: "maintenance_due", label: "Manutenzione Necessaria", icon: "Wrench" },
];

export function useMPSAlertConfigs() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["mps-alert-configs", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("mps_alerts_config")
        .select("*")
        .eq("company_id", currentCompany.id);

      if (error) throw error;
      return data as MPSAlertConfig[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpdateMPSAlertConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      configId,
      updates,
    }: {
      configId: string;
      updates: Partial<MPSAlertConfig>;
    }) => {
      const { data, error } = await supabase
        .from("mps_alerts_config")
        .update(updates)
        .eq("id", configId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mps-alert-configs"] });
      toast.success("Configurazione salvata");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useCreateMPSAlertConfig() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (config: Partial<MPSAlertConfig>) => {
      const { data, error } = await supabase
        .from("mps_alerts_config")
        .insert({
          alert_type: config.alert_type || "device_offline",
          threshold: config.threshold,
          severity: config.severity || "warning",
          notify_email: config.notify_email || false,
          notify_app: config.notify_app || true,
          auto_create_ticket: config.auto_create_ticket || false,
          auto_create_order: config.auto_create_order || false,
          recipients: config.recipients || [],
          enabled: config.enabled ?? true,
          company_id: currentCompany?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mps-alert-configs"] });
      toast.success("Configurazione creata");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useInitializeAlertConfigs() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error("No company");

      // Check if configs already exist
      const { data: existing } = await supabase
        .from("mps_alerts_config")
        .select("id")
        .eq("company_id", currentCompany.id)
        .limit(1);

      if (existing && existing.length > 0) {
        return { message: "Already initialized" };
      }

      // Create default configs one by one
      const defaultConfigs = [
        { alert_type: "device_offline", threshold: 24, severity: "warning", notify_app: true, enabled: true },
        { alert_type: "toner_critical", threshold: 10, severity: "critical", notify_app: true, auto_create_order: true, enabled: true },
        { alert_type: "toner_low", threshold: 20, severity: "warning", notify_app: true, enabled: true },
        { alert_type: "error", threshold: null, severity: "critical", notify_app: true, auto_create_ticket: true, enabled: true },
        { alert_type: "maintenance_due", threshold: 5, severity: "warning", notify_app: true, enabled: true },
      ];

      for (const config of defaultConfigs) {
        await supabase.from("mps_alerts_config").insert({
          alert_type: config.alert_type,
          threshold: config.threshold,
          severity: config.severity,
          notify_app: config.notify_app,
          auto_create_order: config.auto_create_order || false,
          auto_create_ticket: config.auto_create_ticket || false,
          enabled: config.enabled,
          company_id: currentCompany.id,
          recipients: [],
        });
      }
      const error = null;

      if (error) throw error;
      return { message: "Initialized" };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mps-alert-configs"] });
    },
  });
}

export function useMPSAlertLogs(filters?: {
  acknowledged?: boolean;
  severity?: string;
  alertType?: string;
}) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["mps-alert-logs", currentCompany?.id, filters],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("mps_alert_log")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (filters?.acknowledged !== undefined) {
        query = query.eq("acknowledged", filters.acknowledged);
      }
      if (filters?.severity) {
        query = query.eq("severity", filters.severity);
      }
      if (filters?.alertType) {
        query = query.eq("alert_type", filters.alertType);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as MPSAlertLog[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useMPSAlertStats() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["mps-alert-stats", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;

      const { data, error } = await supabase
        .from("mps_alert_log")
        .select("severity, acknowledged")
        .eq("company_id", currentCompany.id)
        .eq("acknowledged", false);

      if (error) throw error;

      const stats = {
        total: data.length,
        critical: data.filter((a) => a.severity === "critical").length,
        warning: data.filter((a) => a.severity === "warning").length,
        info: data.filter((a) => a.severity === "info").length,
      };

      return stats;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (alertId: string) => {
      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("mps_alert_log")
        .update({
          acknowledged: true,
          acknowledged_by: user?.id,
          acknowledged_at: new Date().toISOString(),
        })
        .eq("id", alertId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mps-alert-logs"] });
      queryClient.invalidateQueries({ queryKey: ["mps-alert-stats"] });
      toast.success("Alert riconosciuto");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useAcknowledgeAllAlerts() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase
        .from("mps_alert_log")
        .update({
          acknowledged: true,
          acknowledged_by: user?.id,
          acknowledged_at: new Date().toISOString(),
        })
        .eq("company_id", currentCompany?.id)
        .eq("acknowledged", false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mps-alert-logs"] });
      queryClient.invalidateQueries({ queryKey: ["mps-alert-stats"] });
      toast.success("Tutti gli alert riconosciuti");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}
