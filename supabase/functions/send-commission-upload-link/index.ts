import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ success: false, error: "Servizio email non configurato" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    const { commission_id, to_email, upload_link, ragione_sociale, commission_number } = await req.json();

    if (!to_email || !upload_link) {
      return new Response(
        JSON.stringify({ success: false, error: "Email destinatario e link obbligatori" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    const htmlBody = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;background:#ffffff;">
  <div style="max-width:600px;margin:0 auto;">
    <div style="background:linear-gradient(135deg,#003366,#004488);padding:24px 30px;text-align:left;">
      <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:bold;">CN SOLUTION S.R.L.</h1>
      <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;font-size:12px;">Viale della Resistenza 227 — 80145 Napoli (NA)</p>
    </div>
    <div style="padding:30px;">
      <h2 style="color:#003366;margin:0 0 15px;font-size:18px;">Richiesta Documenti</h2>
      <p style="color:#333;font-size:14px;line-height:1.6;">
        Gentile Cliente${ragione_sociale ? ` <strong>${ragione_sociale}</strong>` : ''},
      </p>
      <p style="color:#333;font-size:14px;line-height:1.6;">
        in riferimento alla commissione <strong>${commission_number || ''}</strong>, 
        La preghiamo di caricare i seguenti documenti tramite il link sottostante:
      </p>
      <ul style="color:#333;font-size:14px;line-height:1.8;">
        <li>Carta d'Identità</li>
        <li>Codice Fiscale</li>
        <li>Visura Camerale</li>
        <li>Eventuali altri documenti richiesti</li>
      </ul>
      <div style="text-align:center;margin:25px 0;">
        <a href="${upload_link}" style="background:#003366;color:#ffffff;padding:14px 32px;text-decoration:none;border-radius:8px;font-size:15px;font-weight:bold;display:inline-block;">
          Carica i Documenti
        </a>
      </div>
      <p style="color:#666;font-size:12px;line-height:1.5;margin-top:20px;">
        Il link è valido per 7 giorni. Se dovesse scadere, non esiti a contattarci per riceverne uno nuovo.
      </p>
      <p style="color:#333;font-size:14px;line-height:1.6;margin-top:20px;">
        Cordiali saluti,<br>
        <strong>CN Solution S.R.L.</strong>
      </p>
    </div>
    <div style="background:#f5f5f5;padding:20px 30px;border-top:1px solid #e0e0e0;">
      <p style="color:#666;font-size:11px;margin:0;line-height:1.5;">
        <strong>CN SOLUTION S.R.L.</strong> — P.IVA 10553711218<br>
        Viale della Resistenza 227, 80145 Napoli (NA)<br>
        Tel. +39 366 715 7421 — amministrazione@cnsolution.it<br>
        PEC: cnsolution@pec.it — www.cnsolution.it
      </p>
    </div>
  </div>
</body>
</html>`;

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "CN Solution <no-reply@cnsolution.it>",
        to: [to_email],
        subject: `Richiesta documenti — Commissione ${commission_number || ''} — CN Solution`,
        html: htmlBody,
      }),
    });

    const result = await emailResponse.json();

    if (!emailResponse.ok) {
      console.error("Resend error:", result);
      return new Response(
        JSON.stringify({ success: false, error: result.message || "Errore invio email" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    return new Response(
      JSON.stringify({ success: true, id: result.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
