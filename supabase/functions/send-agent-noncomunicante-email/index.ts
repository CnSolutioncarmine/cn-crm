import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DeviceInfo {
  hostname: string;
  last_heartbeat: string;
  days_offline: number;
  agent_instance_id?: string;
}

interface ReqBody {
  to: string;
  client_name?: string;
  client_id?: string;
  company_id?: string;
  related_alert_id?: string;
  total_devices: number;
  days_limit: number;
  devices: DeviceInfo[];
}

const FROM = "CN Solution <no-reply@cnsolution.it>";
const SUPPORT_EMAIL = "assistenza@cnsolution.it";
const SUPPORT_PHONE = "08118590551";
const PORTAL_URL = "https://crm.cnsolution.it/cliente/auth";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "no_api_key" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body: ReqBody = await req.json();
    const { to, client_name, total_devices, days_limit, devices } = body;
    if (!to || !devices?.length) {
      return new Response(JSON.stringify({ success: false, error: "Missing data" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fmt = (iso: string) => {
      try { return new Date(iso).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }); }
      catch { return iso; }
    };

    const devicesRows = devices
      .map(d => `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #eee;font-family:monospace;font-size:13px">${d.hostname}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #eee;font-size:13px">${fmt(d.last_heartbeat)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #eee;text-align:right;font-weight:bold;color:#b91c1c;font-size:13px">${d.days_offline} gg</td>
        </tr>`).join("");

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Arial,Helvetica,sans-serif;background:#f5f5f5;margin:0;padding:20px;color:#333;line-height:1.6">
  <div style="max-width:680px;margin:0 auto;background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.06)">
    <div style="background:linear-gradient(135deg,#004A93,#0066c2);color:#fff;padding:24px 28px">
      <h1 style="margin:0;font-size:20px">⚠️ Dispositivi non comunicanti</h1>
      <p style="margin:4px 0 0;font-size:13px;opacity:.9">Sistema di monitoraggio CN Solution</p>
    </div>
    <div style="padding:24px 28px;font-size:14px">
      <p>Gentile Cliente${client_name ? ` <strong>${client_name}</strong>` : ""},</p>
      <p>da una verifica effettuata dal nostro sistema di monitoraggio abbiamo riscontrato che il Suo PC non comunica correttamente ed esistono <strong>${total_devices} dispositivi</strong> non contattati da almeno <strong>${days_limit} giorni</strong>:</p>

      <table style="width:100%;border-collapse:collapse;margin:16px 0;background:#fafafa;border-radius:6px;overflow:hidden">
        <thead>
          <tr style="background:#004A93;color:#fff">
            <th style="padding:10px;text-align:left;font-size:12px">Dispositivo</th>
            <th style="padding:10px;text-align:left;font-size:12px">Ultima comunicazione</th>
            <th style="padding:10px;text-align:right;font-size:12px">Offline da</th>
          </tr>
        </thead>
        <tbody>${devicesRows}</tbody>
      </table>

      <p>Ciò potrebbe essere dovuto a una recente formattazione, alla rimozione dell'agent di monitoraggio oppure a un aggiornamento del sistema, od a cambianti soppraggiunti nella vostra rete interna o a seguito di un cambio gestore.</p>

      <p>Questa interruzione di comunicazione ci impedisce la ricezione automatica degli alert relativi all'esaurimento dei toner, limitando la nostra possibilità di offrirLe un servizio tempestivo ed efficace.</p>

      <p><strong>Per poterLa assistere al meglio, La invitiamo cortesemente a:</strong></p>
      <ul style="padding-left:20px">
        <li>Inviare una e-mail all'indirizzo <a href="mailto:${SUPPORT_EMAIL}" style="color:#004A93"><strong>${SUPPORT_EMAIL}</strong></a> oppure contattarci telefonicamente al numero <strong>${SUPPORT_PHONE}</strong></li>
        <li>Comunicare lo stato attuale dei consumabili della stampante, indicando la ragione sociale della Sua azienda con la matricola ed il modello stampante multifunzione.</li>
        <li>In alternativa può aprire una richiesta di assistenza direttamente dal nostro <a href="${PORTAL_URL}" style="color:#004A93"><strong>Portale Clienti</strong></a>.</li>
      </ul>

      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px 20px;margin:18px 0;text-align:center">
        <p style="margin:0 0 10px;font-size:13px;color:#1e3a8a"><strong>🌐 Portale di Assistenza CN Solution</strong></p>
        <p style="margin:0 0 12px;font-size:12px;color:#475569">Apri ticket, monitora i tuoi dispositivi e consulta lo storico interventi</p>
        <a href="${PORTAL_URL}" style="display:inline-block;background:#004A93;color:#fff;text-decoration:none;padding:10px 22px;border-radius:6px;font-size:13px;font-weight:bold">Accedi al Portale →</a>
      </div>

      <p>Il tutto per verificare e ripristinare le condizioni necessarie affinché il sistema torni a comunicare correttamente con i nostri server.</p>

      <div style="background:#fff7ed;border-left:4px solid #ea580c;padding:12px 16px;margin:16px 0;border-radius:4px;font-size:13px">
        La informiamo inoltre che, qualora si ripresentasse nuovamente questo tipo di problema e fosse necessario di nuovo un nostro intervento per il ripristino del servizio, sarà applicato un costo di <strong>€5,00 + IVA</strong>.
      </div>

      <p>La preghiamo di verificare ed attuare le necessarie azioni correttive per permetterci di continuare ad erogare in modo efficace il servizio di fornitura proattiva dei consumabili.</p>

      <p>Restiamo a disposizione per ogni ulteriore chiarimento e La ringraziamo per la collaborazione.</p>

      <p style="margin-top:24px">Grazie<br><strong>CN SOLUTION SRL</strong><br>Il team di supporto</p>
    </div>
    <div style="background:#f5f5f5;padding:12px 28px;font-size:11px;color:#777;text-align:center">
      Email automatica generata dal sistema di monitoraggio. Non rispondere a questa email.
    </div>
  </div>
</body></html>`;

    const resend = new Resend(apiKey);
    const subject = `⚠️ ${total_devices} dispositivi non comunicano da ${days_limit}+ giorni`;
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [to],
      subject,
      html,
      replyTo: SUPPORT_EMAIL,
    });

    if (error) throw error;

    // Log communication to client_email_communications
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (supabaseUrl && serviceKey) {
        const admin = createClient(supabaseUrl, serviceKey);
        await admin.from("client_email_communications").insert({
          company_id: body.company_id ?? null,
          client_id: body.client_id ?? null,
          recipient_email: to,
          subject,
          email_type: "agent_noncomunicante",
          status: "sent",
          provider_message_id: data?.id ?? null,
          related_alert_id: body.related_alert_id ?? null,
          related_agent_instance_ids: devices.map(d => d.agent_instance_id).filter(Boolean) as string[],
          details: {
            client_name: client_name ?? null,
            total_devices,
            days_limit,
            devices,
          },
        });
      }
    } catch (logErr) {
      console.error("Failed to log email communication:", logErr);
    }

    return new Response(JSON.stringify({ success: true, id: data?.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("send-agent-noncomunicante-email error:", err);

    // Best-effort error log
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      const bodyAny = (await req.clone().json().catch(() => ({}))) as Partial<ReqBody>;
      if (supabaseUrl && serviceKey && bodyAny?.to) {
        const admin = createClient(supabaseUrl, serviceKey);
        await admin.from("client_email_communications").insert({
          company_id: bodyAny.company_id ?? null,
          client_id: bodyAny.client_id ?? null,
          recipient_email: bodyAny.to,
          subject: `⚠️ Dispositivi non comunicanti (errore invio)`,
          email_type: "agent_noncomunicante",
          status: "failed",
          error_message: String((err as Error).message || err),
          related_alert_id: bodyAny.related_alert_id ?? null,
        });
      }
    } catch {}

    return new Response(JSON.stringify({ success: false, error: String((err as Error).message || err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
