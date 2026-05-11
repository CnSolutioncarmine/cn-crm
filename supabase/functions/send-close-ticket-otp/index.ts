import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { logEmail } from "../_shared/log-email.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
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
  const data = await res.json();
  if (!res.ok) {
    return { success: false, error: data?.message || data?.error || `HTTP ${res.status}` };
  }
  return { success: true, messageId: data?.id };
}

function formatDateTime(isoString: string | null): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  return d.toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function formatDuration(startedAt: string | null, endedAt: string | null): string {
  if (!startedAt || !endedAt) return "—";
  const diffMs = new Date(endedAt).getTime() - new Date(startedAt).getTime();
  const totalMin = Math.round(diffMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h}h ${m}min`;
  return `${m} min`;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { ticketId, adminEmail, adminName } = await req.json();

    if (!ticketId) {
      return new Response(JSON.stringify({ error: "ticketId richiesto" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch ticket with related data
    const { data: ticket, error: ticketError } = await supabase
      .from("tickets")
      .select(`
        id, client_id, ticket_number, subject, description, billable, intervention_notes, notes,
        labor_hours, carnet_hours_used, close_otp_code, close_otp_expires_at,
        contract_id, assigned_to, ticket_type, suggested_cause, suggested_solution
      `)
      .eq("id", ticketId)
      .single();

    if (ticketError || !ticket) {
      return new Response(JSON.stringify({ error: "Ticket non trovato" }), {
        status: 404, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Fetch technician info
    let technicianName = "—";
    if (ticket.assigned_to) {
      const { data: emp } = await supabase
        .from("employees")
        .select("first_name, last_name")
        .eq("id", ticket.assigned_to)
        .single();
      if (emp) technicianName = `${emp.first_name} ${emp.last_name}`;
    }

    // Fetch contract info
    let contractType = "";
    let contractLabel = "";
    if (ticket.contract_id) {
      const { data: contract } = await supabase
        .from("contracts")
        .select("contract_type, contract_number")
        .eq("id", ticket.contract_id)
        .single();
      if (contract) {
        contractType = contract.contract_type;
        contractLabel = contract.contract_number || contract.contract_type;
      }
    }

    // Fetch intervention sessions
    const { data: sessions } = await supabase
      .from("intervention_sessions")
      .select("started_at, ended_at, notes, duration_minutes")
      .eq("ticket_id", ticketId)
      .order("started_at", { ascending: false })
      .limit(5);

    let recipientEmail = adminEmail;
    let recipientName = adminName;

    // If adminEmail provided, update client record
    if (adminEmail && ticket.client_id) {
      const updateData: Record<string, string> = { admin_contact_email: adminEmail };
      if (adminName) updateData.admin_contact_name = adminName;
      
      await supabase
        .from("clients")
        .update(updateData)
        .eq("id", ticket.client_id);
    }

    // If no adminEmail provided, fetch from client
    if (!recipientEmail && ticket.client_id) {
      const { data: client } = await supabase
        .from("clients")
        .select("admin_contact_email, admin_contact_name, company_name")
        .eq("id", ticket.client_id)
        .single();

      recipientEmail = client?.admin_contact_email;
      recipientName = recipientName || client?.admin_contact_name || client?.company_name;
    }

    if (!recipientEmail) {
      return new Response(JSON.stringify({ error: "Email amministratore non configurata per questo cliente" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Check for existing valid OTP (reuse if still valid)
    let otpCode: string;
    let otpExpiresAt: Date;
    let isReuse = false;

    if (ticket.close_otp_code && ticket.close_otp_expires_at) {
      const expiryTime = new Date(ticket.close_otp_expires_at);
      if (expiryTime > new Date()) {
        otpCode = ticket.close_otp_code;
        otpExpiresAt = expiryTime;
        isReuse = true;
      } else {
        otpCode = generateOTP();
        otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
      }
    } else {
      otpCode = generateOTP();
      otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    }

    // Get sender email settings
    const { data: settings } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["signature_sender_email", "signature_sender_name"]);

    const settingsMap = (settings || []).reduce((acc: any, s: any) => {
      acc[s.key] = s.value;
      return acc;
    }, {});

    const senderEmail = "no-reply@cnsolution.it";
    const senderName = "CN Solution";

    // Determine billing type label
    const isCoveredByContract = contractType && ["full_service", "noleggio", "manutenzione"].includes(contractType);
    const isCarnet = contractType === "carnet_ore";
    let billingLabel = "A pagamento";
    if (isCoveredByContract) billingLabel = "In contratto (" + contractLabel + ")";
    else if (isCarnet) billingLabel = "Carnet Ore (" + contractLabel + ")";
    else if (!ticket.billable) billingLabel = "Non fatturabile";

    // Build carnet hours info
    let carnetHoursInfo = "";
    if (isCarnet && ticket.carnet_hours_used) {
      const mins = Math.round(ticket.carnet_hours_used * 60);
      carnetHoursInfo = `${ticket.carnet_hours_used}h · ${mins} min scalate dal carnet`;
    }

    // Build session details
    let sessionHtml = "";
    if (sessions && sessions.length > 0) {
      const sessionRows = sessions.map((s: any) => `
        <tr>
          <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#374151;">${formatDateTime(s.started_at)}</td>
          <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#374151;">${formatDateTime(s.ended_at)}</td>
          <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#374151;">${s.duration_minutes ? s.duration_minutes + ' min' : formatDuration(s.started_at, s.ended_at)}</td>
        </tr>
      `).join("");
      sessionHtml = `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:16px;">
          <tr style="background-color:#f8fafc;">
            <th style="padding:8px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;">Inizio</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;">Fine</th>
            <th style="padding:8px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;">Durata</th>
          </tr>
          ${sessionRows}
        </table>
      `;
    }

    // Session notes
    const sessionNotes = sessions?.filter((s: any) => s.notes).map((s: any) => s.notes).join("; ") || "";
    const interventionNotes = ticket.intervention_notes || ticket.notes || sessionNotes || "";

    // Build technician notes section combining all available notes
    const allNotes: string[] = [];
    if (ticket.intervention_notes) allNotes.push(ticket.intervention_notes);
    if (ticket.notes && ticket.notes !== ticket.intervention_notes) allNotes.push(ticket.notes);
    if (sessionNotes && !allNotes.includes(sessionNotes)) allNotes.push(sessionNotes);
    const combinedNotes = allNotes.length > 0 ? allNotes.join("<br/>") : "";

    // Build cause/solution
    const causeHtml = ticket.suggested_cause ? `
    <div style="background-color:#f0fdf4;border-left:4px solid #16a34a;padding:12px 16px;margin-bottom:12px;border-radius:0 8px 8px 0;">
      <p style="color:#166534;font-size:12px;font-weight:600;margin:0 0 4px 0;">🔍 Causa</p>
      <p style="color:#374151;font-size:13px;margin:0;line-height:1.5;">${ticket.suggested_cause}</p>
    </div>` : "";
    const solutionHtml = ticket.suggested_solution ? `
    <div style="background-color:#f0fdf4;border-left:4px solid #16a34a;padding:12px 16px;margin-bottom:12px;border-radius:0 8px 8px 0;">
      <p style="color:#166534;font-size:12px;font-weight:600;margin:0 0 4px 0;">✅ Soluzione</p>
      <p style="color:#374151;font-size:13px;margin:0;line-height:1.5;">${ticket.suggested_solution}</p>
    </div>` : "";

    // Build email
    const emailHtml = `
<!DOCTYPE html>
<html lang="it">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;background-color:#f4f4f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;">
    <tr>
      <td style="background:linear-gradient(135deg,#003366 0%,#004080 100%);padding:32px;text-align:center;">
        <img src="https://rfkvdqxtgozshtmypwis.supabase.co/storage/v1/object/public/company-logos/logo-cn-white.png" alt="CN Solution" style="max-height:50px;max-width:180px;margin-bottom:12px;" /><br/>
        <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:600;">Codice Chiusura Ticket</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:32px;">
        <p style="color:#374151;font-size:16px;line-height:1.6;margin:0 0 24px 0;">
          Gentile <strong>${recipientName || 'Amministratore'}</strong>,
        </p>
        <p style="color:#374151;font-size:16px;line-height:1.6;margin:0 0 24px 0;">
          È stato richiesto il codice di conferma per la chiusura del ticket <strong>${ticket.ticket_number || ticketId}</strong>.
        </p>

        <!-- Dettagli Intervento -->
        <div style="background-color:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:20px;margin-bottom:24px;">
          <h2 style="color:#1e3a5f;font-size:16px;margin:0 0 16px 0;font-weight:600;">📋 Dettagli Intervento</h2>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="padding:4px 0;color:#6b7280;font-size:13px;width:140px;vertical-align:top;">Oggetto:</td>
              <td style="padding:4px 0;color:#374151;font-size:13px;font-weight:500;">${ticket.subject || '—'}</td>
            </tr>
            ${ticket.description ? `
            <tr>
              <td style="padding:4px 0;color:#6b7280;font-size:13px;vertical-align:top;">Descrizione:</td>
              <td style="padding:4px 0;color:#374151;font-size:13px;font-weight:500;">${ticket.description}</td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding:4px 0;color:#6b7280;font-size:13px;vertical-align:top;">Tecnico:</td>
              <td style="padding:4px 0;color:#374151;font-size:13px;font-weight:500;">${technicianName}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#6b7280;font-size:13px;vertical-align:top;">Tipo intervento:</td>
              <td style="padding:4px 0;color:#374151;font-size:13px;font-weight:500;">${ticket.ticket_type || '—'}</td>
            </tr>
            <tr>
              <td style="padding:4px 0;color:#6b7280;font-size:13px;vertical-align:top;">Fatturazione:</td>
              <td style="padding:4px 0;font-size:13px;font-weight:500;">
                <span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:12px;${isCoveredByContract || isCarnet ? 'background-color:#dcfce7;color:#166534;' : ticket.billable ? 'background-color:#fef3c7;color:#92400e;' : 'background-color:#e5e7eb;color:#374151;'}">
                  ${billingLabel}
                </span>
              </td>
            </tr>
            ${carnetHoursInfo ? `
            <tr>
              <td style="padding:4px 0;color:#6b7280;font-size:13px;vertical-align:top;">Ore scalate:</td>
              <td style="padding:4px 0;color:#374151;font-size:13px;font-weight:500;">${carnetHoursInfo}</td>
            </tr>
            ` : ''}
            ${ticket.labor_hours ? `
            <tr>
              <td style="padding:4px 0;color:#6b7280;font-size:13px;vertical-align:top;">Ore lavoro:</td>
              <td style="padding:4px 0;color:#374151;font-size:13px;font-weight:500;">${ticket.labor_hours}h · ${Math.round(ticket.labor_hours * 60)} min</td>
            </tr>
            ` : ''}
          </table>
        </div>

        <!-- Orari sessioni -->
        ${sessionHtml ? `
        <div style="margin-bottom:24px;">
          <h3 style="color:#1e3a5f;font-size:14px;margin:0 0 8px 0;font-weight:600;">⏱️ Sessioni di lavoro</h3>
          ${sessionHtml}
        </div>
        ` : ''}

        <!-- Note tecnico -->
        ${combinedNotes ? `
        <div style="background-color:#eff6ff;border-left:4px solid #2563eb;padding:12px 16px;margin-bottom:12px;border-radius:0 8px 8px 0;">
          <p style="color:#1e40af;font-size:12px;font-weight:600;margin:0 0 4px 0;">📝 Note del tecnico</p>
          <p style="color:#374151;font-size:13px;margin:0;line-height:1.5;">${combinedNotes}</p>
        </div>
        ` : ''}
        ${causeHtml}
        ${solutionHtml}

        <!-- OTP Code -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
          <tr>
            <td style="text-align:center;">
              <div style="display:inline-block;background:linear-gradient(135deg,#eff6ff 0%,#dbeafe 100%);border:3px solid #2563eb;border-radius:12px;padding:24px 48px;">
                <span style="font-family:'Courier New',monospace;font-size:36px;font-weight:700;color:#2563eb;letter-spacing:8px;">
                  ${otpCode}
                </span>
              </div>
            </td>
          </tr>
        </table>
        <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:16px;margin-bottom:24px;border-radius:0 8px 8px 0;">
          <p style="color:#92400e;font-size:14px;margin:0;">
            <strong>⏱️ Attenzione:</strong> Questo codice è valido per <strong>5 minuti</strong>. Comunicalo al tecnico per confermare la chiusura del ticket.
          </p>
        </div>
        <p style="color:#6b7280;font-size:14px;line-height:1.6;margin:0;">
          Se non hai richiesto questo codice, puoi ignorare questa email.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color:#003366;padding:24px;text-align:center;">
        <img src="https://rfkvdqxtgozshtmypwis.supabase.co/storage/v1/object/public/company-logos/logo-cn-white.png" alt="CN Solution" style="max-height:30px;max-width:120px;margin-bottom:12px;" /><br/>
        <p style="color:#94a3b8;font-size:11px;margin:0 0 4px 0;">
          CN SOLUTION S.R.L. — Viale della Resistenza 227, 80145 Napoli (NA)<br/>
          P.IVA 10553711218 — Tel. +39 366 715 7421<br/>
          amministrazione@cnsolution.it — PEC: cnsolution@pec.it
        </p>
        <p style="color:#64748b;font-size:10px;margin:0;">
          Codice generato automaticamente per la conferma della chiusura del ticket di assistenza.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

    // Send email
    const messageIdKey = `close-otp-${ticketId}-${otpExpiresAt.getTime()}`;
    await logEmail({
      supabase, template_name: "send-close-ticket-otp", recipient_email: recipientEmail,
      status: "pending", message_id: messageIdKey,
      function_name: "send-close-ticket-otp", related_ticket_id: ticketId,
      metadata: { ticket_number: ticket.ticket_number, isReuse },
    });
    const emailResult = await sendEmail(
      recipientEmail,
      `🔐 Codice chiusura ticket: ${otpCode} - ${ticket.ticket_number || ticketId}`,
      emailHtml,
      senderEmail,
      senderName
    );

    if (!emailResult.success) {
      await logEmail({
        supabase, template_name: "send-close-ticket-otp", recipient_email: recipientEmail,
        status: "failed", message_id: messageIdKey, error_message: emailResult.error,
        function_name: "send-close-ticket-otp", related_ticket_id: ticketId,
      });
      return new Response(JSON.stringify({ success: false, error: `Errore invio email: ${emailResult.error}` }), {
        status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    await logEmail({
      supabase, template_name: "send-close-ticket-otp", recipient_email: recipientEmail,
      status: "sent", message_id: messageIdKey,
      function_name: "send-close-ticket-otp", related_ticket_id: ticketId,
      metadata: { resend_id: emailResult.messageId },
    });

    // Save OTP to ticket (only if new)
    if (!isReuse) {
      await supabase
        .from("tickets")
        .update({
          close_otp_code: otpCode,
          close_otp_expires_at: otpExpiresAt.toISOString(),
          close_otp_verified_at: null,
        })
        .eq("id", ticketId);
    }

    return new Response(JSON.stringify({
      success: true,
      expiresAt: otpExpiresAt.toISOString(),
      isReuse,
      recipientEmail: recipientEmail.replace(/(.{2})(.*)(@.*)/, '$1***$3'),
      recipientName,
    }), {
      status: 200, headers: { "Content-Type": "application/json", ...corsHeaders },
    });

  } catch (error: any) {
    console.error("send-close-ticket-otp error:", error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);
