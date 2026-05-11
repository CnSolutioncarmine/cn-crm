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

async function sendEmail(to: string, subject: string, html: string, senderEmail: string, senderName: string) {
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
  return res.json();
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ReminderPayload {
  signerName: string;
  signerEmail: string;
  signatureToken: string;
  contractNumber: string;
  clientName: string;
  expiresAt: string;
  daysRemaining: number;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: ReminderPayload = await req.json();
    const { signerName, signerEmail, signatureToken, contractNumber, clientName, expiresAt, daysRemaining } = payload;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get email settings
    const emailSettings = await getEmailSettings(supabase);

    const baseUrl = req.headers.get("origin") || "https://crmcnsolution.lovable.app";
    const signatureLink = `${baseUrl}/contratto/firma/${signatureToken}`;
    
    const expirationDate = new Date(expiresAt).toLocaleDateString("it-IT", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const isUrgent = daysRemaining <= 1;
    const headerColor = isUrgent ? "#dc2626" : "#f59e0b";
    const headerEmoji = isUrgent ? "⚠️" : "⏰";
    const headerText = isUrgent ? "URGENTE: Firma in scadenza!" : "Promemoria: Firma richiesta";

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
      <td style="background: ${headerColor}; padding: 32px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 600;">
          ${headerEmoji} ${headerText}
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
          ${isUrgent 
            ? `<strong style="color: #dc2626;">Il link per firmare il contratto scade domani!</strong> Ti preghiamo di completare la firma il prima possibile.`
            : `Ti ricordiamo che hai ancora <strong>${daysRemaining} giorni</strong> per firmare il contratto indicato di seguito.`
          }
        </p>
        
        <!-- Contract Details Box -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: ${isUrgent ? '#fef2f2' : '#fffbeb'}; border-radius: 8px; margin-bottom: 24px; border: 2px solid ${headerColor};">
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
                    <span style="color: ${isUrgent ? '#dc2626' : '#b45309'}; font-size: 14px; font-weight: 700;">⏱️ Scadenza:</span>
                    <span style="color: ${isUrgent ? '#dc2626' : '#b45309'}; font-size: 14px; font-weight: 700; float: right;">${expirationDate}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        
        <!-- CTA Button -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 24px;">
          <tr>
            <td style="text-align: center;">
              <a href="${signatureLink}" 
                 style="display: inline-block; background: ${headerColor}; color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 16px; font-weight: 600; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2);">
                ✍️ Firma Adesso
              </a>
            </td>
          </tr>
        </table>
        
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0;">
          Se hai già firmato il contratto, puoi ignorare questa email.
        </p>
      </td>
    </tr>
    
    <!-- Footer -->
    <tr>
      <td style="background-color: #f8fafc; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="color: #9ca3af; font-size: 11px; margin: 0;">
          Questa è un'email automatica di promemoria per la firma del contratto.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const subject = isUrgent 
      ? `⚠️ URGENTE: Il link per firmare ${contractNumber} scade domani!`
      : `⏰ Promemoria: Firma contratto ${contractNumber} - ${daysRemaining} giorni rimanenti`;

    const emailResponse = await sendEmail(signerEmail, subject, emailHtml, emailSettings.senderEmail, emailSettings.senderName);

    console.log("Reminder email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ success: true, emailId: emailResponse.id }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-signature-reminder:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
