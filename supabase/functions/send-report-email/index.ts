import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { renderEmail, EMAIL_FROM, attachPdfFromUrl, escapeHtml, PORTAL_URL } from "../_shared/email-template.ts";
import { logEmail } from "../_shared/log-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ReportEmailRequest {
  to?: string;
  customerName: string;
  ticketNumber: string;
  ticketSubject: string;
  reportUrl: string;
  companyName?: string;
  companyEmail?: string;
  companyPhone?: string;
  companyAddress?: string;
  companyVat?: string;
  companyWebsite?: string;
  companyLogoUrl?: string;
  technicianName?: string;
  contactName?: string;
  machineBrand?: string;
  machineModel?: string;
  machineSerial?: string;
  description?: string;
  solution?: string;
  ticketId?: string;
  test?: boolean;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "Email not configured" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const resend = new Resend(resendApiKey);
    const body: ReportEmailRequest = await req.json();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const {
      to, customerName, ticketNumber, ticketSubject, reportUrl,
      companyName, companyEmail, companyPhone,
      technicianName, contactName,
      machineBrand, machineModel, machineSerial,
      description, solution, ticketId,
    } = body;

    if (!to) {
      return new Response(JSON.stringify({ success: false, error: "Missing 'to'" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const productParts = [machineBrand, machineModel].filter(Boolean).join(" ");
    const productLine = machineSerial
      ? `${productParts} - Matr. ${machineSerial}`
      : productParts;

    // Fetch additional ticket data if ticketId provided (parts, costs, sessions, MPS)
    let extraSections = "";
    if (ticketId) {
      const { data: t } = await supabase
        .from("tickets")
        .select("labor_hours, carnet_hours_used, parts_used, parts_cost, labor_cost, travel_cost, started_at, closed_at, customer_rating")
        .eq("id", ticketId).maybeSingle();
      if (t) {
        const totalCost = (t.labor_cost || 0) + (t.parts_cost || 0) + (t.travel_cost || 0);
        const rows: string[] = [];
        if (t.labor_hours) rows.push(`<tr><td style="padding:6px 0;color:#6b7280;">Ore lavoro</td><td style="padding:6px 0;font-weight:600;">${t.labor_hours} h</td></tr>`);
        if (t.carnet_hours_used) rows.push(`<tr><td style="padding:6px 0;color:#6b7280;">Ore scalate da carnet</td><td style="padding:6px 0;font-weight:600;">${t.carnet_hours_used} h</td></tr>`);
        if (t.parts_used) rows.push(`<tr><td style="padding:6px 0;color:#6b7280;">Ricambi utilizzati</td><td style="padding:6px 0;">${escapeHtml(t.parts_used)}</td></tr>`);
        if (totalCost > 0) rows.push(`<tr><td style="padding:6px 0;color:#6b7280;">Costo totale</td><td style="padding:6px 0;font-weight:600;">€ ${totalCost.toFixed(2)}</td></tr>`);
        if (rows.length > 0) {
          extraSections += `<div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:14px 18px;margin:16px 0;">
            <div style="font-weight:600;color:#004A93;font-size:13px;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:8px;">Riepilogo Intervento</div>
            <table style="width:100%;font-size:14px;">${rows.join("")}</table>
          </div>`;
        }
      }
    }

    const bodyHtml = `
      <p style="margin:0 0 16px;font-size:15px;">Spett.le <strong>${escapeHtml(customerName) || 'Cliente'}</strong>,</p>
      <p style="margin:0 0 16px;font-size:14px;">l'intervento di assistenza è stato completato. In allegato il rapportino firmato.</p>
      <div style="background:#ffffff;border-left:4px solid #004A93;padding:12px 16px;border-radius:0 8px 8px 0;margin:16px 0;">
        <div style="font-size:12px;color:#6b7280;text-transform:uppercase;font-weight:600;margin-bottom:4px;">Segnalazione</div>
        <div style="font-size:15px;font-weight:600;color:#004A93;">N. ${escapeHtml(ticketNumber)} &mdash; ${escapeHtml(ticketSubject)}</div>
      </div>
      <table style="width:100%;font-size:14px;margin:8px 0 16px;">
        ${contactName ? `<tr><td style="padding:4px 0;color:#6b7280;width:160px;">Interlocutore</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(contactName)}</td></tr>` : ''}
        ${technicianName ? `<tr><td style="padding:4px 0;color:#6b7280;">Tecnico</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(technicianName)}</td></tr>` : ''}
        ${productLine ? `<tr><td style="padding:4px 0;color:#6b7280;">Prodotto</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(productLine)}</td></tr>` : ''}
      </table>
      ${description ? `<div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin:12px 0;"><div style="font-weight:600;color:#004A93;font-size:12px;text-transform:uppercase;margin-bottom:6px;">Descrizione</div><div style="font-size:14px;white-space:pre-wrap;">${escapeHtml(description)}</div></div>` : ''}
      ${solution ? `<div style="background:#ecfdf5;border:1px solid #d1fae5;border-radius:8px;padding:12px 16px;margin:12px 0;"><div style="font-weight:600;color:#047857;font-size:12px;text-transform:uppercase;margin-bottom:6px;">✅ Soluzione</div><div style="font-size:14px;white-space:pre-wrap;">${escapeHtml(solution)}</div></div>` : ''}
      ${extraSections}
      <p style="margin:16px 0 0;font-size:13px;color:#475569;">
        Per qualsiasi chiarimento contattaci${companyEmail ? ` a <a href="mailto:${companyEmail}" style="color:#004A93;">${companyEmail}</a>` : ''}${companyPhone ? ` o al numero <strong>${companyPhone}</strong>` : ''}.
      </p>
      <p style="margin:18px 0 0;font-size:14px;font-weight:600;color:#004A93;">Grazie per averci scelto.</p>
    `;

    const html = renderEmail({
      title: "Rapportino di Intervento",
      preheader: `Rapportino ${ticketNumber} firmato in allegato`,
      bodyHtml,
      ctaUrl: reportUrl,
      ctaLabel: "📄 Scarica Rapportino PDF",
    });

    // Try to attach the signed PDF as base64
    const attachment = await attachPdfFromUrl(reportUrl, `Rapportino_${ticketNumber}.pdf`);
    const attachments = attachment ? [attachment] : undefined;

    const subject = `Rapportino Intervento ${ticketNumber} - ${ticketSubject}`;
    await logEmail({
      supabase, template_name: "report-email", recipient_email: to,
      status: "pending", function_name: "send-report-email",
      related_ticket_id: ticketId ?? null,
      metadata: { ticketNumber, ticketSubject, hasAttachment: !!attachments },
    });

    const emailResponse = await resend.emails.send({
      from: EMAIL_FROM,
      to: [to],
      subject,
      html,
      attachments,
    });

    console.log("Report email response:", JSON.stringify(emailResponse));

    if (emailResponse.error) {
      console.error("Resend error:", emailResponse.error);
      await logEmail({
        supabase, template_name: "report-email", recipient_email: to,
        status: "failed", function_name: "send-report-email",
        related_ticket_id: ticketId ?? null,
        error_message: emailResponse.error.message || "Resend error",
        metadata: { ticketNumber },
      });
      return new Response(
        JSON.stringify({ success: false, error: emailResponse.error.message || "Errore invio email" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await logEmail({
      supabase, template_name: "report-email", recipient_email: to,
      status: "sent", function_name: "send-report-email",
      message_id: emailResponse.data?.id,
      related_ticket_id: ticketId ?? null,
      metadata: { ticketNumber, ticketSubject, attached: !!attachments },
    });

    return new Response(
      JSON.stringify({ success: true, emailId: emailResponse.data?.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error sending report email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
