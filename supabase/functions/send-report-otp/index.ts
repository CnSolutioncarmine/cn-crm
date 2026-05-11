import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface OTPPayload {
  reportSignatureId: string;
  signerName: string;
  signerEmail?: string;
  signerPhone?: string;
  ticketNumber: string;
  signatureType: "presa_visione" | "approvazione_extra";
  method: "email" | "whatsapp";
}

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function getEmailSettings(_supabase: any) {
  return {
    senderEmail: "no-reply@cnsolution.it",
    senderName: "CN Solution - Rapportino Intervento",
  };
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: OTPPayload = await req.json();
    const { reportSignatureId, signerName, signerEmail, signerPhone, ticketNumber, signatureType, method } = payload;

    console.log("send-report-otp: Request", { reportSignatureId, method, signatureType });

    if (!reportSignatureId || !signerName || !ticketNumber) {
      return new Response(
        JSON.stringify({ success: false, error: "Campi obbligatori mancanti" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check for existing valid OTP
    const { data: existing, error: fetchError } = await supabase
      .from("ticket_report_signatures")
      .select("otp_code, otp_expires_at")
      .eq("id", reportSignatureId)
      .single();

    if (fetchError) throw fetchError;

    let otpCode: string;
    let otpExpiresAt: Date;
    let isReuse = false;

    if (existing?.otp_code && existing?.otp_expires_at) {
      const expiry = new Date(existing.otp_expires_at);
      if (expiry > new Date()) {
        otpCode = existing.otp_code;
        otpExpiresAt = expiry;
        isReuse = true;
      } else {
        otpCode = generateOTP();
        otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
      }
    } else {
      otpCode = generateOTP();
      otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    }

    const signatureLabel = signatureType === "presa_visione"
      ? "Presa Visione Rapportino"
      : "Approvazione Extra";

    // Fetch ticket details and company logo
    const { data: sigRecord } = await supabase
      .from("ticket_report_signatures")
      .select("ticket_id, company_id")
      .eq("id", reportSignatureId)
      .single();

    let ticketDescription = "";
    let ticketResolution = "";
    let ticketSubject = "";
    let ticketType = "";
    let ticketElapsedHours = 0;
    let ticketContractId: string | null = null;
    let companyLogoUrl = "";
    let companyName = "";
    let companyAddress = "";
    let companyVat = "";
    let companyPhone = "";
    let companyEmailAddr = "";
    let companyWebsite = "";

    if (sigRecord) {
      const { data: ticket } = await supabase
        .from("tickets")
        .select("description, notes, suggested_solution, subject, type, elapsed_hours, start_time, end_time, contract_id")
        .eq("id", sigRecord.ticket_id)
        .single();

      if (ticket) {
        ticketDescription = ticket.description || "";
        ticketResolution = ticket.notes || ticket.suggested_solution || "";
        ticketSubject = ticket.subject || "";
        ticketType = ticket.type || "";
        ticketElapsedHours = ticket.elapsed_hours || 0;
        ticketContractId = ticket.contract_id || null;

        // Fallback: calculate from start/end if elapsed_hours is 0
        if (!ticketElapsedHours && ticket.start_time && ticket.end_time) {
          const diffMs = new Date(ticket.end_time).getTime() - new Date(ticket.start_time).getTime();
          if (diffMs > 0) {
            ticketElapsedHours = diffMs / (1000 * 60 * 60);
          }
        }
      }

      if (sigRecord.company_id) {
        const { data: company } = await supabase
          .from("companies")
          .select("logo_url, name, address, city, postal_code, province, vat_number, phone, email, website")
          .eq("id", sigRecord.company_id)
          .single();

        companyLogoUrl = company?.logo_url || "";
        companyName = company?.name || "";
        companyAddress = company ? `${company.address || ''}, ${company.postal_code || ''} ${company.city || ''} (${company.province || ''})` : "";
        companyVat = company?.vat_number || "";
        companyPhone = company?.phone || "";
        companyEmailAddr = company?.email || "";
        companyWebsite = company?.website || "";
      }
    }

    // Calculate duration and carnet deduction
    const totalMinutes = Math.round(ticketElapsedHours * 60);
    const incrementMinutes = ticketType === 'on_site' ? 30 : 15;
    const roundedMinutes = totalMinutes > 0 ? Math.ceil(totalMinutes / incrementMinutes) * incrementMinutes : 0;
    const carnetHours = roundedMinutes / 60;

    // Check if ticket has a carnet contract
    let isCarnet = false;
    if (ticketContractId) {
      const { data: contract } = await supabase
        .from("contracts")
        .select("contract_type")
        .eq("id", ticketContractId)
        .single();
      if (contract?.contract_type === 'carnet_ore') {
        isCarnet = true;
      }
    }

    if (method === "email") {
      if (!signerEmail) {
        return new Response(
          JSON.stringify({ success: false, error: "Email firmatario obbligatoria" }),
          { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      const emailSettings = await getEmailSettings(supabase);

      const logoHtml = `<img src="https://rfkvdqxtgozshtmypwis.supabase.co/storage/v1/object/public/company-logos/logo-cn-white.png" alt="Logo" style="max-height:60px;max-width:200px;margin-bottom:12px;" /><br/>`;

      // Subject line
      const subjectHtml = ticketSubject
        ? `<tr><td style="padding:0 32px 12px;">
            <p style="color:#1f2937;font-size:18px;font-weight:700;margin:0;">📋 ${ticketSubject}</p>
          </td></tr>`
        : "";

      const descriptionHtml = ticketDescription
        ? `<tr><td style="padding:0 32px 8px;">
            <div style="background:#f0f9ff;border-left:4px solid #003366;padding:12px 16px;border-radius:0 8px 8px 0;">
              <p style="color:#6b7280;font-size:12px;margin:0 0 4px;text-transform:uppercase;font-weight:600;">📝 Nota del Tecnico</p>
              <p style="color:#1f2937;font-size:14px;margin:0;">${ticketDescription}</p>
            </div>
          </td></tr>`
        : "";

      const resolutionHtml = ticketResolution
        ? `<tr><td style="padding:0 32px 8px;">
            <div style="background:#f0fdf4;border-left:4px solid #16a34a;padding:12px 16px;border-radius:0 8px 8px 0;">
              <p style="color:#6b7280;font-size:12px;margin:0 0 4px;text-transform:uppercase;font-weight:600;">✅ Risoluzione</p>
              <p style="color:#1f2937;font-size:14px;margin:0;">${ticketResolution}</p>
            </div>
          </td></tr>`
        : "";

      // Duration block
      const durationHtml = totalMinutes > 0
        ? `<tr><td style="padding:0 32px 8px;">
            <div style="background:#fdf4ff;border-left:4px solid #9333ea;padding:12px 16px;border-radius:0 8px 8px 0;">
              <p style="color:#6b7280;font-size:12px;margin:0 0 4px;text-transform:uppercase;font-weight:600;">⏱️ Durata Intervento</p>
              <p style="color:#1f2937;font-size:14px;margin:0;"><strong>${totalMinutes} minuti</strong></p>
            </div>
          </td></tr>`
        : "";

      // Carnet deduction block
      const carnetHtml = isCarnet && roundedMinutes > 0
        ? `<tr><td style="padding:0 32px 8px;">
            <div style="background:#fff7ed;border-left:4px solid #ea580c;padding:12px 16px;border-radius:0 8px 8px 0;">
              <p style="color:#6b7280;font-size:12px;margin:0 0 4px;text-transform:uppercase;font-weight:600;">📊 Scalato dal Carnet</p>
              <p style="color:#1f2937;font-size:14px;margin:0;"><strong>${carnetHours.toFixed(2)} ore</strong> (${roundedMinutes} min)${roundedMinutes !== totalMinutes ? ` — arrotondamento a scatti di ${incrementMinutes} min` : ''}</p>
            </div>
          </td></tr>`
        : "";

      const emailHtml = `
<!DOCTYPE html>
<html lang="it">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;background-color:#f4f4f5;">
  <table width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#fff;">
    <tr>
      <td style="background:linear-gradient(135deg,#003366 0%,#004080 100%);padding:32px;text-align:center;">
        ${logoHtml}
        <h1 style="color:#fff;margin:0;font-size:22px;">🔐 Codice di Verifica - ${signatureLabel}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:32px 32px 16px;">
        <p style="color:#374151;font-size:16px;">Gentile <strong>${signerName}</strong>,</p>
        <p style="color:#374151;font-size:16px;">Codice di verifica per <strong>${signatureLabel}</strong> del rapportino <strong>${ticketNumber}</strong>:</p>
        <table width="100%" style="margin:24px 0;"><tr><td style="text-align:center;">
          <div style="display:inline-block;background:#f0f4ff;border:3px solid #003366;border-radius:12px;padding:24px 48px;">
            <span style="font-family:'Courier New',monospace;font-size:36px;font-weight:700;color:#003366;letter-spacing:8px;">${otpCode}</span>
          </div>
        </td></tr></table>
      </td>
    </tr>
    ${subjectHtml}
    ${descriptionHtml}
    ${resolutionHtml}
    ${durationHtml}
    ${carnetHtml}
    <tr>
      <td style="padding:8px 32px 24px;">
        <div style="background:#fef3c7;border-left:4px solid #f59e0b;padding:16px;border-radius:0 8px 8px 0;">
          <p style="color:#92400e;font-size:14px;margin:0;"><strong>⏱️</strong> Codice valido per <strong>5 minuti</strong>.</p>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background:#f8fafc;padding:24px;text-align:center;border-top:1px solid #e5e7eb;">
        ${companyName ? `<p style="color:#374151;font-size:13px;margin:0 0 4px;font-weight:600;">${companyName}</p>` : ''}
        ${companyAddress ? `<p style="color:#9ca3af;font-size:11px;margin:0 0 2px;">${companyAddress}</p>` : ''}
        <p style="color:#9ca3af;font-size:11px;margin:0 0 2px;">
          ${companyVat ? `P. IVA ${companyVat}` : ''}${companyVat && companyPhone ? ' | ' : ''}${companyPhone ? `Tel. ${companyPhone}` : ''}
        </p>
        <p style="color:#9ca3af;font-size:11px;margin:0 0 8px;">
          ${companyEmailAddr ? `${companyEmailAddr}` : ''}${companyEmailAddr && companyWebsite ? ' | ' : ''}${companyWebsite || ''}
        </p>
        <p style="color:#9ca3af;font-size:11px;margin:0;">Codice generato per la firma del rapportino intervento.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: `${emailSettings.senderName} <${emailSettings.senderEmail}>`,
          to: [signerEmail],
          subject: `🔐 Codice verifica: ${otpCode} - ${signatureLabel} ${ticketNumber}`,
          html: emailHtml,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        console.error("Resend error:", resData);
        return new Response(
          JSON.stringify({ success: false, error: `Errore invio email: ${resData?.message || res.status}` }),
          { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    } else if (method === "whatsapp") {
      if (!signerPhone) {
        return new Response(
          JSON.stringify({ success: false, error: "Telefono firmatario obbligatorio" }),
          { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      const { data: settings } = await supabase
        .from("app_settings")
        .select("key, value")
        .in("key", ["whatsapp_enabled", "whatsapp_token", "whatsapp_phone_number_id"]);

      const sMap: Record<string, string> = {};
      settings?.forEach((s: any) => { sMap[s.key] = s.value || ""; });

      if (sMap["whatsapp_enabled"] !== "true" || !sMap["whatsapp_token"] || !sMap["whatsapp_phone_number_id"]) {
        return new Response(
          JSON.stringify({ success: false, error: "WhatsApp non configurato" }),
          { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      let phone = signerPhone.replace(/\s+/g, "").replace(/^[+]/, "");
      if (phone.startsWith("0")) phone = "39" + phone.substring(1);
      if (!phone.startsWith("39") && phone.length === 10) phone = "39" + phone;

      // Build WhatsApp message with extra details
      let whatsappBody = `🔐 Codice ${signatureLabel} rapportino ${ticketNumber}: *${otpCode}*`;
      if (ticketSubject) whatsappBody += `\n\n📋 *${ticketSubject}*`;
      if (totalMinutes > 0) whatsappBody += `\n⏱️ Durata: ${totalMinutes} min`;
      if (isCarnet && roundedMinutes > 0) whatsappBody += `\n📊 Scalato: ${carnetHours.toFixed(2)} ore (${roundedMinutes} min)`;
      whatsappBody += `\n\n⏱️ Valido 5 minuti.\nNon condividere questo codice.`;

      const whatsappRes = await fetch(
        `https://graph.facebook.com/v21.0/${sMap["whatsapp_phone_number_id"]}/messages`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${sMap["whatsapp_token"]}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: phone,
            type: "text",
            text: { body: whatsappBody },
          }),
        }
      );

      if (!whatsappRes.ok) {
        const err = await whatsappRes.json();
        console.error("WhatsApp error:", err);
        return new Response(
          JSON.stringify({ success: false, error: err.error?.message || "Errore WhatsApp" }),
          { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }

    // Update DB with OTP (only if new) + reset attempts
    if (!isReuse) {
      await supabase
        .from("ticket_report_signatures")
        .update({
          otp_code: otpCode,
          otp_expires_at: otpExpiresAt.toISOString(),
          otp_method: method,
          otp_attempts: 0,
        })
        .eq("id", reportSignatureId);
    }

    console.log("send-report-otp: Success", { isReuse });

    return new Response(
      JSON.stringify({ success: true, expiresAt: otpExpiresAt.toISOString(), isReuse }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("send-report-otp: Error", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
