import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface DeliveryEmailRequest {
  to: string;
  client_name?: string;
  device_brand?: string;
  device_model?: string;
  serial_number?: string;
  ubicazione?: string;
  supply_description?: string;
  part_number?: string;
  sede?: string;
  indirizzo?: string;
  citta?: string;
  cap?: string;
  provincia?: string;
}

const FROM = "CN Solution <no-reply@cnsolution.it>";
const WHATSAPP_PHONE = "081 18 499 499";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey) {
      console.log("RESEND_API_KEY not configured - skipping email");
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "no_api_key" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body: DeliveryEmailRequest = await req.json();
    const {
      to,
      client_name,
      device_brand = "",
      device_model = "",
      serial_number = "",
      ubicazione = "",
      supply_description = "",
      part_number = "",
      sede = "",
      indirizzo = "",
      citta = "",
      cap = "",
      provincia = "",
    } = body;

    if (!to) {
      return new Response(
        JSON.stringify({ success: false, error: "Email destinatario mancante" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const modello = `${device_brand} ${device_model}`.trim() || "—";

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  body{font-family:Arial,Helvetica,sans-serif;background:#f5f5f5;margin:0;padding:20px;color:#333;line-height:1.55}
  .wrap{max-width:640px;margin:0 auto;background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.06)}
  .head{background:linear-gradient(135deg,#004A93,#0066c2);color:#fff;padding:24px 28px}
  .head h1{margin:0;font-size:20px}
  .head p{margin:4px 0 0;font-size:13px;opacity:.9}
  .body{padding:24px 28px;font-size:14px}
  .box{background:#f0f6ff;border-left:4px solid #004A93;padding:12px 14px;margin:14px 0;border-radius:4px}
  .label{color:#666;font-size:12px;text-transform:uppercase;letter-spacing:.4px}
  .val{font-weight:600;color:#222}
  .cta{background:#fff8e1;border:1px solid #ffe082;padding:14px;border-radius:6px;margin:18px 0}
  .foot{background:#fafafa;padding:18px 28px;text-align:center;color:#666;font-size:12px;border-top:1px solid #eee}
</style>
</head>
<body>
  <div class="wrap">
    <div class="head">
      <h1>📦 Invio materiale di consumo</h1>
      <p>Notifica automatica spedizione</p>
    </div>
    <div class="body">
      <p>Gentile <strong>${client_name || "Cliente"}</strong>,</p>
      <p style="color:#777;font-size:13px"><em>Questo è un messaggio creato automaticamente dal sistema di gestione dei materiali di consumo. La preghiamo perciò di non rispondere.</em></p>

      <p>Le confermiamo che è in corso l'invio di un materiale di consumo per la Sua stampante:</p>

      <div class="box">
        <div><span class="label">Modello:</span> <span class="val">${modello}</span></div>
        <div style="margin-top:6px"><span class="label">Serial Number:</span> <span class="val">${serial_number || "—"}</span></div>
        <div style="margin-top:6px"><span class="label">Ubicazione:</span> <span class="val">${ubicazione || "—"}</span></div>
      </div>

      <p>Il materiale di consumo richiesto è:</p>
      <div class="box">
        <div><span class="label">Descrizione:</span> <span class="val">${supply_description || "—"}</span></div>
        <div style="margin-top:6px"><span class="label">Part Number:</span> <span class="val">${part_number || "—"}</span></div>
      </div>

      <p>L'ordine è stato regolarmente immesso nel nostro sistema.</p>
      <p>Sarà quindi nostra cura far pervenire il materiale richiesto al seguente indirizzo:</p>

      <div class="box">
        <div><span class="label">Sede:</span> <span class="val">${sede || "—"}</span></div>
        <div style="margin-top:6px"><span class="label">Indirizzo:</span> <span class="val">${indirizzo || "—"}</span></div>
        <div style="margin-top:6px"><span class="label">Città:</span> <span class="val">${citta || "—"}</span></div>
        <div style="margin-top:6px"><span class="label">CAP:</span> <span class="val">${cap || "—"}</span></div>
        <div style="margin-top:6px"><span class="label">Provincia:</span> <span class="val">${provincia || "—"}</span></div>
      </div>

      <div class="cta">
        <strong>Non sarà in ufficio?</strong><br>
        Possiamo programmare una consegna allo stesso indirizzo, o a Sua scelta, in giorno differente (sabato e festivi esclusi).<br><br>
        Se vuole ottimizzare il Suo tempo, chiami o invii un messaggio WhatsApp al numero <strong>${WHATSAPP_PHONE}</strong> per modificare l'indirizzo ed il giorno di consegna. In pochi minuti potrà ottenere la Sua consegna ideale. Ha tempo fino alle <strong>24:00 di oggi</strong>.
      </div>

      <p style="font-size:13px;color:#555">
        Il documento di consegna del materiale di consumo riporterà l'indicazione della stampante richiedente.<br>
        Vi preghiamo di accertarvi che il materiale di consumo venga installato esclusivamente sulla stampante richiedente, al fine di non generare malfunzionamenti nel sistema di controllo automatico del livello dei consumabili.
      </p>

      <p style="margin-top:20px">Distinti saluti,<br><strong>Il team CN Solution</strong></p>
    </div>
    <div class="foot">
      CN Solution · WhatsApp ${WHATSAPP_PHONE}<br>
      Email automatica — non rispondere a questo indirizzo
    </div>
  </div>
</body>
</html>`;

    const resend = new Resend(apiKey);
    const r = await resend.emails.send({
      from: FROM,
      to: [to],
      subject: `Spedizione materiale di consumo${serial_number ? ` — S/N ${serial_number}` : ""}`,
      html,
    });

    console.log("Delivery email sent:", r);
    return new Response(
      JSON.stringify({ success: true, id: (r as any)?.data?.id || (r as any)?.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e: any) {
    console.error("send-delivery-notification-email error:", e);
    return new Response(
      JSON.stringify({ success: false, error: e?.message || String(e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
