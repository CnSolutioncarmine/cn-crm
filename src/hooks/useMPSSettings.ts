import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface MPSSettings {
  mps_sync_interval_minutes: string;
  mps_client_id: string;
  mps_client_secret: string;
  mps_username: string;
  mps_password: string;
  mps_dealer_id: string;
  mps_dealer_code: string;
  mps_enabled: string;
}

export function useMPSSettings() {
  return useQuery({
    queryKey: ["mps-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_settings")
        .select("key, value")
        .in("key", [
          "mps_sync_interval_minutes",
          "mps_client_id",
          "mps_client_secret",
          "mps_username",
          "mps_password",
          "mps_dealer_id",
          "mps_dealer_code",
          "mps_enabled",
        ]);

      if (error) throw error;

      const settings: MPSSettings = {
        mps_sync_interval_minutes: "30",
        mps_client_id: "",
        mps_client_secret: "",
        mps_username: "",
        mps_password: "",
        mps_dealer_id: "",
        mps_dealer_code: "",
        mps_enabled: "true",
      };

      data?.forEach((item) => {
        if (item.key in settings) {
          settings[item.key as keyof MPSSettings] = item.value || "";
        }
      });

      return settings;
    },
  });
}

export function useUpdateMPSSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: Partial<MPSSettings>) => {
      const updates = Object.entries(settings).map(([key, value]) => ({
        key,
        value: value || "",
      }));

      for (const update of updates) {
        const { error } = await supabase
          .from("app_settings")
          .update({ value: update.value })
          .eq("key", update.key);

        if (error) throw error;
      }

      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mps-settings"] });
      toast.success("Impostazioni MPS salvate");
    },
    onError: (error) => {
      toast.error("Errore nel salvare le impostazioni: " + error.message);
    },
  });
}

export function useTestMPSConnection() {
  return useMutation({
    mutationFn: async (credentials: {
      client_id: string;
      client_secret: string;
      username: string;
      password: string;
      dealer_id: string;
      dealer_code: string;
    }) => {
      const { data, error } = await supabase.functions.invoke("mps-sync-cache", {
        body: { 
          action: "test-connection",
          credentials 
        },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Connessione fallita");

      return data;
    },
  });
}

export function useMPSSyncSchedule() {
  return useQuery({
    queryKey: ["mps-sync-schedule"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mps_sync_schedule")
        .select("*")
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });
}
