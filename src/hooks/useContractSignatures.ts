import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { addDays, format } from "date-fns";
import { generateSignedContractPdf, fileToBase64, calculateSHA256, SignedContractData } from "@/lib/signedContractPdfGenerator";

export interface ContractSignature {
  id: string;
  contract_id: string;
  company_id: string | null;
  signer_name: string;
  signer_email: string;
  signer_phone: string | null;
  signer_role: string;
  signature_data: string | null;
  signed_at: string | null;
  ip_address: string | null;
  user_agent: string | null;
  status: "pending" | "signed" | "rejected" | "expired";
  token: string;
  token_expires_at: string;
  notes: string | null;
  otp_method: string | null;
  created_at: string;
  document_hash?: string;
  identity_document_url?: string;
  signed_contract_url?: string;
}

function generateToken(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 64; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function useContractSignatures(contractId: string | null) {
  return useQuery({
    queryKey: ["contract-signatures", contractId],
    queryFn: async () => {
      if (!contractId) return [];
      
      const { data, error } = await supabase
        .from("contract_signatures")
        .select("*")
        .eq("contract_id", contractId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as ContractSignature[];
    },
    enabled: !!contractId,
  });
}

export function useSignatureByToken(token: string | null) {
  return useQuery({
    queryKey: ["contract-signature-token", token],
    queryFn: async () => {
      if (!token) return null;
      
      const { data, error } = await supabase
        .from("contract_signatures")
        .select(`
          *,
          contracts:contract_id (
            id,
            contract_number,
            contract_type,
            monthly_fee,
            start_date,
            end_date,
            duration_months,
            fee_billing_frequency,
            copies_billing_frequency_mono,
            copies_billing_frequency_color,
            included_copies_bw,
            included_copies_color,
            extra_copy_cost_bw,
            extra_copy_cost_color,
            company_id,
            clients:client_id (
              id,
              company_name,
              legal_address,
              installation_address,
              vat_number,
              fiscal_code
            ),
            machines:machine_id (
              id,
              brand,
              model,
              serial_number,
              machine_type
            ),
            companies:company_id (
              id,
              name,
              logo_url,
              address,
              email,
              phone
            )
          )
        `)
        .eq("token", token)
        .eq("status", "pending")
        .gt("token_expires_at", new Date().toISOString())
        .single();

      if (error) {
        if (error.code === "PGRST116") return null;
        throw error;
      }
      return data;
    },
    enabled: !!token,
  });
}

// Hook to get signed contract data (for thank you page)
export function useSignedContractByToken(token: string | null) {
  return useQuery({
    queryKey: ["signed-contract-token", token],
    queryFn: async () => {
      if (!token) return null;
      
      const { data, error } = await supabase
        .from("contract_signatures")
        .select(`
          *,
          contracts:contract_id (
            id,
            contract_number,
            contract_type,
            monthly_fee,
            start_date,
            end_date,
            duration_months,
            fee_billing_frequency,
            copies_billing_frequency_mono,
            copies_billing_frequency_color,
            included_copies_bw,
            included_copies_color,
            extra_copy_cost_bw,
            extra_copy_cost_color,
            company_id,
            clients:client_id (
              id,
              company_name,
              legal_address,
              installation_address,
              vat_number,
              fiscal_code
            ),
            machines:machine_id (
              id,
              brand,
              model,
              serial_number,
              machine_type
            ),
            companies:company_id (
              id,
              name,
              logo_url,
              address,
              email,
              phone
            )
          )
        `)
        .eq("token", token)
        .eq("status", "signed")
        .single();

      if (error) {
        if (error.code === "PGRST116") return null;
        throw error;
      }
      return data;
    },
    enabled: !!token,
  });
}

export function useCreateSignatureRequest() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      contractId,
      signerName,
      signerEmail,
      signerPhone,
      signerRole = "cliente",
      expiresInDays = 7,
      notes,
      sendEmail = true,
      contractNumber,
      clientName,
      otpMethod = "email",
    }: {
      contractId: string;
      signerName: string;
      signerEmail: string;
      signerPhone?: string;
      signerRole?: string;
      expiresInDays?: number;
      notes?: string;
      sendEmail?: boolean;
      contractNumber?: string;
      clientName?: string;
      otpMethod?: "email" | "whatsapp";
    }) => {
      const token = generateToken();
      const tokenExpiresAt = addDays(new Date(), expiresInDays).toISOString();

      const { data, error } = await supabase
        .from("contract_signatures")
        .insert({
          contract_id: contractId,
          company_id: currentCompany?.id,
          signer_name: signerName,
          signer_email: signerEmail,
          signer_phone: signerPhone || null,
          signer_role: signerRole,
          token,
          token_expires_at: tokenExpiresAt,
          notes,
          status: "pending",
          otp_method: otpMethod,
        })
        .select()
        .single();

      if (error) throw error;

      // Log the activity
      await supabase.from("signature_activity_log").insert({
        signature_id: data.id,
        action: "request_created",
        metadata: { signer_name: signerName, signer_email: signerEmail, otp_method: otpMethod },
      });

      // Update contract signature_status
      await supabase
        .from("contracts")
        .update({ signature_status: "pending", signature_required: true })
        .eq("id", contractId);

      // Send email notification if requested
      if (sendEmail && data) {
        try {
          await supabase.functions.invoke("send-signature-request", {
            body: {
              signatureId: data.id,
              signatureToken: token,
              signerName,
              signerEmail,
              contractNumber: contractNumber || "N/A",
              clientName: clientName || "N/A",
              expiresAt: tokenExpiresAt,
              notes,
            },
          });
        } catch (emailError) {
          console.error("Failed to send signature email:", emailError);
          // Don't throw - signature was created successfully
        }
      }

      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["contract-signatures", variables.contractId] });
      queryClient.invalidateQueries({ queryKey: ["contract", variables.contractId] });
      toast.success(variables.sendEmail 
        ? "Richiesta di firma inviata con email di notifica" 
        : "Richiesta di firma creata (senza email)"
      );
    },
    onError: () => {
      toast.error("Errore nell'invio della richiesta");
    },
  });
}

