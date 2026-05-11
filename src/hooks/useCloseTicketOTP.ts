import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SendOTPParams {
  ticketId: string;
  adminEmail?: string;
  adminName?: string;
}

interface VerifyOTPParams {
  ticketId: string;
  otpCode: string;
}

export function useCloseTicketOTP() {
  const [otpExpiresAt, setOtpExpiresAt] = useState<Date | null>(null);
  const [otpVerified, setOtpVerified] = useState(false);
  const [recipientInfo, setRecipientInfo] = useState<{ email: string; name: string } | null>(null);

  const sendOTP = useMutation({
    mutationFn: async (params: SendOTPParams) => {
      const { data, error } = await supabase.functions.invoke("send-close-ticket-otp", {
        body: params,
      });

      if (error) {
        const ctx = (error as any)?.context as Response | undefined;
        if (ctx) {
          try {
            const body = await ctx.clone().json();
            if (body?.error) throw new Error(body.error);
          } catch (e) {
            if (e instanceof Error && e.message !== error.message) throw e;
          }
        }
        throw error;
      }

      if (!data?.success && data?.error) {
        throw new Error(data.error);
      }

      return data;
    },
    onSuccess: (data) => {
      if (data.expiresAt) {
        setOtpExpiresAt(new Date(data.expiresAt));
      }
      if (data.recipientEmail || data.recipientName) {
        setRecipientInfo({ email: data.recipientEmail, name: data.recipientName });
      }
      const message = data.isReuse
        ? "Stesso codice OTP reinviato all'amministratore"
        : "Codice OTP inviato all'amministratore del cliente";
      toast.success(message);
    },
    onError: (error: any) => {
      console.error("Error sending close ticket OTP:", error);
      toast.error(error.message || "Errore nell'invio del codice OTP");
    },
  });

  const verifyOTP = useMutation({
    mutationFn: async (params: VerifyOTPParams) => {
      const { data, error } = await supabase.functions.invoke("verify-close-ticket-otp", {
        body: params,
      });

      if (error) {
        const ctx = (error as any)?.context as Response | undefined;
        if (ctx) {
          try {
            const body = await ctx.clone().json();
            throw new Error(body?.error || body?.message || error.message);
          } catch (e) {
            if (e instanceof Error && e.message !== error.message) throw e;
          }
        }
        throw new Error((error as any)?.message || "Errore nella verifica OTP");
      }

      if (!data?.valid) {
        throw new Error(data?.error || "Codice OTP non valido");
      }

      return data;
    },
    onSuccess: () => {
      setOtpVerified(true);
      toast.success("OTP verificato! Ora puoi chiudere il ticket.");
    },
    onError: (error: any) => {
      console.error("Error verifying close ticket OTP:", error);
      toast.error(error.message || "Codice OTP non valido");
    },
  });

  const reset = () => {
    setOtpExpiresAt(null);
    setOtpVerified(false);
    setRecipientInfo(null);
  };

  return {
    sendOTP,
    verifyOTP,
    otpExpiresAt,
    otpVerified,
    recipientInfo,
    reset,
  };
}
