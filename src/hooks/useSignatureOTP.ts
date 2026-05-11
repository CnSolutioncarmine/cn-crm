import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface RequestOTPParams {
  signatureId: string;
  signerName: string;
  signerEmail: string;
  contractNumber: string;
}

interface RequestWhatsAppOTPParams {
  signatureId: string;
  signerName: string;
  signerPhone: string;
  contractNumber: string;
}

interface VerifyOTPParams {
  signatureId: string;
  otpCode: string;
}

export function useSignatureOTP() {
  const [otpExpiresAt, setOtpExpiresAt] = useState<Date | null>(null);
  const [otpMethod, setOtpMethod] = useState<"email" | "whatsapp">("email");

  const requestOTP = useMutation({
    mutationFn: async (params: RequestOTPParams) => {
      const { data, error } = await supabase.functions.invoke("send-signature-otp", {
        body: params,
      });

      if (error) {
        // Try to extract error from response context
        const ctx = (error as any)?.context as Response | undefined;
        if (ctx) {
          try {
            const body = await ctx.clone().json();
            if (body?.error) throw new Error(body.error);
          } catch { /* ignore parse errors */ }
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
      setOtpMethod("email");
      const message = data.isReuse 
        ? "Stesso codice OTP reinviato alla tua email" 
        : "Codice OTP inviato alla tua email";
      toast.success(message);
    },
    onError: (error: any) => {
      console.error("Error requesting OTP:", error);
      toast.error(error.message || "Errore nell'invio del codice OTP");
    },
  });

  const requestWhatsAppOTP = useMutation({
    mutationFn: async (params: RequestWhatsAppOTPParams) => {
      const { data, error } = await supabase.functions.invoke("send-signature-otp-whatsapp", {
        body: params,
      });

      if (error) throw error;
      
      if (data.error) {
        throw new Error(data.error);
      }
      
      return data;
    },
    onSuccess: (data) => {
      if (data.expiresAt) {
        setOtpExpiresAt(new Date(data.expiresAt));
      }
      setOtpMethod("whatsapp");
      toast.success("Codice OTP inviato via WhatsApp");
    },
    onError: (error: any) => {
      console.error("Error requesting WhatsApp OTP:", error);
      toast.error(error.message || "Errore nell'invio del codice OTP via WhatsApp");
    },
  });

  const verifyOTP = useMutation({
    mutationFn: async (params: VerifyOTPParams) => {
      const { data, error } = await supabase.functions.invoke("verify-signature-otp", {
        body: params,
      });

      if (error) {
        // Supabase returns a generic message for non-2xx; try to extract JSON body from the Response.
        const ctx = (error as any)?.context as Response | undefined;
        if (ctx) {
          try {
            const body = await ctx.clone().json();
            throw new Error(body?.error || body?.message || error.message);
          } catch {
            // ignore JSON parse errors
          }
        }
        throw new Error((error as any)?.message || "Errore nella verifica OTP");
      }

      if (!data?.valid) {
        throw new Error(data?.error || "Codice OTP non valido");
      }

      return data;
    },
    onError: (error: any) => {
      console.error("Error verifying OTP:", error);
      // Show specific error message with hint if available
      const errorMsg = error.message || "Codice OTP non valido";
      toast.error(errorMsg, {
        duration: 5000,
        description: error.hint || undefined,
      });
    },
  });

  const clearOTPExpiration = () => {
    setOtpExpiresAt(null);
  };

  return {
    requestOTP,
    requestWhatsAppOTP,
    verifyOTP,
    otpExpiresAt,
    otpMethod,
    clearOTPExpiration,
  };
}