interface SignContractParams {
  signatureId: string;
  signatureData: string;
  contractId: string;
  signatureMethod?: "graphic" | "otp" | "otp_email" | "otp_whatsapp";
  consentText?: string;
  eidasClauseText?: string;
  identityDocument?: File;
  contractData?: {
    contract_number: string;
    contract_type: string;
    monthly_fee?: number;
    duration_months?: number;
    start_date?: string;
    end_date?: string;
    client?: {
      company_name: string;
      legal_address?: string;
      vat_number?: string;
      fiscal_code?: string;
    };
    machine?: {
      brand?: string;
      model?: string;
      serial_number?: string;
    };
  };
  signerName?: string;
  signerEmail?: string;
  signerPhone?: string | null;
}

export function useSignContract() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      signatureId,
      signatureData,
      contractId,
      signatureMethod = "otp_email",
      consentText,
      eidasClauseText,
      identityDocument,
      contractData,
      signerName,
      signerEmail,
      signerPhone,
    }: SignContractParams) => {
      // Validate identity document is present
      if (!identityDocument) {
        throw new Error("Identity document is required");
      }

      // Generate a simple device fingerprint for audit trail
      const deviceFingerprint = btoa(`${navigator.userAgent}|${screen.width}x${screen.height}|${navigator.language}|${Intl.DateTimeFormat().resolvedOptions().timeZone}`);

      // Convert identity document to base64
      const identityDocBase64 = await fileToBase64(identityDocument);

      // Call the edge function that handles everything with service role
      const { data, error } = await supabase.functions.invoke("complete-signature", {
        body: {
          signatureId,
          identityDocumentBase64: identityDocBase64,
          identityDocumentFilename: identityDocument.name,
          identityDocumentType: identityDocument.type,
          identityDocumentSize: identityDocument.size,
          consentText: consentText || "",
          eidasClauseText: eidasClauseText || "",
          signatureMethod,
          deviceFingerprint,
        },
      });

      if (error) {
        console.error("complete-signature error:", error);
        throw new Error(error.message || "Failed to complete signature");
      }

      if (!data?.success) {
        console.error("complete-signature failed:", data);
        throw new Error(data?.error || "Failed to complete signature");
      }

      return {
        signed_contract_url: data.signed_contract_url,
        document_hash: data.document_hash,
        signed_at: data.signed_at,
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-signatures"] });
      queryClient.invalidateQueries({ queryKey: ["contract"] });
      queryClient.invalidateQueries({ queryKey: ["contract-signature-token"] });
      toast.success("Contratto firmato con successo!");
    },
    onError: (error: Error) => {
      console.error("Sign contract error:", error);
      toast.error(error.message || "Errore durante la firma");
    },
  });
}

export function useResendSignatureEmail() {
  return useMutation({
    mutationFn: async ({
      signatureId,
      signatureToken,
      signerName,
      signerEmail,
      contractNumber,
      clientName,
      expiresAt,
      notes,
    }: {
      signatureId: string;
      signatureToken: string;
      signerName: string;
      signerEmail: string;
      contractNumber: string;
      clientName: string;
      expiresAt: string;
      notes?: string;
    }) => {
      const { data, error } = await supabase.functions.invoke("send-signature-request", {
        body: {
          signatureId,
          signatureToken,
          signerName,
          signerEmail,
          contractNumber,
          clientName,
          expiresAt,
          notes,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Email di richiesta firma reinviata");
    },
    onError: () => {
      toast.error("Errore nell'invio dell'email");
    },
  });
}

export function useCancelSignatureRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, contractId }: { id: string; contractId: string }) => {
      // Log the cancellation first
      await supabase.from("signature_activity_log").insert({
        signature_id: id,
        action: "cancelled",
      });

      const { error } = await supabase
        .from("contract_signatures")
        .delete()
        .eq("id", id);

      if (error) throw error;

      // Check if there are other pending signatures
      const { data: remaining } = await supabase
        .from("contract_signatures")
        .select("id")
        .eq("contract_id", contractId)
        .eq("status", "pending");

      if (!remaining || remaining.length === 0) {
        await supabase
          .from("contracts")
          .update({ signature_status: "none" })
          .eq("id", contractId);
      }

      return { contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["contract-signatures", data.contractId] });
      queryClient.invalidateQueries({ queryKey: ["contract", data.contractId] });
      toast.success("Richiesta di firma annullata");
    },
    onError: () => {
      toast.error("Errore nell'annullamento");
    },
  });
}
