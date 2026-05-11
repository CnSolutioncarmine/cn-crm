import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface AlertPayload {
  ticketId: string;
  employeeId?: string | null;
  technicianName?: string | null;
  clientName?: string | null;
  ticketSubject?: string | null;
  ticketNumber?: string | null;
  minutesInside: number;
  arrivalAt: string;
  companyId?: string | null;
}

async function sendEmail(to: string[], subject: string, html: string) {
  if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "CN Solution <no-reply@cnsolution.it>",
      to,
      subject,
      html,
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Resend error ${res.status}: ${txt}`);
  }
  return res.json();
}

function buildHtml(p: AlertPayload): string {
  const arrival = new Date(p.arrivalAt).toLocaleString("it-IT", {
    dateStyle: "short",
    timeStyle: "short",
  });
  const techName = p.technicianName || "Il tecnico";
  const client = p.clientName || "il cliente";
  return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#ffffff;color:#222;">
      <div style="border-left:4px solid #d97706;padding:16px 20px;background:#fffbeb;border-radius:4px;margin-bottom:24px;">
        <h2 style="color:#92400e;margin:0 0 8px 0;font-size:18px;">⚠️ Intervento non avviato</h2>
        <p style="margin:0;color:#92400e;font-size:14px;">Tecnico in geofence cliente da ${p.minutesInside} minuti senza aver avviato l'intervento.</p>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr>
          <td style="padding:8px 0;color:#6b7280;width:40%;">Tecnico</td>
          <td style="padding:8px 0;color:#111;font-weight:600;">${techName}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#6b7280;">Cliente</td>
          <td style="padding:8px 0;color:#111;font-weight:600;">${client}</td>
        </tr>
        ${p.ticketNumber ? `<tr>
          <td style="padding:8px 0;color:#6b7280;">Ticket</td>
          <td style="padding:8px 0;color:#111;">${p.ticketNumber}${p.ticketSubject ? ` — ${p.ticketSubject}` : ""}</td>
        </tr>` : ""}
        <tr>
          <td style="padding:8px 0;color:#6b7280;">Arrivo rilevato</td>
          <td style="padding:8px 0;color:#111;">${arrival}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#6b7280;">Permanenza nel geofence</td>
          <td style="padding:8px 0;color:#dc2626;font-weight:600;">${p.minutesInside} minuti</td>
        </tr>
      </table>

      <div style="margin-top:24px;padding:16px;background:#f8fafd;border-radius:4px;font-size:13px;color:#475569;">
        <strong style="color:#004A93;">Azione consigliata:</strong> contatta il tecnico per verificare la situazione e ricordagli di avviare l'intervento dall'app mobile.
      </div>

      <p style="margin-top:24px;font-size:11px;color:#9ca3af;text-align:center;">
        CN Solution CRM — Notifica automatica al Responsabile Tecnico
      </p>
    </div>
  `;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const payload = (await req.json()) as AlertPayload;
    if (!payload?.ticketId || !payload?.arrivalAt) {
      return new Response(JSON.stringify({ error: "Missing fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Find Responsabili Tecnici via employees.company_role (and via user_roles as backup)
    let empQuery = supabase
      .from("employees")
      .select("user_id, work_email, personal_email, first_name, last_name, company_id")
      .eq("company_role", "responsabile_tecnico")
      .eq("status", "active");
    if (payload.companyId) empQuery = empQuery.eq("company_id", payload.companyId);

    const { data: empByRole, error: empErr } = await empQuery;
    if (empErr) throw empErr;

    // Backup: also union with user_roles table
    const { data: rtRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "responsabile_tecnico");
    const roleUserIds = (rtRoles || []).map((r: any) => r.user_id).filter(Boolean);

    let empByUserRole: any[] = [];
    if (roleUserIds.length > 0) {
      let q2 = supabase
        .from("employees")
        .select("user_id, work_email, personal_email, first_name, last_name, company_id")
        .in("user_id", roleUserIds);
      if (payload.companyId) q2 = q2.eq("company_id", payload.companyId);
      const { data } = await q2;
      empByUserRole = data || [];
    }

    const allEmps = [...(empByRole || []), ...empByUserRole];
    const emails = Array.from(
      new Set(
        allEmps
          .map((e: any) => e.work_email || e.personal_email)
          .filter((x: string | null) => !!x && /@/.test(x))
      )
    );
    if (emails.length === 0) {
      return new Response(JSON.stringify({ ok: true, sent: 0, reason: "no_emails" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const subject = `⚠️ Intervento non avviato — ${payload.technicianName || "Tecnico"} presso ${payload.clientName || "cliente"} da ${payload.minutesInside}min`;
    const html = buildHtml(payload);

    await sendEmail(emails, subject, html);

    return new Response(JSON.stringify({ ok: true, sent: emails.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("send-missed-start-alert error:", msg);
    return new Response(JSON.stringify({ ok: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});