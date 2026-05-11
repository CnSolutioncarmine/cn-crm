import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

interface EmailSettings {
  senderEmail: string;
  senderName: string;
}

async function getEmailSettings(supabase: any): Promise<EmailSettings> {
  const { data: settings } = await supabase
    .from("app_settings")
    .select("key, value")
    .in("key", ["signature_sender_email", "signature_sender_name"]);
  
  const settingsMap = (settings || []).reduce((acc: any, s: any) => {
    acc[s.key] = s.value;
    return acc;
  }, {});
  
  return {
    senderEmail: settingsMap["signature_sender_email"] || "no-reply@cnsolution.it",
    senderName: settingsMap["signature_sender_name"] || "CN Solution - Firma Contratti",
  };
}

interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

async function sendEmail(to: string, subject: string, html: string, senderEmail: string, senderName: string): Promise<EmailResult> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: `${senderName} <${senderEmail}>`,
      to: [to],
      subject,
      html,
    }),
  });
  
  const data = await res.json();
  
  if (!res.ok) {
    console.error("Resend API error:", { status: res.status, data });
    return { success: false, error: data?.message || data?.error || `HTTP ${res.status}` };
  }
  
  return { success: true, messageId: data?.id };
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface OTPPayload {
  signatureId: string;
  signerName: string;
  signerEmail: string;
  contractNumber: string;
}

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: OTPPayload = await req.json();
    const { signatureId, signerName, signerEmail, contractNumber } = payload;

    console.log("send-signature-otp: Request received", { signatureId, signerEmail });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get email settings
    const emailSettings = await getEmailSettings(supabase);

    // Check for existing valid OTP
    const { data: existingSignature, error: fetchError } = await supabase
      .from("contract_signatures")
      .select("otp_code, otp_expires_at")
      .eq("id", signatureId)
      .single();

    if (fetchError) {
      console.error("send-signature-otp: Error fetching signature", fetchError);
      throw fetchError;
    }

    let otpCode: string;
    let otpExpiresAt: Date;
    let isReuse = false;

    // Reuse existing OTP if still valid (not expired)
    if (existingSignature?.otp_code && existingSignature?.otp_expires_at) {
      const expiryTime = new Date(existingSignature.otp_expires_at);
      if (expiryTime > new Date()) {
        // OTP is still valid, reuse it
        otpCode = existingSignature.otp_code;
        otpExpiresAt = expiryTime;
        isReuse = true;
        console.log("send-signature-otp: Reusing existing valid OTP", { 
          expiresAt: otpExpiresAt.toISOString(),
          remainingSeconds: Math.floor((otpExpiresAt.getTime() - Date.now()) / 1000)
        });
      } else {
        // OTP expired, generate new one
        otpCode = generateOTP();
        otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
        console.log("send-signature-otp: Previous OTP expired, generating new one");
      }
    } else {
      // No existing OTP, generate new one
      otpCode = generateOTP();
      otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
      console.log("send-signature-otp: No existing OTP, generating new one");
    }

    // Build email HTML
    const emailHtml = `
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <!-- Header -->
    <tr>
      <td style="background: linear-gradient(135deg, #059669 0%, #047857 100%); padding: 32px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 600;">
          🔐 Codice di Verifica
        </h1>
      </td>
    </tr>
    
    <!-- Content -->
    <tr>
      <td style="padding: 32px;">
        <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0;">
          Gentile <strong>${signerName}</strong>,
        </p>
        
        <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0;">
          Ecco il tuo codice di verifica per firmare il contratto <strong>${contractNumber}</strong>:
        </p>
        
        <!-- OTP Code Box -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 24px;">
          <tr>
            <td style="text-align: center;">
              <div style="display: inline-block; background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border: 3px solid #059669; border-radius: 12px; padding: 24px 48px;">
                <span style="font-family: 'Courier New', monospace; font-size: 36px; font-weight: 700; color: #059669; letter-spacing: 8px;">
                  ${otpCode}
                </span>
              </div>
            </td>
          </tr>
        </table>
        
        <!-- Warning -->
        <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin-bottom: 24px; border-radius: 0 8px 8px 0;">
          <p style="color: #92400e; font-size: 14px; margin: 0;">
            <strong>⏱️ Attenzione:</strong> Questo codice è valido per <strong>5 minuti</strong>. Non condividere questo codice con nessuno.
          </p>
        </div>
        
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0;">
          Se non hai richiesto questo codice, puoi ignorare questa email.
        </p>
      </td>
    </tr>
    
    <!-- Footer -->
    <tr>
      <td style="background-color: #f8fafc; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="color: #9ca3af; font-size: 11px; margin: 0;">
          Questo codice è stato generato automaticamente per la verifica della firma del contratto.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    // Send email first
    const emailResult = await sendEmail(
      signerEmail,
      `🔐 Codice di verifica: ${otpCode} - Contratto ${contractNumber}`,
      emailHtml,
      emailSettings.senderEmail,
      emailSettings.senderName
    );

    if (!emailResult.success) {
      console.error("send-signature-otp: Email send failed", emailResult.error);
      
      // Log failed attempt
      await supabase.from("signature_activity_log").insert({
        signature_id: signatureId,
        action: "otp_email_failed",
        metadata: { 
          error: emailResult.error,
          signer_email: signerEmail,
          contract_number: contractNumber
        },
      });

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Errore nell'invio email: ${emailResult.error}` 
        }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Email sent successfully, now update DB (only if new OTP)
    if (!isReuse) {
      const { error: updateError } = await supabase
        .from("contract_signatures")
        .update({
          otp_code: otpCode,
          otp_expires_at: otpExpiresAt.toISOString(),
        })
        .eq("id", signatureId);

      if (updateError) {
        console.error("send-signature-otp: DB update failed", updateError);
        throw updateError;
      }
    }

    // Log successful send
    await supabase.from("signature_activity_log").insert({
      signature_id: signatureId,
      action: isReuse ? "otp_email_resent" : "otp_email_sent",
      metadata: { 
        signer_email: signerEmail,
        contract_number: contractNumber,
        message_id: emailResult.messageId,
        is_reuse: isReuse
      },
    });

    console.log("send-signature-otp: Success", { 
      messageId: emailResult.messageId, 
      isReuse,
      expiresAt: otpExpiresAt.toISOString() 
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        expiresAt: otpExpiresAt.toISOString(),
        isReuse
      }), 
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("send-signature-otp: Unhandled error", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
