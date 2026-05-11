import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface QuoteEmailRequest {
  to: string;
  customerName: string;
  quoteNumber: string;
  oggetto: string;
  totale: number;
  acceptUrl: string;
  companyName?: string;
  companyEmail?: string;
  companyPhone?: string;
  companyAddress?: string;
  companyVat?: string;
  companyWebsite?: string;
  companyLogoUrl?: string;
  machineInfo?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      console.log("RESEND_API_KEY not configured - skipping email");
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: "Email not configured" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const resend = new Resend(resendApiKey);
    const body: QuoteEmailRequest = await req.json();

    const { to, customerName, quoteNumber, oggetto, totale, acceptUrl, companyName, companyEmail, companyPhone, companyAddress, companyVat, companyWebsite, companyLogoUrl, machineInfo } = body;

    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #2962FF, #1E40AF); color: white; padding: 30px; border-radius: 12px 12px 0 0; text-align: center; }
    .header h1 { margin: 0; font-size: 24px; }
    .content { background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
    .quote-box { background: white; border-radius: 8px; padding: 20px; margin: 20px 0; border: 1px solid #e5e7eb; }
    .quote-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #f3f4f6; }
    .quote-row:last-child { border-bottom: none; }
    .quote-total { font-size: 24px; font-weight: bold; color: #2962FF; text-align: right; margin-top: 15px; }
    .btn { display: inline-block; background: #2962FF; color: white !important; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; }
    .btn:hover { background: #1E40AF; }
    .btn-secondary { background: #6b7280; }
    .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 12px; }
    .machine-info { background: #eff6ff; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
  </style>
</head>
<body>
  <div class="header">
    <img src="https://rfkvdqxtgozshtmypwis.supabase.co/storage/v1/object/public/company-logos/logo-cn-white.png" alt="Logo" style="max-height:50px;max-width:180px;margin-bottom:10px;" /><br/>
    <h1>📋 Preventivo ${quoteNumber}</h1>
    <p style="margin: 10px 0 0 0; opacity: 0.9;">La tua richiesta di assistenza</p>
  </div>
  
  <div class="content">
    <p>Gentile <strong>${customerName || 'Cliente'}</strong>,</p>
    
    <p>Grazie per averci contattato! In seguito alla tua richiesta, abbiamo preparato il seguente preventivo per l'intervento tecnico.</p>
    
    ${machineInfo ? `
    <div class="machine-info">
      <strong>🖨️ Dispositivo:</strong> ${machineInfo}
    </div>
    ` : ''}
    
    <div class="quote-box">
      <h3 style="margin-top: 0; color: #1E40AF;">Dettagli Preventivo</h3>
      
      <div class="quote-row">
        <span><strong>Oggetto:</strong></span>
        <span>${oggetto}</span>
      </div>
      
      <div class="quote-row">
        <span><strong>N. Preventivo:</strong></span>
        <span>${quoteNumber}</span>
      </div>
      
      <div class="quote-total">
        Totale: €${totale.toFixed(2)}
        <div style="font-size: 12px; font-weight: normal; color: #6b7280;">IVA inclusa</div>
      </div>
    </div>
    
    <p style="text-align: center;">
      <strong>Per accettare il preventivo e scegliere data/ora dell'intervento:</strong>
    </p>
    
    <div style="text-align: center;">
      <a href="${acceptUrl}" class="btn">✅ Visualizza e Accetta Preventivo</a>
    </div>
    
    <p style="text-align: center; color: #6b7280; font-size: 13px;">
      Il preventivo è valido per 30 giorni dalla data di emissione.
    </p>
    
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 25px 0;">
    
    <p>Se hai domande o desideri maggiori informazioni, non esitare a contattarci:</p>
    <ul style="list-style: none; padding: 0;">
      ${companyEmail ? `<li>📧 <a href="mailto:${companyEmail}">${companyEmail}</a></li>` : ''}
      ${companyPhone ? `<li>📞 ${companyPhone}</li>` : ''}
    </ul>
    
    <p>Cordiali saluti,<br><strong>${companyName || 'Il Team Assistenza'}</strong></p>
  </div>
  
  <div class="footer">
    ${companyName ? `<strong>${companyName}</strong><br>` : ''}
    ${companyAddress ? `${companyAddress}<br>` : ''}
    ${companyVat ? `P. IVA ${companyVat}` : ''}${companyVat && companyPhone ? ' | ' : ''}${companyPhone ? `Tel. ${companyPhone}` : ''}<br>
    ${companyEmail ? `<a href="mailto:${companyEmail}" style="color:#6b7280;">${companyEmail}</a>` : ''}${companyEmail && companyWebsite ? ' | ' : ''}${companyWebsite ? `<a href="https://${companyWebsite}" style="color:#6b7280;">${companyWebsite}</a>` : ''}<br><br>
    <p>Questa email è stata generata automaticamente dal nostro sistema di assistenza AI.</p>
    <p>Se non hai richiesto questo preventivo, puoi ignorare questa email.</p>
  </div>
</body>
</html>
    `;

    const emailResponse = await resend.emails.send({
      from: `Assistenza <noreply@${Deno.env.get("RESEND_DOMAIN") || "lovable.dev"}>`,
      to: [to],
      subject: `Preventivo ${quoteNumber} - ${oggetto}`,
      html: emailHtml,
    });

    console.log("Quote email sent:", emailResponse);

    return new Response(
      JSON.stringify({ success: true, emailId: emailResponse.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("Error sending quote email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
