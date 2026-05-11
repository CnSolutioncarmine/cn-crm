import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { renderEmail, EMAIL_FROM, PORTAL_URL } from "../_shared/email-template.ts";
import { logEmail } from "../_shared/log-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TEST_TO = "carmine.zincone@cnsolution.it";

async function send(subject: string, html: string, template: string, supabase: any) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
    body: JSON.stringify({ from: EMAIL_FROM, to: [TEST_TO], subject: `[TEST] ${subject}`, html }),
  });
  const data = await r.json().catch(() => ({}));
  await logEmail({
    supabase, template_name: template, recipient_email: TEST_TO,
    status: r.ok ? "sent" : "failed",
    message_id: data?.id || `test-${template}-${Date.now()}`,
    error_message: r.ok ? null : (data?.message || `HTTP ${r.status}`),
    function_name: "test-assistance-emails",
    metadata: { test: true },
  });
  return { template, ok: r.ok, id: data?.id, error: r.ok ? null : data };
}

function infoRow(l: string, v: string) {
  return `<tr><td style="padding:5px 0;color:#6b7280;width:160px;">${l}</td><td style="padding:5px 0;font-weight:600;color:#1f2937;">${v}</td></tr>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const tn = "TEST-001/2026";
  const tech = "Mario Rossi";
  const link = `${PORTAL_URL}/ticket/test-uuid`;
  const clientName = "Studio Bianchi S.r.l.";
  const clientAddress = "Via Roma 12, Napoli (NA)";
  const machineFull = "Konica Minolta C458 S/N A1B2C3D4";
  const results: any[] = [];

  // 1) ticket-opened
  results.push(await send(
    `Ticket ${tn} aperto: Stampante non stampa`,
    renderEmail({
      title: "Ticket Aperto",
      preheader: `Richiesta ${tn} ricevuta`,
      bodyHtml: `<p>Buongiorno <strong>${clientName}</strong>,</p>
        <p>abbiamo ricevuto la sua richiesta di assistenza ed è stata presa in carico.</p>
        <div style="background:#fff;border-left:4px solid #004A93;padding:12px 16px;border-radius:0 8px 8px 0;margin:14px 0;">
          <div style="font-size:12px;color:#6b7280;text-transform:uppercase;font-weight:600;">Ticket</div>
          <div style="font-size:16px;font-weight:700;color:#004A93;">N. ${tn}</div>
          <div style="font-size:14px;margin-top:4px;">Stampante non stampa</div>
          <div style="font-size:13px;color:#475569;margin-top:6px;">La stampante segnala errore C-1234 e non avvia la stampa.</div>
        </div>
        <table style="width:100%;font-size:14px;">
          ${infoRow("Aperto il", "03/05/2026 09:12")}
          ${infoRow("Tipologia", "Assistenza tecnica")}
          ${infoRow("Priorità", "Alta")}
          ${infoRow("Prodotto", machineFull)}
          ${infoRow("Sede cliente", clientAddress)}
          ${infoRow("Contratto", "MS00045/26 (full_service)")}
        </table>`,
      ctaUrl: link, ctaLabel: "Visualizza nel Portale",
    }),
    "ticket-opened", supabase,
  ));

  // 2) ticket-assigned
  results.push(await send(
    `Ticket ${tn} assegnato a ${tech}`,
    renderEmail({
      title: "Tecnico Assegnato",
      preheader: `${tech} prenderà in carico il ticket ${tn}`,
      bodyHtml: `<p>Buongiorno <strong>${clientName}</strong>,</p>
        <p>il suo ticket è stato assegnato a un nostro tecnico che la contatterà a breve.</p>
        <table style="width:100%;font-size:14px;">
          ${infoRow("Tecnico", tech)}
          ${infoRow("Telefono tecnico", "+39 333 1234567")}
          ${infoRow("Pianificato per", "03/05/2026 14:30")}
          ${infoRow("Priorità", "Alta")}
          ${infoRow("Prodotto", machineFull)}
          ${infoRow("Contratto", "MS00045/26 (full_service)")}
        </table>`,
      ctaUrl: link, ctaLabel: "Visualizza nel Portale",
    }),
    "ticket-assigned", supabase,
  ));

  // 3) ticket-resolved (IN CONTRATTO — nessun importo)
  results.push(await send(
    `Ticket ${tn} risolto (in contratto)`,
    renderEmail({
      title: "Intervento Concluso",
      preheader: `Riepilogo intervento ticket ${tn} - in contratto`,
      bodyHtml: `<p>Buongiorno <strong>${clientName}</strong>,</p>
        <p>le confermiamo che il suo ticket è stato chiuso con successo.</p>
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;margin:10px 0;">
          <div style="font-weight:600;color:#004A93;font-size:12px;text-transform:uppercase;margin-bottom:4px;">🔍 Causa</div>
          <div style="font-size:14px;">Toner esaurito e fusore in errore.</div>
        </div>
        <div style="background:#ecfdf5;border:1px solid #d1fae5;border-radius:8px;padding:12px 16px;margin:10px 0;">
          <div style="font-weight:600;color:#047857;font-size:12px;text-transform:uppercase;margin-bottom:4px;">✅ Soluzione</div>
          <div style="font-size:14px;">Sostituito toner e ripristinata configurazione di rete.</div>
        </div>
        <table style="width:100%;font-size:14px;">
          ${infoRow("Cliente", clientName)}
          ${infoRow("Prodotto", machineFull)}
          ${infoRow("Tecnico", tech)}
          ${infoRow("Risolto il", "03/05/2026 16:45")}
          ${infoRow("Ore lavoro", "1.5 h")}
          ${infoRow("Ricambi utilizzati", "Toner nero, Tamburo")}
          ${infoRow("Tipologia fatturazione", "In contratto · MS00045/26 (full_service)")}
        </table>
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:10px 14px;margin:10px 0;font-size:13px;color:#1e40af;">
          ℹ️ Intervento <strong>coperto dal contratto MS00045/26</strong>. Nessun importo a suo carico.
        </div>`,
      ctaUrl: link, ctaLabel: "Scarica Rapportino",
      accentColor: "#16a34a",
    }),
    "ticket-resolved-incontratto", supabase,
  ));

  // 3b) ticket-resolved (A PAGAMENTO — mostra importo)
  results.push(await send(
    `Ticket ${tn} risolto (a pagamento)`,
    renderEmail({
      title: "Intervento Concluso",
      preheader: `Riepilogo intervento ticket ${tn}`,
      bodyHtml: `<p>Buongiorno <strong>${clientName}</strong>,</p>
        <p>le confermiamo che il suo ticket è stato chiuso con successo.</p>
        <div style="background:#ecfdf5;border:1px solid #d1fae5;border-radius:8px;padding:12px 16px;margin:10px 0;">
          <div style="font-weight:600;color:#047857;font-size:12px;text-transform:uppercase;margin-bottom:4px;">✅ Soluzione</div>
          <div style="font-size:14px;">Sostituita scheda di rete difettosa.</div>
        </div>
        <table style="width:100%;font-size:14px;">
          ${infoRow("Cliente", clientName)}
          ${infoRow("Prodotto", machineFull)}
          ${infoRow("Tecnico", tech)}
          ${infoRow("Risolto il", "03/05/2026 16:45")}
          ${infoRow("Ore lavoro", "1.5 h")}
          ${infoRow("Ricambi utilizzati", "Scheda di rete")}
          ${infoRow("Tipologia fatturazione", "A pagamento")}
          ${infoRow("Costo totale", "€ 145.00")}
        </table>`,
      ctaUrl: link, ctaLabel: "Scarica Rapportino",
      accentColor: "#16a34a",
    }),
    "ticket-resolved-pagamento", supabase,
  ));

  // 4) send-ticket-notification (generica)
  results.push(await send(
    `Aggiornamento Ticket ${tn}`,
    renderEmail({
      title: "Aggiornamento Ticket",
      bodyHtml: `<p>Notifica generica relativa al ticket <strong>${tn}</strong>.</p>
        <p>Il tecnico ha aggiornato lo stato dell'intervento.</p>`,
      ctaUrl: link, ctaLabel: "Apri Ticket",
    }),
    "ticket-notification", supabase,
  ));

  // 5) send-report-email (rapportino al cliente con OTP firma)
  results.push(await send(
    `Rapportino Intervento ${tn} - OTP firma`,
    renderEmail({
      title: "Rapportino di Intervento",
      preheader: "Firma il rapportino con il codice OTP",
      bodyHtml: `<p>In allegato (esempio test) il rapportino dell'intervento del ticket <strong>${tn}</strong>.</p>
        <p>Per firmare digitalmente, utilizzi il codice OTP qui sotto:</p>
        <div style="text-align:center;margin:18px 0;">
          <div style="display:inline-block;background:#eff6ff;border:2px solid #2563eb;border-radius:10px;padding:18px 36px;">
            <span style="font-family:monospace;font-size:30px;font-weight:700;color:#2563eb;letter-spacing:6px;">428193</span>
          </div>
        </div>
        <p style="font-size:13px;color:#64748b;">Codice valido per 10 minuti.</p>`,
      ctaUrl: link, ctaLabel: "Firma il Rapportino",
    }),
    "report-email", supabase,
  ));

  // 6) send-report-otp (OTP firma rapportino - solo OTP)
  results.push(await send(
    `Codice firma rapportino: 428193 - ${tn}`,
    renderEmail({
      title: "Codice OTP Firma",
      preheader: `OTP firma rapportino ticket ${tn}`,
      bodyHtml: `<p>Codice OTP per firmare il rapportino del ticket <strong>${tn}</strong>:</p>
        <div style="text-align:center;margin:18px 0;">
          <div style="display:inline-block;background:#eff6ff;border:2px solid #2563eb;border-radius:10px;padding:18px 36px;">
            <span style="font-family:monospace;font-size:30px;font-weight:700;color:#2563eb;letter-spacing:6px;">428193</span>
          </div>
        </div>
        <p style="font-size:13px;color:#64748b;">Codice valido per 10 minuti. Comunicalo solo al tecnico autorizzato.</p>`,
    }),
    "report-otp", supabase,
  ));

  // 7) send-close-ticket-otp (OTP chiusura ticket)
  results.push(await send(
    `Codice chiusura ticket: 731205 - ${tn}`,
    renderEmail({
      title: "Codice Chiusura Ticket",
      preheader: `OTP chiusura ${tn}`,
      bodyHtml: `<p>È stato richiesto il codice di conferma per la chiusura del ticket <strong>${tn}</strong>.</p>
        <table style="width:100%;font-size:14px;">
          ${infoRow("Tecnico", tech)}${infoRow("Ore lavoro", "1.5 h")}
          ${infoRow("Fatturazione", "In contratto Full Service")}
        </table>
        <div style="text-align:center;margin:18px 0;">
          <div style="display:inline-block;background:#eff6ff;border:2px solid #2563eb;border-radius:10px;padding:18px 36px;">
            <span style="font-family:monospace;font-size:30px;font-weight:700;color:#2563eb;letter-spacing:6px;">731205</span>
          </div>
        </div>
        <p style="font-size:13px;color:#64748b;">Codice valido per 5 minuti.</p>`,
    }),
    "close-ticket-otp", supabase,
  ));

  // 8) send-missed-start-alert (alert tecnico in ritardo)
  results.push(await send(
    `⚠️ Ritardo intervento ticket ${tn}`,
    renderEmail({
      title: "Alert Ritardo Intervento",
      preheader: `Tecnico ${tech} non ha iniziato l'intervento`,
      bodyHtml: `<p>Il tecnico <strong>${tech}</strong> non ha ancora avviato l'intervento programmato.</p>
        <table style="width:100%;font-size:14px;">
          ${infoRow("Ticket", tn)}${infoRow("Tecnico", tech)}
          ${infoRow("Pianificato", "03/05/2026 09:00")}${infoRow("Ritardo", "30 minuti")}
        </table>
        <p style="color:#b91c1c;font-size:13px;">Contattare il tecnico per verificare la situazione.</p>`,
      ctaUrl: link, ctaLabel: "Apri Ticket", accentColor: "#b91c1c",
    }),
    "missed-start-alert", supabase,
  ));

  // 9) chat-email-alerts (notifica messaggi chat non letti)
  results.push(await send(
    `💬 3 nuovi messaggi non letti in chat`,
    renderEmail({
      title: "Nuovi Messaggi in Chat",
      preheader: "Hai 3 messaggi non letti",
      bodyHtml: `<p>Hai ricevuto 3 nuovi messaggi non letti su CN Chat:</p>
        <div style="background:#fff;border-radius:8px;padding:14px;margin:12px 0;border:1px solid #e5e7eb;">
          <div style="font-weight:600;color:#004A93;font-size:13px;">Mario Rossi · 09:42</div>
          <div style="font-size:14px;color:#374151;margin-top:4px;">Ciao, puoi controllare il ticket TEST-001?</div>
        </div>
        <div style="background:#fff;border-radius:8px;padding:14px;margin:12px 0;border:1px solid #e5e7eb;">
          <div style="font-weight:600;color:#004A93;font-size:13px;">Luca Bianchi · 09:45</div>
          <div style="font-size:14px;color:#374151;margin-top:4px;">Ho terminato l'intervento al cliente.</div>
        </div>
        <div style="background:#fff;border-radius:8px;padding:14px;margin:12px 0;border:1px solid #e5e7eb;">
          <div style="font-weight:600;color:#004A93;font-size:13px;">Sara Verdi · 09:50</div>
          <div style="font-size:14px;color:#374151;margin-top:4px;">Mi serve una mano sul C458.</div>
        </div>`,
      ctaUrl: "https://crm.cnsolution.it/chat", ctaLabel: "Apri Chat",
    }),
    "chat-alerts", supabase,
  ));

  return new Response(JSON.stringify({ ok: true, sent_to: TEST_TO, results }, null, 2), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});