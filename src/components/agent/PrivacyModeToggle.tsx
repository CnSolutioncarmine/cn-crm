import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { logDeviceAction } from "@/lib/deviceAudit";

interface Props {
  mpsDeviceId: string;
  companyId?: string | null;
}

export interface PrivacySettings {
  privacy_mode_enabled: boolean;
  mask_user_names: boolean;
  mask_job_names: boolean;
  mask_ip_addresses: boolean;
}

export function usePrivacySettings(mpsDeviceId: string) {
  return useQuery<PrivacySettings | null>({
    queryKey: ["device-privacy-settings", mpsDeviceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("device_privacy_settings")
        .select("privacy_mode_enabled, mask_user_names, mask_job_names, mask_ip_addresses")
        .eq("mps_device_id", mpsDeviceId)
        .maybeSingle();
      return (data as PrivacySettings) ?? null;
    },
  });
}

export function maskValue(value: string | null | undefined, enabled: boolean, keep = 2): string {
  if (!enabled || !value) return value ?? "";
  if (value.length <= keep) return "•".repeat(value.length);
  return value.slice(0, keep) + "•".repeat(Math.max(3, value.length - keep));
}

export function PrivacyModeToggle({ mpsDeviceId, companyId }: Props) {
  const queryClient = useQueryClient();
  const { data: settings } = usePrivacySettings(mpsDeviceId);

  const updateMutation = useMutation({
    mutationFn: async (patch: Partial<PrivacySettings>) => {
      const next: PrivacySettings = {
        privacy_mode_enabled: settings?.privacy_mode_enabled ?? false,
        mask_user_names: settings?.mask_user_names ?? true,
        mask_job_names: settings?.mask_job_names ?? true,
        mask_ip_addresses: settings?.mask_ip_addresses ?? false,
        ...patch,
      };

      const { data: userRes } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("device_privacy_settings")
        .upsert(
          {
            mps_device_id: mpsDeviceId,
            company_id: companyId ?? null,
            ...next,
            updated_by: userRes?.user?.id ?? null,
          },
          { onConflict: "mps_device_id" },
        );
      if (error) throw error;
      await logDeviceAction({
        mpsDeviceId,
        companyId,
        action: "privacy_toggle",
        details: patch as Record<string, unknown>,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["device-privacy-settings", mpsDeviceId] });
      toast.success("Impostazioni privacy aggiornate");
    },
    onError: (e: any) => toast.error("Errore: " + (e?.message || "unknown")),
  });

  const enabled = settings?.privacy_mode_enabled ?? false;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          {enabled ? <EyeOff className="h-4 w-4 text-primary" /> : <Eye className="h-4 w-4" />}
          Privacy Mode
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Maschera dati sensibili (job log, utenti, IP) nelle viste di questo dispositivo. Utile per demo e screenshot.
        </p>

        <div className="flex items-center justify-between">
          <Label htmlFor={`privacy-${mpsDeviceId}`} className="text-sm">
            Attiva mascheramento
          </Label>
          <Switch
            id={`privacy-${mpsDeviceId}`}
            checked={enabled}
            onCheckedChange={(v) => updateMutation.mutate({ privacy_mode_enabled: v })}
          />
        </div>

        {enabled && (
          <div className="space-y-2 pl-2 border-l-2 border-primary/40">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Maschera nomi utenti</Label>
              <Switch
                checked={settings?.mask_user_names ?? true}
                onCheckedChange={(v) => updateMutation.mutate({ mask_user_names: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Maschera nomi job</Label>
              <Switch
                checked={settings?.mask_job_names ?? true}
                onCheckedChange={(v) => updateMutation.mutate({ mask_job_names: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Maschera indirizzi IP</Label>
              <Switch
                checked={settings?.mask_ip_addresses ?? false}
                onCheckedChange={(v) => updateMutation.mutate({ mask_ip_addresses: v })}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
