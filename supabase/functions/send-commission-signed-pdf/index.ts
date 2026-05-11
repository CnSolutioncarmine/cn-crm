import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MANAGER_EMAIL = "nicoletta.zincone@cnsolution.it";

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

    const { to_email, commission_number, ragione_sociale, pdf_base64, signer_name, signed_at, commission_id } = await req.json();

    if (!to_email || !pdf_base64) {
      return new Response(
        JSON.stringify({ success: false, error: "Parametri mancanti" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    const signDate = signed_at ? new Date(signed_at).toLocaleString('it-IT', { 
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }) : new Date().toLocaleString('it-IT');

    const filename = `Commissione_Firmata_${commission_number || 'documento'}.pdf`.replace(/[^a-zA-Z0-9_.\-]/g, '_');

    // ── 1. Send client email (unchanged) ──
    const clientHtml = buildClientHtml(commission_number, ragione_sociale, signer_name, signDate);

    const clientEmailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "CN Solution <no-reply@cnsolution.it>",
        to: [to_email],
        subject: `Commissione ${commission_number || ''} Firmata — CN Solution`,
        html: clientHtml,
        attachments: [{ filename, content: pdf_base64 }],
      }),
    });

    const clientResult = await clientEmailRes.json();
    if (!clientEmailRes.ok) {
      console.error("Resend client error:", clientResult);
      return new Response(
        JSON.stringify({ success: false, error: clientResult.message || "Errore invio email cliente" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    // ── 2. Send manager email with all attachments ──
    let managerEmailSent = false;
    try {
      const managerAttachments: { filename: string; content: string }[] = [
        { filename, content: pdf_base64 },
      ];

      // Fetch commission attachments from DB if commission_id provided
      if (commission_id) {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
        const supabase = createClient(supabaseUrl, serviceRoleKey);

        const { data: attachments } = await supabase
          .from("commission_attachments")
          .select("file_name, file_url, file_type")
          .eq("commission_id", commission_id);

        if (attachments && attachments.length > 0) {
          for (const att of attachments) {
            try {
              // Extract storage path from public URL
              const urlParts = att.file_url.split("/commission-attachments/");
              if (urlParts.length < 2) continue;
              const storagePath = decodeURIComponent(urlParts[1]);

              const { data: fileData, error: dlError } = await supabase.storage
                .from("commission-attachments")
                .download(storagePath);

              if (dlError || !fileData) {
                console.error(`Download error for ${att.file_name}:`, dlError);
                continue;
              }

              const arrayBuffer = await fileData.arrayBuffer();
              const bytes = new Uint8Array(arrayBuffer);
              let binary = "";
              for (let i = 0; i < bytes.length; i++) {
                binary += String.fromCharCode(bytes[i]);
              }
              const base64 = btoa(binary);

              managerAttachments.push({
                filename: att.file_name,
                content: base64,
              });
            } catch (fileErr) {
              console.error(`Error processing attachment ${att.file_name}:`, fileErr);
            }
          }
        }
      }

      const managerHtml = buildManagerHtml(commission_number, ragione_sociale, signer_name, signDate, to_email);

      const managerEmailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "CN Solution <no-reply@cnsolution.it>",
          to: [MANAGER_EMAIL],
          subject: `Nuova Commissione Firmata: ${commission_number || ''} — ${ragione_sociale || ''}`,
          html: managerHtml,
          attachments: managerAttachments,
        }),
      });

      const managerResult = await managerEmailRes.json();
      if (!managerEmailRes.ok) {
        console.error("Resend manager error:", managerResult);
      } else {
        managerEmailSent = true;
      }
    } catch (managerErr) {
      console.error("Error sending manager email:", managerErr);
    }

    return new Response(
      JSON.stringify({ success: true, email_sent: true, manager_email_sent: managerEmailSent }),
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

// ── Email templates ──

function buildClientHtml(commission_number: string, ragione_sociale: string, signer_name: string, signDate: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;background:#ffffff;">
  <div style="max-width:600px;margin:0 auto;">
    <div style="background:linear-gradient(135deg,#003366,#004488);padding:24px 30px;text-align:left;">
      <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:bold;">CN SOLUTION S.R.L.</h1>
      <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;font-size:12px;">Commissione Firmata</p>
    </div>
    <div style="padding:30px;">
      <div style="background:#e8f5e9;border-left:4px solid #4caf50;padding:15px;margin-bottom:20px;">
        <h2 style="color:#2e7d32;margin:0 0 5px;font-size:16px;">✓ Commissione Firmata con Successo</h2>
        <p style="color:#333;font-size:14px;margin:0;">La sua commissione è stata firmata digitalmente.</p>
      </div>
      <p style="color:#333;font-size:14px;line-height:1.6;">
        Gentile ${signer_name || 'Cliente'},<br><br>
        la confermiamo che la commissione <strong>${commission_number || ''}</strong>
        ${ragione_sociale ? ` intestata a <strong>${ragione_sociale}</strong>` : ''} 
        è stata firmata digitalmente in data <strong>${signDate}</strong>.
      </p>
      <p style="color:#333;font-size:14px;line-height:1.6;">
        In allegato trova il PDF della commissione firmata completo di audit trail legale 
        (hash SHA-256, dati dispositivo, indirizzo IP).
      </p>
      <div style="background:#f5f5f5;border-radius:8px;padding:15px;margin:20px 0;">
        <p style="color:#666;font-size:12px;margin:0;line-height:1.5;">
          <strong>Nota:</strong> Conservi questo documento per i suoi archivi. 
          La firma elettronica apposta è valida ai sensi del Reg. UE 910/2014 (eIDAS) 
          e del D.Lgs. 82/2005 (CAD).
        </p>
      </div>
      <p style="color:#333;font-size:14px;line-height:1.6;margin-top:20px;">
        Cordiali saluti,<br><strong>CN Solution S.R.L.</strong>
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
</body></html>`;
}

function buildManagerHtml(commission_number: string, ragione_sociale: string, signer_name: string, signDate: string, clientEmail: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;background:#ffffff;">
  <div style="max-width:600px;margin:0 auto;">
    <div style="background:linear-gradient(135deg,#003366,#004488);padding:24px 30px;text-align:left;">
      <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:bold;">CN SOLUTION S.R.L.</h1>
      <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;font-size:12px;">Notifica Interna — Nuova Commissione Firmata</p>
    </div>
    <div style="padding:30px;">
      <div style="background:#e3f2fd;border-left:4px solid #1976d2;padding:15px;margin-bottom:20px;">
        <h2 style="color:#1565c0;margin:0 0 5px;font-size:16px;">📋 Nuova Commissione Firmata</h2>
        <p style="color:#333;font-size:14px;margin:0;">Una commissione è stata firmata digitalmente dal cliente.</p>
      </div>
      <table style="width:100%;font-size:14px;color:#333;border-collapse:collapse;">
        <tr><td style="padding:8px 0;font-weight:bold;width:160px;">Commissione:</td><td>${commission_number || 'N/A'}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold;">Ragione Sociale:</td><td>${ragione_sociale || 'N/A'}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold;">Firmata da:</td><td>${signer_name || 'N/A'}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold;">Email cliente:</td><td>${clientEmail || 'N/A'}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold;">Data firma:</td><td>${signDate}</td></tr>
      </table>
      <div style="background:#fff3e0;border-radius:8px;padding:15px;margin:20px 0;">
        <p style="color:#e65100;font-size:13px;margin:0;line-height:1.5;">
          <strong>Allegati inclusi:</strong> PDF firmato con audit trail + tutti i documenti caricati dal cliente (CI, CF, Visura, ecc.).
        </p>
      </div>
    </div>
    <div style="background:#f5f5f5;padding:15px 30px;border-top:1px solid #e0e0e0;">
      <p style="color:#999;font-size:11px;margin:0;">Email automatica — CRM CN Solution</p>
    </div>
  </div>
</body></html>`;
}
