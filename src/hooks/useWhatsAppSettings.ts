import { useAppSettingsObject } from "./useAppSettings";

export function useWhatsAppSettings() {
  const { settings, isLoading } = useAppSettingsObject();

  const isEnabled = settings.whatsapp_enabled === "true";
  const hasToken = !!settings.whatsapp_token && settings.whatsapp_token.length > 10;
  const hasPhoneId = !!settings.whatsapp_phone_number_id && settings.whatsapp_phone_number_id.length > 5;
  const isConfigured = hasToken && hasPhoneId;

  return {
    isEnabled,
    isConfigured,
    isFullyConfigured: isEnabled && isConfigured,
    isLoading,
    token: settings.whatsapp_token || "",
    phoneNumberId: settings.whatsapp_phone_number_id || "",
  };
}
