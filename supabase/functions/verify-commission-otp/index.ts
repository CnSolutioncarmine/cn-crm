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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { commission_id, email, otp_code, ip_address, device_info, document_hash, signer_name, sign_token } = await req.json();

    if (!commission_id || !email || !otp_code) {
      return new Response(
        JSON.stringify({ success: false, error: "Parametri mancanti" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    // Find valid OTP
    const { data: otpRecord, error: findError } = await supabase
      .from("commission_otp_codes")
      .select("*")
      .eq("commission_id", commission_id)
      .eq("email", email)
      .eq("otp_code", otp_code)
      .is("verified_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (findError || !otpRecord) {
      return new Response(
        JSON.stringify({ success: false, error: "Codice OTP non valido o scaduto" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    const now = new Date().toISOString();

    // Mark OTP as verified
    await supabase
      .from("commission_otp_codes")
      .update({
        verified_at: now,
        ip_address: ip_address || null,
        device_info: device_info || null,
      })
      .eq("id", otpRecord.id);

    // Update commission with signature data
    const { error: updateError } = await supabase
      .from("sales_commissions")
      .update({
        otp_verified: true,
        otp_email: email,
        document_hash: document_hash || null,
        signed_at: now,
        signer_name: signer_name || null,
        device_info: device_info || null,
        ip_address: ip_address || null,
        status: 'firmata',
      })
      .eq("id", commission_id);

    if (updateError) {
      console.error("Update error:", updateError);
      return new Response(
        JSON.stringify({ success: false, error: "Errore aggiornamento commissione" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    // If sign_token provided, update the signature token record
    if (sign_token) {
      await supabase
        .from("commission_signature_tokens")
        .update({
          status: "signed",
          signed_at: now,
          signer_email: email,
          ip_address: ip_address || null,
          device_info: device_info || null,
          document_hash: document_hash || null,
        })
        .eq("token", sign_token)
        .eq("status", "pending");
    }

    return new Response(
      JSON.stringify({ success: true, verified_at: now }),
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
