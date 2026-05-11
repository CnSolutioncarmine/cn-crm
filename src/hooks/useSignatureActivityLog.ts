import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface SignatureActivityLog {
  id: string;
  signature_id: string;
  action: string;
  method: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, any> | null;
  created_at: string;
}

export type SignatureAction = 
  | "request_created"
  | "email_sent"
  | "link_opened"
  | "otp_email_requested"
  | "otp_whatsapp_requested"
  | "otp_verified"
  | "signed_graphic"
  | "signed_otp_email"
  | "signed_otp_whatsapp"
  | "signature_offline_collected"
  | "signature_offline_synced"
  | "cancelled";

export function useSignatureActivityLog(signatureId: string | null) {
  return useQuery({
    queryKey: ["signature-activity-log", signatureId],
    queryFn: async () => {
      if (!signatureId) return [];

      const { data, error } = await supabase
        .from("signature_activity_log")
        .select("*")
        .eq("signature_id", signatureId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as SignatureActivityLog[];
    },
    enabled: !!signatureId,
  });
}

export function useLogSignatureActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      signatureId,
      action,
      method,
      metadata,
    }: {
      signatureId: string;
      action: SignatureAction;
      method?: string;
      metadata?: Record<string, any>;
    }) => {
      // Get IP and user agent
      let ipAddress = "";
      try {
        const res = await fetch("https://api.ipify.org?format=json");
        const data = await res.json();
        ipAddress = data.ip;
      } catch (e) {
        console.warn("Could not get IP address");
      }

      const { data, error } = await supabase
        .from("signature_activity_log")
        .insert({
          signature_id: signatureId,
          action,
          method,
          ip_address: ipAddress,
          user_agent: navigator.userAgent,
          metadata,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["signature-activity-log", variables.signatureId] });
    },
  });
}

// Action labels for display
export const actionLabels: Record<SignatureAction, string> = {
  request_created: "Richiesta firma creata",
  email_sent: "Email richiesta firma inviata",
  link_opened: "Link di firma aperto",
  otp_email_requested: "Codice OTP richiesto via email",
  otp_whatsapp_requested: "Codice OTP richiesto via WhatsApp",
  otp_verified: "Codice OTP verificato",
  signed_graphic: "Firmato con firma grafica",
  signed_otp_email: "Firmato con OTP via email",
  signed_otp_whatsapp: "Firmato con OTP via WhatsApp",
  signature_offline_collected: "Firma raccolta offline",
  signature_offline_synced: "Firma offline sincronizzata",
  cancelled: "Richiesta annullata",
};
