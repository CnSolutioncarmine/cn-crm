import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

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

    const { to_email, sign_link, ragione_sociale, commission_number, agent_name, commission_summary } = await req.json();

    if (!to_email || !sign_link) {
      return new Response(
        JSON.stringify({ success: false, error: "Parametri mancanti" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    const agentBlock = agent_name
      ? `<p style="color:#333;font-size:14px;line-height:1.6;">Referente commerciale: <strong>${agent_name}</strong></p>`
      : "";

    const summaryBlock = commission_summary
      ? `<p style="color:#333;font-size:14px;line-height:1.6;">Oggetto: <strong>${commission_summary}</strong></p>`
      : "";

    const htmlBody = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;background:#f5f5f5;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;">
    <div style="background:linear-gradient(135deg,#003366,#004488);padding:24px 30px;text-align:left;">
      <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:bold;">CN SOLUTION S.R.L.</h1>
      <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;font-size:12px;">Portale Firma Digitale Commissione</p>
    </div>
    <div style="padding:30px;">
      <h2 style="color:#003366;margin:0 0 15px;font-size:18px;">Firma Commissione ${commission_number || ''}</h2>
      <p style="color:#333;font-size:14px;line-height:1.6;">
        Gentile Cliente,<br><br>
        ${ragione_sociale ? `la società <strong>${ragione_sociale}</strong> è invitata a` : 'È invitato/a a'} 
        procedere alla firma digitale della commissione <strong>${commission_number || ''}</strong>.
      </p>
      ${agentBlock}
      ${summaryBlock}
      <p style="color:#333;font-size:14px;line-height:1.6;">
        Per completare il processo di firma, clicchi sul pulsante seguente:
      </p>
      <div style="text-align:center;margin:25px 0;">
        <!--[if mso]>
        <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${sign_link}" style="height:48px;v-text-anchor:middle;width:280px;" arcsize="17%" strokecolor="#003366" fillcolor="#003366">
          <w:anchorlock/>
          <center style="color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">Firma la Commissione</center>
        </v:roundrect>
        <![endif]-->
        <!--[if !mso]><!-->
        <a href="${sign_link}" target="_blank" style="display:inline-block;background-color:#003366;color:#ffffff !important;text-decoration:none;padding:14px 40px;border-radius:8px;font-size:16px;font-weight:bold;mso-hide:all;">
          Firma la Commissione
        </a>
        <!--<![endif]-->
        <p style="color:#999;font-size:11px;margin:10px 0 0;">Se il pulsante non è visibile, <a href="${sign_link}" style="color:#003366;">clicchi qui</a>.</p>
      </div>
      <p style="color:#666;font-size:13px;line-height:1.5;">
        Il link è valido per <strong>7 giorni</strong> dalla ricezione di questa email.<br>
        Durante la procedura di firma le verrà richiesto di caricare i documenti obbligatori (Carta d'Identità e Codice Fiscale).<br>
        Se non ha richiesto questa firma, ignori questa email.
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
        Tel. +39 366 715 7421 — amministrazione@cnsolution.it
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
        subject: `Firma Commissione ${commission_number || ''} — CN Solution S.R.L.`,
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
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
