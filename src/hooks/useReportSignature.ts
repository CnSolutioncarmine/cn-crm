import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface CreateSignatureParams {
  ticketId: string;
  companyId: string;
  signatureType: "presa_visione" | "approvazione_extra";
  signerName: string;
  signerRole: string;
  signerContact: string;
  otpMethod: "email" | "whatsapp";
  attestationText: string;
  attestationAccepted: boolean;
}

interface SendOTPParams {
  reportSignatureId: string;
  signerName: string;
  signerEmail?: string;
  signerPhone?: string;
  ticketNumber: string;
  signatureType: "presa_visione" | "approvazione_extra";
  method: "email" | "whatsapp";
}

interface VerifyOTPParams {
  reportSignatureId: string;
  otpCode: string;
}

export function useReportSignature() {
  const [otpExpiresAt, setOtpExpiresAt] = useState<Date | null>(null);
  const [signatureId, setSignatureId] = useState<string | null>(null);

  const createSignature = useMutation({
    mutationFn: async (params: CreateSignatureParams) => {
      const { data, error } = await supabase
        .from("ticket_report_signatures" as any)
        .insert({
          ticket_id: params.ticketId,
          company_id: params.companyId,
          signature_type: params.signatureType,
          signer_name: params.signerName,
          signer_role: params.signerRole,
          signer_contact: params.signerContact,
          otp_method: params.otpMethod,
          attestation_text: params.attestationText,
          attestation_accepted: params.attestationAccepted,
          status: "pending",
        } as any)
        .select("id")
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data: any) => {
      setSignatureId(data.id);
    },
    onError: (error: any) => {
      console.error("Error creating signature:", error);
      toast.error("Errore nella creazione della firma");
    },
  });

  const sendOTP = useMutation({
    mutationFn: async (params: SendOTPParams) => {
      const { data, error } = await supabase.functions.invoke("send-report-otp", {
        body: params,
      });

      if (error) {
        const ctx = (error as any)?.context as Response | undefined;
        if (ctx) {
          try {
            const body = await ctx.clone().json();
            if (body?.error) throw new Error(body.error);
          } catch { /* ignore */ }
        }
        throw error;
      }

      if (!data?.success && data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      if (data.expiresAt) setOtpExpiresAt(new Date(data.expiresAt));
      const msg = data.isReuse ? "Stesso codice OTP reinviato" : "Codice OTP inviato";
      toast.success(msg);
    },
    onError: (error: any) => {
      toast.error(error.message || "Errore invio OTP");
    },
  });

  const verifyOTP = useMutation({
    mutationFn: async (params: VerifyOTPParams) => {
      const { data, error } = await supabase.functions.invoke("verify-report-otp", {
        body: {
          ...params,
          userAgent: navigator.userAgent,
        },
      });

      if (error) {
        const ctx = (error as any)?.context as Response | undefined;
        if (ctx) {
          try {
            const body = await ctx.clone().json();
            throw new Error(body?.error || error.message);
          } catch { /* ignore */ }
        }
        throw new Error((error as any)?.message || "Errore verifica OTP");
      }

      if (!data?.valid) throw new Error(data?.error || "Codice OTP non valido");
      return data;
    },
    onError: (error: any) => {
      toast.error(error.message || "Codice OTP non valido", { duration: 5000 });
    },
  });

  const updateSignature = useMutation({
    mutationFn: async (params: { id: string; updates: Record<string, any> }) => {
      const { error } = await supabase
        .from("ticket_report_signatures" as any)
        .update(params.updates as any)
        .eq("id", params.id);
      if (error) throw error;
    },
  });

  return {
    signatureId,
    setSignatureId,
    otpExpiresAt,
    createSignature,
    sendOTP,
    verifyOTP,
    updateSignature,
    clearOTPExpiration: () => setOtpExpiresAt(null),
  };
}

// SHA-256 hash helper for document integrity
export async function computeSHA256(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Helper to detect if ticket has extras
export function hasExtras(
  ticket: { billable?: boolean; contract_id?: string | null; call_fee?: number; travel_cost?: number; total_cost?: number },
  materials: Array<{ is_extra?: boolean }> = []
): boolean {
  // Materials flagged as extra
  if (materials.some((m) => m.is_extra)) return true;
  // Call fee
  if ((ticket.call_fee || 0) > 0) return true;
  // Travel cost
  if ((ticket.travel_cost || 0) > 0) return true;
  // Billable without contract
  if (ticket.billable && !ticket.contract_id) return true;
  // Total cost without contract
  if ((ticket.total_cost || 0) > 0 && !ticket.contract_id) return true;
  return false;
}
