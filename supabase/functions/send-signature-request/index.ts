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

async function sendEmail(to: string, subject: string, html: string, senderEmail: string, senderName: string): Promise<{ success: boolean; id?: string; error?: string }> {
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
  
  // Check for Resend API errors
  if (data.statusCode && data.statusCode >= 400) {
    return { success: false, error: data.message || "Email send failed" };
  }
  
  return { success: true, id: data.id };
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface SignatureRequestPayload {
  signatureId: string;
  signatureToken: string;
  signerName: string;
  signerEmail: string;
  contractNumber: string;
  clientName: string;
  expiresAt: string;
  notes?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: SignatureRequestPayload = await req.json();
    const { signatureId, signatureToken, signerName, signerEmail, contractNumber, clientName, expiresAt, notes } = payload;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get email settings
    const emailSettings = await getEmailSettings(supabase);

    // Build signature link (prefer a configured public URL so links work outside preview environments)
    const { data: publicUrlSetting } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "public_app_url")
      .maybeSingle();

    const configuredBaseUrl = (publicUrlSetting?.value || "").trim().replace(/\/$/, "");
    const originBaseUrl = (req.headers.get("origin") || "").trim().replace(/\/$/, "");
    const baseUrl = configuredBaseUrl || originBaseUrl || "https://crmcnsolution.lovable.app";

    const signatureLink = `${baseUrl}/contratto/firma/${signatureToken}`;
    
    const expirationDate = new Date(expiresAt).toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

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
      <td style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); padding: 32px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 600;">
          📝 Richiesta di Firma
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
          Ti è stato richiesto di firmare digitalmente il seguente contratto:
        </p>
        
        <!-- Contract Details Box -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; border-radius: 8px; margin-bottom: 24px;">
          <tr>
            <td style="padding: 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding: 8px 0;">
                    <span style="color: #6b7280; font-size: 14px;">Contratto:</span>
                    <span style="color: #111827; font-size: 14px; font-weight: 600; float: right; font-family: monospace;">${contractNumber}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; border-top: 1px solid #e5e7eb;">
                    <span style="color: #6b7280; font-size: 14px;">Cliente:</span>
                    <span style="color: #111827; font-size: 14px; font-weight: 600; float: right;">${clientName}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; border-top: 1px solid #e5e7eb;">
                    <span style="color: #6b7280; font-size: 14px;">Scadenza link:</span>
                    <span style="color: #dc2626; font-size: 14px; font-weight: 600; float: right;">${expirationDate}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        
        ${notes ? `
        <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin-bottom: 24px; border-radius: 0 8px 8px 0;">
          <p style="color: #92400e; font-size: 14px; margin: 0;">
            <strong>Nota:</strong> ${notes}
          </p>
        </div>
        ` : ''}
        
        <!-- CTA Button -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 24px;">
          <tr>
            <td style="text-align: center;">
              <a href="${signatureLink}" 
                 style="display: inline-block; background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 16px; font-weight: 600; box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.3);">
                ✍️ Firma il Contratto
              </a>
            </td>
          </tr>
        </table>
        
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0 0 16px 0;">
          Oppure copia e incolla questo link nel tuo browser:
        </p>
        <p style="background-color: #f1f5f9; padding: 12px; border-radius: 6px; word-break: break-all; font-size: 12px; color: #475569; font-family: monospace;">
          ${signatureLink}
        </p>
      </td>
    </tr>
    
    <!-- Footer -->
    <tr>
      <td style="background-color: #f8fafc; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="color: #6b7280; font-size: 12px; margin: 0 0 8px 0;">
          Questa firma elettronica è valida ai sensi del Regolamento eIDAS (UE) n. 910/2014.
        </p>
        <p style="color: #9ca3af; font-size: 11px; margin: 0;">
          Il tuo indirizzo IP e la data/ora della firma verranno registrati per garantire l'integrità legale del documento.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const emailResponse = await sendEmail(
      signerEmail,
      `📝 Richiesta firma contratto ${contractNumber}`,
      emailHtml,
      emailSettings.senderEmail,
      emailSettings.senderName
    );

    if (!emailResponse.success) {
      console.error("Email send failed:", emailResponse.error);
      
      // Log the failure
      await supabase.from("signature_activity_log").insert({
        signature_id: signatureId,
        action: "email_failed",
        metadata: { 
          signer_name: signerName, 
          signer_email: signerEmail, 
          contract_number: contractNumber,
          error: emailResponse.error 
        },
      });

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: emailResponse.error,
          hint: "Verifica che il dominio sia verificato su resend.com/domains o usa un indirizzo email del dominio verificato"
        }), 
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log("Email sent successfully:", emailResponse);

    // Update signature record with email_sent_at
    const { error: updateError } = await supabase
      .from("contract_signatures")
      .update({ email_sent_at: new Date().toISOString() })
      .eq("id", signatureId);

    if (updateError) {
      console.error("Error updating signature record:", updateError);
    }

    // Log the activity
    await supabase.from("signature_activity_log").insert({
      signature_id: signatureId,
      action: "email_sent",
      metadata: { signer_name: signerName, signer_email: signerEmail, contract_number: contractNumber },
    });

    return new Response(JSON.stringify({ success: true, emailId: emailResponse.id }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-signature-request:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
