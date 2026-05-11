import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const FROM = "CN Solution <no-reply@cnsolution.it>";

interface DetectionPayload {
  delivery_id: string;
  serial_number: string | null;
  company_id: string | null;
  supply_key: string;
  supply_type: string;
  color: string | null;
  level_before: number;
  level_after: number;
  detected_at: string;
}

const COLOR_LABELS: Record<string, string> = {
  black: "Nero",
  cyan: "Ciano",
  magenta: "Magenta",
  yellow: "Giallo",
};

const TYPE_LABELS: Record<string, string> = {
  toner: "Toner",
  drum: "Tamburo",
  waste: "Vaschetta di recupero",
  fuser: "Fusore",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!apiKey) {
      console.log("RESEND_API_KEY non configurata - skip email");
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "no_api_key" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const payload: DetectionPayload = await req.json();
    if (!payload?.delivery_id) {
      return new Response(
        JSON.stringify({ success: false, error: "delivery_id mancante" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const admin = createClient(supabaseUrl, serviceKey);

    // Recupera consegna + dati arricchiti
    const { data: delivery } = await admin
      .from("agent_supply_deliveries")
      .select("id, supply_name, supply_type, device_brand, device_model, client_name, serial_number, ddt_number, ddt_date, created_by, created_at, installed_at")
      .eq("id", payload.delivery_id)
      .maybeSingle();

    if (!delivery) {
      return new Response(
        JSON.stringify({ success: false, error: "Consegna non trovata" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Ricava email destinatario: profilo dell'utente che ha creato la consegna
    let toEmail: string | null = null;
    let toName = "Operatore";
    if (delivery.created_by) {
      const { data: prof } = await admin
        .from("profiles")
        .select("email, full_name, first_name, last_name")
        .eq("id", delivery.created_by)
        .maybeSingle();
      if (prof?.email) {
        toEmail = prof.email;
        toName = prof.full_name || [prof.first_name, prof.last_name].filter(Boolean).join(" ") || prof.email;
      }
    }

    if (!toEmail) {
      console.log(`[InstallDetected] Nessuna email per consegna ${delivery.id} (created_by=${delivery.created_by})`);
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "no_recipient" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const colorLabel = payload.color ? (COLOR_LABELS[payload.color] || payload.color) : "—";
    const typeLabel = TYPE_LABELS[payload.supply_type] || payload.supply_type;
    const modello = `${delivery.device_brand || ""} ${delivery.device_model || ""}`.trim() || "—";
    const detectedDate = new Date(payload.detected_at).toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" });

    const subject = `✓ Installazione rilevata: ${modello} — ${typeLabel} ${colorLabel}`;

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<style>
  body{font-family:Arial,Helvetica,sans-serif;background:#f5f5f5;margin:0;padding:20px;color:#333;line-height:1.55}
  .wrap{max-width:640px;margin:0 auto;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.06)}
  .head{background:linear-gradient(135deg,#004A93,#0066c2);color:#fff;padding:24px 28px}
  .head h1{margin:0;font-size:20px}
  .head p{margin:4px 0 0;font-size:13px;opacity:.9}
  .body{padding:24px 28px;font-size:14px}
  .ok{background:#e8f5e9;border-left:4px solid #2e7d32;padding:14px;border-radius:4px;margin:14px 0;color:#1b5e20;font-weight:600}
  .box{background:#f0f6ff;border-left:4px solid #004A93;padding:12px 14px;margin:14px 0;border-radius:4px}
  .label{color:#666;font-size:12px;text-transform:uppercase;letter-spacing:.4px}
  .val{font-weight:600;color:#222}
  .levels{display:flex;gap:14px;margin:12px 0}
  .lev{flex:1;background:#fafafa;border:1px solid #eee;padding:10px;border-radius:6px;text-align:center}
  .lev .lbl{font-size:11px;color:#888;text-transform:uppercase}
  .lev .v{font-size:22px;font-weight:700;color:#004A93;margin-top:4px}
  .arrow{align-self:center;font-size:20px;color:#666}
  .foot{background:#fafafa;padding:18px 28px;text-align:center;color:#666;font-size:12px;border-top:1px solid #eee}
</style></head>
<body>
  <div class="wrap">
    <div class="head">
      <h1>✓ Installazione consumabile rilevata</h1>
      <p>Notifica automatica dal sistema MPS</p>
    </div>
    <div class="body">
      <p>Gentile <strong>${toName}</strong>,</p>
      <div class="ok">Il sistema ha rilevato automaticamente l'installazione del consumabile da te gestito.</div>

      <div class="box">
        <div><span class="label">Cliente:</span> <span class="val">${delivery.client_name || "—"}</span></div>
        <div style="margin-top:6px"><span class="label">Modello:</span> <span class="val">${modello}</span></div>
        <div style="margin-top:6px"><span class="label">Serial Number:</span> <span class="val">${delivery.serial_number || payload.serial_number || "—"}</span></div>
      </div>

      <div class="box">
        <div><span class="label">Materiale:</span> <span class="val">${delivery.supply_name || `${typeLabel} ${colorLabel}`}</span></div>
        <div style="margin-top:6px"><span class="label">Tipo:</span> <span class="val">${typeLabel} — ${colorLabel}</span></div>
        ${delivery.ddt_number ? `<div style="margin-top:6px"><span class="label">DDT:</span> <span class="val">${delivery.ddt_number}${delivery.ddt_date ? " del " + new Date(delivery.ddt_date).toLocaleDateString("it-IT") : ""}</span></div>` : ""}
      </div>

      <p style="margin-top:18px"><strong>Variazione livello rilevata:</strong></p>
      <div class="levels">
        <div class="lev"><div class="lbl">Prima</div><div class="v">${payload.level_before}%</div></div>
        <div class="arrow">→</div>
        <div class="lev"><div class="lbl">Dopo</div><div class="v">${payload.level_after}%</div></div>
      </div>

      <p style="font-size:13px;color:#555;margin-top:18px">
        Rilevazione automatica effettuata il <strong>${detectedDate}</strong>.<br>
        La consegna è stata marcata come <strong>installata</strong> nello storico.
      </p>

      <p style="margin-top:20px">Cordiali saluti,<br><strong>CN Solution — Sistema MPS</strong></p>
    </div>
    <div class="foot">
      CN Solution · Email automatica — non rispondere a questo indirizzo
    </div>
  </div>
</body>
</html>`;

    const resend = new Resend(apiKey);
    const r = await resend.emails.send({
      from: FROM,
      to: [toEmail],
      subject,
      html,
    });

    console.log(`[InstallDetected] Email inviata a ${toEmail} per delivery ${delivery.id}`);
    return new Response(
      JSON.stringify({ success: true, id: (r as any)?.data?.id || (r as any)?.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e: any) {
    console.error("send-installation-detected-email error:", e);
    return new Response(
      JSON.stringify({ success: false, error: e?.message || String(e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
