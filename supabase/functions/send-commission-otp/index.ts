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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { commission_id, email, ragione_sociale, commission_number } = await req.json();

    if (!commission_id || !email) {
      return new Response(
        JSON.stringify({ success: false, error: "Parametri mancanti" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    // Generate 6-digit OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));

    // Store OTP
    const { error: insertError } = await supabase
      .from("commission_otp_codes")
      .insert({
        commission_id,
        email,
        otp_code: otp,
        expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      });

    if (insertError) {
      console.error("Insert error:", insertError);
      return new Response(
        JSON.stringify({ success: false, error: "Errore salvataggio OTP" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    // Send email with OTP
    const htmlBody = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;background:#ffffff;">
  <div style="max-width:600px;margin:0 auto;">
    <div style="background:linear-gradient(135deg,#003366,#004488);padding:24px 30px;text-align:left;">
      <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:bold;">CN SOLUTION S.R.L.</h1>
      <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;font-size:12px;">Firma Digitale Commissione</p>
    </div>
    <div style="padding:30px;">
      <h2 style="color:#003366;margin:0 0 15px;font-size:18px;">Codice OTP di Firma</h2>
      <p style="color:#333;font-size:14px;line-height:1.6;">
        Gentile Cliente,<br><br>
        per procedere alla firma digitale della commissione <strong>${commission_number || ''}</strong>
        ${ragione_sociale ? ` intestata a <strong>${ragione_sociale}</strong>` : ''}, 
        inserisca il seguente codice OTP:
      </p>
      <div style="text-align:center;margin:25px 0;">
        <div style="display:inline-block;background:#f0f4f8;border:2px solid #003366;border-radius:12px;padding:20px 40px;">
          <span style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#003366;">${otp}</span>
        </div>
      </div>
      <p style="color:#666;font-size:13px;line-height:1.5;">
        Il codice è valido per <strong>15 minuti</strong>.<br>
        Se non ha richiesto questo codice, ignori questa email.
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
        to: [email],
        subject: `Codice OTP Firma Commissione ${commission_number || ''} — CN Solution`,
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
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
