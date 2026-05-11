import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface OTPPayload {
  signatureId: string;
  signerName: string;
  signerPhone: string;
  contractNumber: string;
}

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: OTPPayload = await req.json();
    const { signatureId, signerName, signerPhone, contractNumber } = payload;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get WhatsApp settings from app_settings
    const { data: settings, error: settingsError } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["whatsapp_enabled", "whatsapp_token", "whatsapp_phone_number_id"]);

    if (settingsError) {
      throw new Error("Errore nel recupero delle impostazioni WhatsApp");
    }

    const settingsMap: Record<string, string> = {};
    settings?.forEach(s => {
      settingsMap[s.key] = s.value || "";
    });

    const whatsappEnabled = settingsMap["whatsapp_enabled"] === "true";
    const whatsappToken = settingsMap["whatsapp_token"];
    const whatsappPhoneNumberId = settingsMap["whatsapp_phone_number_id"];

    if (!whatsappEnabled) {
      throw new Error("WhatsApp OTP non è abilitato. Configuralo nelle impostazioni.");
    }

    if (!whatsappToken || !whatsappPhoneNumberId) {
      throw new Error("Configurazione WhatsApp incompleta. Inserisci Token e Phone Number ID nelle impostazioni.");
    }

    // Format phone number (remove spaces, ensure international format)
    let formattedPhone = signerPhone.replace(/\s+/g, "").replace(/^[+]/, "");
    // If starts with 0, assume Italian number and add 39
    if (formattedPhone.startsWith("0")) {
      formattedPhone = "39" + formattedPhone.substring(1);
    }
    // If doesn't start with country code, assume Italian
    if (!formattedPhone.startsWith("39") && formattedPhone.length === 10) {
      formattedPhone = "39" + formattedPhone;
    }

    // Generate OTP
    const otpCode = generateOTP();
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes from now

    // Store OTP in database
    const { error: updateError } = await supabase
      .from("contract_signatures")
      .update({
        otp_code: otpCode,
        otp_expires_at: otpExpiresAt.toISOString(),
        otp_method: "whatsapp",
      })
      .eq("id", signatureId);

    if (updateError) {
      throw updateError;
    }

    // Log the OTP request
    await supabase.from("signature_activity_log").insert({
      signature_id: signatureId,
      action: "otp_whatsapp_requested",
      method: "otp_whatsapp",
      metadata: { phone: formattedPhone, contract_number: contractNumber },
    });

    // Send WhatsApp message via Meta Graph API
    const whatsappMessage = `🔐 Codice firma contratto ${contractNumber}: *${otpCode}*

⏱️ Valido per 5 minuti.
Non condividere questo codice con nessuno.`;

    const metaResponse = await fetch(
      `https://graph.facebook.com/v21.0/${whatsappPhoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${whatsappToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: formattedPhone,
          type: "text",
          text: {
            body: whatsappMessage,
          },
        }),
      }
    );

    const metaResult = await metaResponse.json();

    if (!metaResponse.ok) {
      console.error("WhatsApp API error:", metaResult);
      throw new Error(metaResult.error?.message || "Errore nell'invio del messaggio WhatsApp");
    }

    console.log("WhatsApp OTP sent successfully:", metaResult);

    return new Response(
      JSON.stringify({ 
        success: true, 
        expiresAt: otpExpiresAt.toISOString(),
        messageId: metaResult.messages?.[0]?.id 
      }), 
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-signature-otp-whatsapp:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
