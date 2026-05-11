import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface AppSetting {
  id: string;
  key: string;
  value: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export function useAppSettings() {
  return useQuery({
    queryKey: ["app-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_settings")
        .select("*")
        .order("key");

      if (error) throw error;
      return data as AppSetting[];
    },
  });
}

export function useAppSetting(key: string) {
  const { data: settings } = useAppSettings();
  return settings?.find(s => s.key === key)?.value || "";
}

export function useUpdateAppSetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) => {
      const { data, error } = await supabase
        .from("app_settings")
        .update({ value })
        .eq("key", key)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["app-settings"] });
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useBulkUpdateAppSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: { key: string; value: string }[]) => {
      const promises = settings.map(({ key, value }) =>
        supabase
          .from("app_settings")
          .update({ value })
          .eq("key", key)
      );

      const results = await Promise.all(promises);
      const errors = results.filter(r => r.error);
      
      if (errors.length > 0) {
        throw new Error(errors[0].error?.message);
      }

      return results;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["app-settings"] });
      toast.success("Impostazioni salvate con successo");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Helper hook per ottenere tutte le impostazioni come oggetto
export function useAppSettingsObject() {
  const { data: settings, isLoading } = useAppSettings();
  
  const settingsObject = settings?.reduce((acc, setting) => {
    acc[setting.key] = setting.value || "";
    return acc;
  }, {} as Record<string, string>) || {};

  return { settings: settingsObject, isLoading };
}
