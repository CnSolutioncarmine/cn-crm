import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { renderEmail, EMAIL_FROM, attachPdfFromUrl, escapeHtml, PORTAL_URL } from "../_shared/email-template.ts";
import { logEmail } from "../_shared/log-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const FROM = EMAIL_FROM;
const APP_URL = Deno.env.get("APP_URL") || "https://crm.cnsolution.it";

function fmtDate(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("it-IT", {
      day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
    });
  } catch { return ""; }
}

function renderTemplate(name: string, data: Record<string, any>): { subject: string; html: string } {
  const tn = escapeHtml(data.ticket_number || "");
  const subj = escapeHtml(data.subject || "");
  const status = escapeHtml(data.status || "");
  const link = `${PORTAL_URL}/ticket/${data.ticket_id || ""}`;
  const tech = escapeHtml(data.technician_name || "");
  const priority = escapeHtml(data.priority || "");
  const machine = escapeHtml(data.machine || "");
  const laborH = data.labor_hours;
  const partsUsed = escapeHtml(data.parts_used || "");
  const solution = escapeHtml(data.solution || "");
  const cause = escapeHtml(data.cause || "");
  const clientName = escapeHtml(data.client_name || "");
  const clientAddress = escapeHtml(data.client_address || "");
  const machineLocation = escapeHtml(data.machine_location || "");
  const openedAt = escapeHtml(data.opened_at_fmt || "");
  const scheduledAt = escapeHtml(data.scheduled_at_fmt || "");
  const resolvedAt = escapeHtml(data.resolved_at_fmt || "");
  const slaResponseFmt = escapeHtml(data.sla_response_fmt || "");
  const slaResolutionFmt = escapeHtml(data.sla_resolution_fmt || "");
  const slaResponseHours = data.sla_response_hours;
  const slaResolutionHours = data.sla_resolution_hours;
  const ticketType = escapeHtml(data.ticket_type || "");
  const description = escapeHtml(data.description || "");
  const contractLabel = escapeHtml(data.contract_label || "");
  const billingLabel = escapeHtml(data.billing_label || "");
  const isUnderContract = !!data.is_under_contract;
  const carnetHours = data.carnet_hours_used;

  const infoTable = (rows: string[]) => rows.length ? `
    <table style="width:100%;font-size:14px;margin:8px 0 16px;">
      ${rows.join("")}
    </table>` : "";

  const row = (label: string, value: string) =>
    value ? `<tr><td style="padding:5px 0;color:#6b7280;width:160px;">${label}</td><td style="padding:5px 0;font-weight:600;color:#1f2937;">${value}</td></tr>` : "";

  switch (name) {
    case "ticket-opened": {
      const body = `
        <p style="margin:0 0 14px;">Buongiorno${clientName ? ` <strong>${clientName}</strong>` : ''},</p>
        <p style="margin:0 0 14px;">abbiamo ricevuto la sua richiesta di assistenza ed è stata presa in carico dal nostro team.</p>
        <div style="background:#fff;border-left:4px solid #004A93;padding:12px 16px;border-radius:0 8px 8px 0;margin:14px 0;">
          <div style="font-size:12px;color:#6b7280;text-transform:uppercase;font-weight:600;">Ticket</div>
          <div style="font-size:16px;font-weight:700;color:#004A93;">N. ${tn}</div>
          <div style="font-size:14px;margin-top:4px;">${subj}</div>
          ${description ? `<div style="font-size:13px;color:#475569;margin-top:6px;">${description}</div>` : ''}
        </div>
        ${infoTable([
          row("Aperto il", openedAt),
          row("Appuntamento", scheduledAt),
          row("Tipologia", ticketType),
          row("Priorità", priority),
          row("Tecnico assegnato", tech),
          row("Prodotto", machine),
          row("Ubicazione", machineLocation),
          row("Sede cliente", clientAddress),
          row("Contratto", contractLabel),
          row("SLA · Tempo di risposta", slaResponseFmt || (slaResponseHours ? `entro ${slaResponseHours}h` : "")),
          row("SLA · Tempo di risoluzione", slaResolutionFmt || (slaResolutionHours ? `entro ${slaResolutionHours}h` : "")),
        ])}
        <p style="margin:14px 0 0;font-size:13px;color:#475569;">La aggiorneremo non appena un tecnico verrà assegnato.</p>`;
      return { subject: `Ticket ${tn} aperto: ${subj}`,
        html: renderEmail({ title: "Ticket Aperto", preheader: `Richiesta ${tn} ricevuta`, bodyHtml: body, ctaUrl: link, ctaLabel: "Visualizza nel Portale" }) };
    }
    case "ticket-assigned": {
      const body = `
        <p style="margin:0 0 14px;">Buongiorno${clientName ? ` <strong>${clientName}</strong>` : ''},</p>
        <p style="margin:0 0 14px;">il suo ticket è stato assegnato a un nostro tecnico che la contatterà a breve.</p>
        <div style="background:#fff;border-left:4px solid #004A93;padding:12px 16px;border-radius:0 8px 8px 0;margin:14px 0;">
          <div style="font-size:12px;color:#6b7280;text-transform:uppercase;font-weight:600;">Ticket</div>
          <div style="font-size:16px;font-weight:700;color:#004A93;">N. ${tn}</div>
          <div style="font-size:14px;margin-top:4px;">${subj}</div>
        </div>
        ${infoTable([
          row("Tecnico assegnato", tech),
          row("Pianificato per", scheduledAt),
          row("Priorità", priority),
          row("Prodotto", machine),
          row("Ubicazione", machineLocation),
          row("Contratto", contractLabel),
        ])}`;
      return { subject: `Ticket ${tn} assegnato${tech ? ` a ${tech}` : ''}`,
        html: renderEmail({ title: "Tecnico Assegnato", preheader: `${tech || 'Tecnico'} prenderà in carico il ticket ${tn}`, bodyHtml: body, ctaUrl: link, ctaLabel: "Visualizza nel Portale" }) };
    }
    case "ticket-resolved": {
      const totalCost = data.total_cost;
      const summaryRows = [
        row("Cliente", clientName),
        row("Prodotto", machine),
        row("Ubicazione", machineLocation),
        row("Tecnico", tech),
        row("Risolto il", resolvedAt),
        laborH ? row("Ore lavoro", `${laborH} h`) : "",
        partsUsed ? row("Ricambi utilizzati", partsUsed) : "",
        row("Tipologia fatturazione", billingLabel),
        isUnderContract && carnetHours ? row("Ore scalate dal carnet", `${carnetHours} h`) : "",
        // Mostra il costo SOLO se non è coperto da contratto
        !isUnderContract && totalCost ? row("Costo totale", `€ ${Number(totalCost).toFixed(2)}`) : "",
      ].filter(Boolean);

      const body = `
        <p style="margin:0 0 14px;">Buongiorno${clientName ? ` <strong>${clientName}</strong>` : ''},</p>
        <p style="margin:0 0 14px;">le confermiamo che il suo ticket è stato chiuso con successo. ${data.report_url ? "Trova in allegato il rapportino firmato dell'intervento." : "Riceverà a breve il rapportino dell'intervento."}</p>
        <div style="background:#fff;border-left:4px solid #16a34a;padding:12px 16px;border-radius:0 8px 8px 0;margin:14px 0;">
          <div style="font-size:12px;color:#16a34a;text-transform:uppercase;font-weight:600;">Ticket Risolto</div>
          <div style="font-size:16px;font-weight:700;color:#004A93;">N. ${tn}</div>
          <div style="font-size:14px;margin-top:4px;">${subj}</div>
        </div>
        ${cause ? `<div style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin:10px 0;"><div style="font-weight:600;color:#004A93;font-size:12px;text-transform:uppercase;margin-bottom:4px;">🔍 Causa</div><div style="font-size:14px;">${cause}</div></div>` : ''}
        ${solution ? `<div style="background:#ecfdf5;border:1px solid #d1fae5;border-radius:8px;padding:12px 16px;margin:10px 0;"><div style="font-weight:600;color:#047857;font-size:12px;text-transform:uppercase;margin-bottom:4px;">✅ Soluzione</div><div style="font-size:14px;">${solution}</div></div>` : ''}
        ${infoTable(summaryRows)}
        ${isUnderContract ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:10px 14px;margin:10px 0;font-size:13px;color:#1e40af;">ℹ️ Intervento <strong>coperto dal contratto${contractLabel ? ` ${contractLabel}` : ''}</strong>. Nessun importo a suo carico.</div>` : ''}
        <p style="margin:18px 0 0;font-size:14px;font-weight:600;color:#004A93;">Grazie per averci scelto.</p>`;
      return { subject: `Ticket ${tn} risolto`,
        html: renderEmail({ title: "Intervento Completato", preheader: `Rapportino ticket ${tn} disponibile`, bodyHtml: body, ctaUrl: link, ctaLabel: "Visualizza nel Portale", accentColor: "#16a34a" }) };
    }
    default:
      return { subject: `Aggiornamento ticket ${tn}`,
        html: renderEmail({ title: "Aggiornamento Ticket", bodyHtml: `<p>${subj}</p>`, ctaUrl: link, ctaLabel: "Apri Portale" }) };
  }
}

async function sendEmail(to: string, subject: string, html: string, attachments?: any[]) {
  const payload: any = { from: FROM, to: [to], subject, html };
  if (attachments?.length) payload.attachments = attachments;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
  return r.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const body = await req.json().catch(() => ({}));

  // Test mode: invia un'email di prova per ogni template al destinatario indicato
  if (body.test && body.to) {
    const templates = ["ticket-opened", "ticket-assigned", "ticket-resolved"];
    const sent: any[] = [];
    for (const t of templates) {
      const { subject, html } = renderTemplate(t, {
        ticket_number: "TEST-0001/26",
        subject: "Email di test pipeline notifiche cliente",
        status: "aperto",
        ticket_id: "test",
        client_name: "CN Solution Test",
        ticket_type: "assistenza",
        priority: "media",
        opened_at_fmt: fmtDate(new Date().toISOString()),
        scheduled_at_fmt: fmtDate(new Date(Date.now()+86400000).toISOString()),
        technician_name: "Mario Rossi",
        machine: "HP LaserJet M404 S/N CNB1234567",
        machine_location: "Ufficio Amministrazione - Piano 1",
        client_address: "Via Roma 10, Milano (MI)",
        contract_label: "GC0001/26 (full_service)",
        is_under_contract: true,
        billing_label: "In contratto · GC0001/26 (full_service)",
        sla_response_hours: 4,
        sla_resolution_hours: 8,
        sla_response_fmt: `entro ${fmtDate(new Date(Date.now()+4*3600000).toISOString())}`,
        sla_resolution_fmt: `entro ${fmtDate(new Date(Date.now()+8*3600000).toISOString())}`,
      });
      try {
        const r = await sendEmail(body.to, `[TEST] ${subject}`, html);
        sent.push({ template: t, ok: true, id: r?.id });
      } catch (e: any) {
        sent.push({ template: t, ok: false, error: String(e.message || e) });
      }
    }
    return new Response(JSON.stringify({ test: true, to: body.to, sent }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const batch = body.batch || 20;

  const { data: jobs } = await supabase.from("client_notifications_queue")
    .select("*").eq("status", "pending").lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at").limit(batch);

  const results: any[] = [];
  for (const j of jobs || []) {
    try {
      if (!j.recipient_email) {
        await supabase.from("client_notifications_queue").update({
          status: "skipped", last_error: "no_email", attempts: j.attempts + 1,
        }).eq("id", j.id);
        continue;
      }

      // Enrich template data from tickets table
      const tplData: any = { ...(j.template_data || {}), ticket_id: j.related_ticket_id };
      let attachments: any[] | undefined;
      if (j.related_ticket_id) {
        const { data: t } = await supabase
          .from("tickets")
          .select(`
            ticket_number, subject, description, ticket_type, priority, status,
            labor_hours, parts_used, labor_cost, parts_cost, travel_cost,
            suggested_cause, suggested_solution, carnet_hours_used,
            created_at, scheduled_date, scheduled_time, resolved_at, contract_id, client_id,
            sla_response_due_at, sla_due_at,
            assignee:employees!tickets_assigned_to_fkey(first_name,last_name),
            machines(brand,model,serial_number),
            client:clients!tickets_client_id_fkey(company_name,legal_address,city,province),
            contract:contracts!tickets_contract_id_fkey(contract_number,contract_type,sla_critical_hours,sla_medium_hours,sla_low_hours)
          `).eq("id", j.related_ticket_id).maybeSingle();
        if (t) {
          tplData.ticket_number ||= t.ticket_number;
          tplData.subject ||= t.subject;
          tplData.description = t.description;
          tplData.ticket_type = t.ticket_type;
          tplData.priority = t.priority;
          tplData.status = t.status;
          tplData.opened_at_fmt = fmtDate(t.created_at);
          tplData.scheduled_at_fmt = t.scheduled_date
            ? `${new Date(t.scheduled_date).toLocaleDateString("it-IT")}${t.scheduled_time ? ' ' + String(t.scheduled_time).slice(0,5) : ''}`
            : '';
          tplData.resolved_at_fmt = fmtDate(t.resolved_at);
          tplData.carnet_hours_used = t.carnet_hours_used;
          if (t.assignee) {
            tplData.technician_name = `${t.assignee.first_name || ''} ${t.assignee.last_name || ''}`.trim();
          }
          if (t.machines) {
            tplData.machine = [t.machines.brand, t.machines.model, t.machines.serial_number ? `S/N ${t.machines.serial_number}` : '']
              .filter(Boolean).join(' ');
          }
          if (t.client) {
            tplData.client_name = t.client.company_name;
            tplData.client_address = [t.client.legal_address, t.client.city, t.client.province ? `(${t.client.province})` : '']
              .filter(Boolean).join(' ');
          }
          // Determina copertura contratto e label
          const contractCovered = ["full_service", "noleggio", "manutenzione"];
          const carnetTypes = ["carnet_ore"];
          const ctype = t.contract?.contract_type || '';
          const cnum = t.contract?.contract_number || '';
          tplData.is_under_contract = contractCovered.includes(ctype) || (carnetTypes.includes(ctype) && (t.carnet_hours_used || 0) > 0);
          if (ctype) {
            tplData.contract_label = cnum ? `${cnum} (${ctype})` : ctype;
            tplData.billing_label = contractCovered.includes(ctype)
              ? `In contratto · ${tplData.contract_label}`
              : carnetTypes.includes(ctype)
                ? `Carnet ore · ${tplData.contract_label}`
                : `A pagamento`;
          } else {
            tplData.billing_label = `A pagamento`;
          }
          tplData.labor_hours = t.labor_hours;
          tplData.parts_used = t.parts_used;
          tplData.cause = t.suggested_cause;
          tplData.solution = t.suggested_solution;
          tplData.total_cost = (t.labor_cost || 0) + (t.parts_cost || 0) + (t.travel_cost || 0);

          // SLA: tempo di risposta e risoluzione
          const prio = (t.priority || '').toLowerCase();
          let slaHours: number | null = null;
          if (t.contract) {
            if (prio === 'critical' || prio === 'alta' || prio === 'high') slaHours = t.contract.sla_critical_hours ?? null;
            else if (prio === 'medium' || prio === 'media') slaHours = t.contract.sla_medium_hours ?? null;
            else if (prio === 'low' || prio === 'bassa') slaHours = t.contract.sla_low_hours ?? null;
            else slaHours = t.contract.sla_medium_hours ?? null;
          }
          if (slaHours != null) tplData.sla_resolution_hours = slaHours;
          if (t.sla_response_due_at) tplData.sla_response_fmt = `entro ${fmtDate(t.sla_response_due_at)}`;
          if (t.sla_due_at) tplData.sla_resolution_fmt = `entro ${fmtDate(t.sla_due_at)}`;
        }

        // Attach signed PDF for resolved
        if (j.template_name === "ticket-resolved") {
          const { data: sig } = await supabase
            .from("ticket_report_signatures")
            .select("signed_pdf_url")
            .eq("ticket_id", j.related_ticket_id)
            .not("signed_pdf_url", "is", null)
            .order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (sig?.signed_pdf_url) {
            tplData.report_url = sig.signed_pdf_url;
            const att = await attachPdfFromUrl(sig.signed_pdf_url, `Rapportino_${tplData.ticket_number || j.related_ticket_id}.pdf`);
            if (att) attachments = [att];
          }
        }
      }

      const { subject, html } = renderTemplate(j.template_name, tplData);
      await logEmail({ supabase, template_name: j.template_name, recipient_email: j.recipient_email, status: "pending", function_name: "dispatch-client-notifications", related_ticket_id: j.related_ticket_id, metadata: { jobId: j.id } });
      const sendRes = await sendEmail(j.recipient_email, subject, html, attachments);
      await logEmail({ supabase, template_name: j.template_name, recipient_email: j.recipient_email, status: "sent", function_name: "dispatch-client-notifications", related_ticket_id: j.related_ticket_id, message_id: sendRes?.id, metadata: { jobId: j.id, hasAttachment: !!attachments } });
      await supabase.from("client_notifications_queue").update({
        status: "sent", sent_at: new Date().toISOString(), attempts: j.attempts + 1,
      }).eq("id", j.id);
      results.push({ id: j.id, ok: true });
    } catch (e: any) {
      await logEmail({ supabase, template_name: j.template_name, recipient_email: j.recipient_email, status: j.attempts + 1 >= 3 ? "dlq" : "failed", function_name: "dispatch-client-notifications", related_ticket_id: j.related_ticket_id, error_message: String(e.message || e), metadata: { jobId: j.id, attempts: j.attempts + 1 } });
      const attempts = j.attempts + 1;
      await supabase.from("client_notifications_queue").update({
        status: attempts >= 3 ? "failed" : "pending",
        last_error: String(e.message || e),
        attempts,
        scheduled_at: new Date(Date.now() + 60000 * attempts).toISOString(),
      }).eq("id", j.id);
      results.push({ id: j.id, error: String(e.message || e) });
    }
  }
  return new Response(JSON.stringify({ processed: results.length, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
