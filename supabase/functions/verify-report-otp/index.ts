import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface VerifyPayload {
  reportSignatureId: string;
  otpCode: string;
  ipAddress?: string;
  userAgent?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: VerifyPayload = await req.json();
    const { reportSignatureId, otpCode, ipAddress, userAgent } = payload;

    console.log("verify-report-otp: Request", { reportSignatureId, otpCodeLength: otpCode?.length });

    if (!reportSignatureId || !otpCode) {
      return new Response(
        JSON.stringify({ valid: false, error: "ID firma e codice OTP obbligatori" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: sig, error: fetchError } = await supabase
      .from("ticket_report_signatures")
      .select("otp_code, otp_expires_at, status, signature_type, ticket_id, otp_attempts")
      .eq("id", reportSignatureId)
      .single();

    if (fetchError || !sig) {
      return new Response(
        JSON.stringify({ valid: false, error: "Firma non trovata" }),
        { status: 404, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (sig.status !== "pending") {
      return new Response(
        JSON.stringify({ valid: false, error: "Firma già completata" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (!sig.otp_code || !sig.otp_expires_at) {
      return new Response(
        JSON.stringify({ valid: false, error: "Nessun codice OTP attivo. Richiedi un nuovo codice." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const expiresAt = new Date(sig.otp_expires_at);
    if (expiresAt < new Date()) {
      return new Response(
        JSON.stringify({ valid: false, reason: "otp_expired", error: "Codice OTP scaduto. Richiedi un nuovo codice." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Rate limiting: max 5 attempts
    const attempts = (sig.otp_attempts || 0);
    if (attempts >= 5) {
      return new Response(
        JSON.stringify({ valid: false, reason: "too_many_attempts", error: "Troppi tentativi falliti. Richiedi un nuovo codice OTP." }),
        { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (sig.otp_code.trim() !== otpCode.trim()) {
      // Increment attempts counter
      await supabase
        .from("ticket_report_signatures")
        .update({ otp_attempts: attempts + 1 })
        .eq("id", reportSignatureId);

      const remaining = 4 - attempts;
      return new Response(
        JSON.stringify({ valid: false, reason: "otp_mismatch", error: `Codice OTP non valido. ${remaining > 0 ? remaining + ' tentativi rimasti.' : 'Richiedi un nuovo codice.'}` }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // OTP valid - update signature
    // Get real IP from request headers
    const realIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || req.headers.get("x-real-ip")
      || ipAddress
      || null;

    await supabase
      .from("ticket_report_signatures")
      .update({
        otp_code: null,
        otp_expires_at: null,
        otp_verified_at: new Date().toISOString(),
        status: "verified",
        ip_address: realIp,
        user_agent: userAgent || null,
      })
      .eq("id", reportSignatureId);

    // If approvazione_extra, update ticket status
    if (sig.signature_type === "approvazione_extra" && sig.ticket_id) {
      await supabase
        .from("tickets")
        .update({ status: "extra_approvati" })
        .eq("id", sig.ticket_id);
    }

    console.log("verify-report-otp: Success");
    return new Response(
      JSON.stringify({ valid: true }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("verify-report-otp: Error", error);
    return new Response(
      JSON.stringify({ valid: false, error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
