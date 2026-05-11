import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const SLA_BY_PRIORITY: Record<string, { response: string; resolution: string; label: string; color: string }> = {
  fermo_macchina: {
    label: "🔴 Fermo macchina (urgente)",
    response: "entro 1 ora lavorativa",
    resolution: "entro 8 ore lavorative",
    color: "#dc2626",
  },
  normale: {
    label: "🟢 Normale",
    response: "entro 4 ore lavorative",
    resolution: "entro 2 giorni lavorativi",
    color: "#16a34a",
  },
};

function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendResendEmail(opts: { from: string; to: string[]; subject: string; html: string; reply_to?: string }) {
  if (!RESEND_API_KEY) {
    console.warn("RESEND_API_KEY not configured – skipping email send");
    return { skipped: true };
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify(opts),
  });
  const text = await r.text();
  if (!r.ok) {
    console.error("Resend error:", r.status, text);
    return { error: text, status: r.status };
  }
  return JSON.parse(text);
}

function buildEmailHtml(args: {
  ticket_number: string;
  problem_type: string;
  priority: string;
  description: string;
  requester_name: string;
  requester_phone: string;
  requester_email: string;
  short_code: string;
  machine_brand: string | null;
  machine_model: string | null;
  machine_serial: string | null;
  client_name: string | null;
  location_name: string | null;
  location_address: string | null;
  tracking_url: string;
  support_phone: string | null;
  support_email: string | null;
  is_internal: boolean;
}): string {
  const sla = SLA_BY_PRIORITY[args.priority] || SLA_BY_PRIORITY.normale;
  const greeting = args.is_internal
    ? `Nuova richiesta di assistenza ricevuta dal QR <strong>${escapeHtml(args.short_code)}</strong>.`
    : `Ciao${args.requester_name ? ` ${escapeHtml(args.requester_name.split(" ")[0])}` : ""}, abbiamo ricevuto la tua richiesta di assistenza. Ecco il riepilogo.`;

  const machineLine = [args.machine_brand, args.machine_model].filter(Boolean).join(" ");
  const locationLine = [args.location_name, args.location_address].filter(Boolean).join(" – ");

  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Richiesta assistenza ${escapeHtml(args.ticket_number)}</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08);">
        <!-- Header -->
        <tr>
          <td style="background:#004A93;color:#ffffff;padding:24px 28px;">
            <div style="font-size:14px;opacity:.85;letter-spacing:.5px;text-transform:uppercase;">CN Solution · Assistenza tecnica</div>
            <div style="font-size:24px;font-weight:700;margin-top:6px;">Richiesta ricevuta</div>
          </td>
        </tr>

        <!-- Body -->
        <tr><td style="padding:28px;">
          <p style="margin:0 0 20px;font-size:15px;line-height:1.55;">${greeting}</p>

          <!-- Ticket box -->
          <div style="background:#f0f9ff;border:2px solid #004A93;border-radius:10px;padding:18px 20px;margin-bottom:24px;text-align:center;">
            <div style="font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Numero ticket</div>
            <div style="font-size:28px;font-weight:800;color:#004A93;font-family:'Courier New',monospace;letter-spacing:1px;margin-top:4px;">${escapeHtml(args.ticket_number)}</div>
          </div>

          <!-- Riepilogo richiesta -->
          <h2 style="margin:0 0 12px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">Riepilogo richiesta</h2>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
            <tr>
              <td style="padding:6px 0;color:#6b7280;width:35%;">Priorità</td>
              <td style="padding:6px 0;color:${sla.color};font-weight:600;">${escapeHtml(sla.label)}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#6b7280;">Tipo problema</td>
              <td style="padding:6px 0;color:#111827;font-weight:500;">${escapeHtml(args.problem_type)}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#6b7280;vertical-align:top;">Descrizione</td>
              <td style="padding:6px 0;color:#111827;white-space:pre-wrap;">${escapeHtml(args.description)}</td>
            </tr>
            ${args.requester_name ? `
            <tr>
              <td style="padding:6px 0;color:#6b7280;">Referente</td>
              <td style="padding:6px 0;color:#111827;">${escapeHtml(args.requester_name)}</td>
            </tr>` : ""}
            ${args.requester_phone ? `
            <tr>
              <td style="padding:6px 0;color:#6b7280;">Telefono</td>
              <td style="padding:6px 0;color:#111827;">${escapeHtml(args.requester_phone)}</td>
            </tr>` : ""}
            ${args.requester_email ? `
            <tr>
              <td style="padding:6px 0;color:#6b7280;">Email</td>
              <td style="padding:6px 0;color:#111827;">${escapeHtml(args.requester_email)}</td>
            </tr>` : ""}
          </table>

          <!-- Macchina -->
          ${(machineLine || args.machine_serial) ? `
          <h2 style="margin:24px 0 12px;font-size:16px;color:#111827;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">Stampante interessata</h2>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
            ${machineLine ? `
            <tr>
              <td style="padding:6px 0;color:#6b7280;width:35%;">Modello</td>
              <td style="padding:6px 0;color:#111827;font-weight:500;">${escapeHtml(machineLine)}</td>
            </tr>` : ""}
            ${args.machine_serial ? `
            <tr>
              <td style="padding:6px 0;color:#6b7280;">Matricola</td>
              <td style="padding:6px 0;color:#111827;font-family:'Courier New',monospace;">${escapeHtml(args.machine_serial)}</td>
            </tr>` : ""}
            ${args.client_name ? `
            <tr>
              <td style="padding:6px 0;color:#6b7280;">Cliente</td>
              <td style="padding:6px 0;color:#111827;">${escapeHtml(args.client_name)}</td>
            </tr>` : ""}
            ${locationLine ? `
            <tr>
              <td style="padding:6px 0;color:#6b7280;vertical-align:top;">Sede</td>
              <td style="padding:6px 0;color:#111827;">${escapeHtml(locationLine)}</td>
            </tr>` : ""}
            <tr>
              <td style="padding:6px 0;color:#6b7280;">Codice QR</td>
              <td style="padding:6px 0;color:#111827;font-family:'Courier New',monospace;font-weight:600;">${escapeHtml(args.short_code)}</td>
            </tr>
          </table>` : ""}

          <!-- SLA -->
          ${!args.is_internal ? `
          <div style="background:#fef3c7;border-left:4px solid #f59e0b;padding:14px 16px;margin-top:24px;border-radius:6px;">
            <div style="font-weight:700;color:#92400e;margin-bottom:6px;font-size:14px;">⏱ Tempi previsti</div>
            <div style="font-size:13px;color:#78350f;line-height:1.6;">
              <strong>Presa in carico:</strong> ${escapeHtml(sla.response)}<br/>
              <strong>Risoluzione:</strong> ${escapeHtml(sla.resolution)}
            </div>
          </div>` : ""}

          <!-- CTA tracking -->
          ${!args.is_internal ? `
          <div style="text-align:center;margin-top:28px;">
            <a href="${escapeHtml(args.tracking_url)}"
               style="display:inline-block;background:#004A93;color:#ffffff;text-decoration:none;font-weight:600;padding:13px 28px;border-radius:8px;font-size:14px;">
              Vedi stato richiesta
            </a>
            <div style="font-size:12px;color:#6b7280;margin-top:10px;">
              Salva questo link per controllare l'avanzamento del ticket
            </div>
          </div>` : ""}

          <!-- Contatti -->
          ${(args.support_phone || args.support_email) && !args.is_internal ? `
          <div style="margin-top:28px;padding:16px;background:#f9fafb;border-radius:8px;font-size:13px;color:#4b5563;">
            <div style="font-weight:600;color:#111827;margin-bottom:8px;">Hai bisogno di aiuto urgente?</div>
            ${args.support_phone ? `📞 <a href="tel:${escapeHtml(args.support_phone)}" style="color:#004A93;text-decoration:none;font-weight:500;">${escapeHtml(args.support_phone)}</a><br/>` : ""}
            ${args.support_email ? `✉️ <a href="mailto:${escapeHtml(args.support_email)}" style="color:#004A93;text-decoration:none;font-weight:500;">${escapeHtml(args.support_email)}</a>` : ""}
          </div>` : ""}
        </td></tr>

        <!-- Footer -->
        <tr><td style="background:#f9fafb;padding:18px 28px;text-align:center;font-size:12px;color:#9ca3af;border-top:1px solid #e5e7eb;">
          CN Solution S.r.l. · Assistenza tecnica<br/>
          Email automatica – non rispondere a questo messaggio
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const { ticket_id, short_code, requester_email, tracking_url } = body;

    if (!ticket_id || !short_code) {
      return new Response(JSON.stringify({ error: "ticket_id e short_code sono obbligatori" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Load ticket details
    const { data: ticket, error: tErr } = await supabase
      .from("tickets")
      .select(`
        id, ticket_number, subject, description, priority, requester_name, requester_phone, requester_email,
        client_id, machine_id, client_location_id, company_id
      `)
      .eq("id", ticket_id)
      .maybeSingle();
    if (tErr || !ticket) {
      console.error("Ticket lookup failed:", tErr);
      return new Response(JSON.stringify({ error: "Ticket non trovato" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load related entities (best-effort)
    const [{ data: machine }, { data: client }, { data: location }, { data: company }] = await Promise.all([
      ticket.machine_id
        ? supabase.from("machines").select("brand, model, serial_number").eq("id", ticket.machine_id).maybeSingle()
        : Promise.resolve({ data: null } as any),
      ticket.client_id
        ? supabase.from("clients").select("name, business_name").eq("id", ticket.client_id).maybeSingle()
        : Promise.resolve({ data: null } as any),
      ticket.client_location_id
        ? supabase.from("client_locations").select("name, address, city, contact_name, contact_email, contact_phone").eq("id", ticket.client_location_id).maybeSingle()
        : Promise.resolve({ data: null } as any),
      ticket.company_id
        ? supabase.from("companies").select("name, email, phone").eq("id", ticket.company_id).maybeSingle()
        : Promise.resolve({ data: null } as any),
    ]);

    // Extract problem_type from description ("Codice QR: ... Tipo problema: <X>")
    const problemTypeMatch = String(ticket.description || "").match(/Tipo problema:\s*([^\n]+)/i);
    const problemType = problemTypeMatch ? problemTypeMatch[1].trim() : "Assistenza tecnica";

    // Sender (use existing Resend domain)
    const fromEmail = Deno.env.get("EMAIL_FROM") || "no-reply@cnsolution.it";
    const fromName = "CN Solution Assistenza";
    // Email assistenza ufficiale (preferita sul reply-to del record company)
    const replyTo = "assistenza@cnsolution.it";
    // Numero fisso assistenza (sostituisce eventuale cellulare in anagrafica company)
    const supportPhone = "081 1859 0551";

    const trackingUrl = tracking_url || `https://crmcnsolution.lovable.app/p/${short_code}`;

    const customerEmail = (requester_email || ticket.requester_email || "").trim();
    const locationContactEmail = (location?.contact_email || "").trim();

    const results: any[] = [];

    // 1. Email cliente (se ha indicato email)
    if (customerEmail && /\S+@\S+\.\S+/.test(customerEmail)) {
      const html = buildEmailHtml({
        ticket_number: ticket.ticket_number || "",
        problem_type: problemType,
        priority: ticket.priority || "normale",
        description: ticket.description || "",
        requester_name: ticket.requester_name || "",
        requester_phone: ticket.requester_phone || "",
        requester_email: customerEmail,
        short_code,
        machine_brand: machine?.brand || null,
        machine_model: machine?.model || null,
        machine_serial: machine?.serial_number || null,
        client_name: client?.business_name || client?.name || null,
        location_name: location?.name || null,
        location_address: location?.address ? `${location.address}${location.city ? `, ${location.city}` : ""}` : null,
        tracking_url: trackingUrl,
        support_phone: supportPhone,
        support_email: replyTo,
        is_internal: false,
      });

      const r = await sendResendEmail({
        from: `${fromName} <${fromEmail}>`,
        to: [customerEmail],
        subject: `✅ Richiesta ricevuta · Ticket ${ticket.ticket_number}`,
        html,
        reply_to: replyTo,
      });
      results.push({ recipient: customerEmail, type: "customer", result: r });
    }

    // 2. Email referente sede (se diverso dal cliente)
    if (
      locationContactEmail &&
      /\S+@\S+\.\S+/.test(locationContactEmail) &&
      locationContactEmail.toLowerCase() !== customerEmail.toLowerCase()
    ) {
      const html = buildEmailHtml({
        ticket_number: ticket.ticket_number || "",
        problem_type: problemType,
        priority: ticket.priority || "normale",
        description: ticket.description || "",
        requester_name: ticket.requester_name || "",
        requester_phone: ticket.requester_phone || "",
        requester_email: customerEmail,
        short_code,
        machine_brand: machine?.brand || null,
        machine_model: machine?.model || null,
        machine_serial: machine?.serial_number || null,
        client_name: client?.business_name || client?.name || null,
        location_name: location?.name || null,
        location_address: location?.address ? `${location.address}${location.city ? `, ${location.city}` : ""}` : null,
        tracking_url: trackingUrl,
        support_phone: supportPhone,
        support_email: replyTo,
        is_internal: true,
      });

      const r = await sendResendEmail({
        from: `${fromName} <${fromEmail}>`,
        to: [locationContactEmail],
        subject: `📋 Nuovo ticket ${ticket.ticket_number} · ${location?.name || "Sede"}`,
        html,
        reply_to: replyTo,
      });
      results.push({ recipient: locationContactEmail, type: "location_contact", result: r });
    }

    return new Response(JSON.stringify({
      ok: true,
      sent: results.length,
      results,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("send-printer-qr-confirmation error:", e);
    return new Response(JSON.stringify({ error: String((e as Error).message) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
