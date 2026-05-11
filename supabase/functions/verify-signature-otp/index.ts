import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface VerifyOTPPayload {
  signatureId: string;
  otpCode: string;
}

const handler = async (req: Request): Promise<Response> => {
  console.log("verify-signature-otp: Request received", req.method);
  
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: VerifyOTPPayload = await req.json();
    const { signatureId, otpCode } = payload;
    
    console.log("verify-signature-otp: Payload received", { signatureId, otpCodeLength: otpCode?.length });

    if (!signatureId || !otpCode) {
      console.log("verify-signature-otp: Missing required fields");
      return new Response(
        JSON.stringify({ valid: false, error: "ID firma e codice OTP sono obbligatori" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get signature record
    console.log("verify-signature-otp: Fetching signature record");
    const { data: signature, error: fetchError } = await supabase
      .from("contract_signatures")
      .select("otp_code, otp_expires_at, status")
      .eq("id", signatureId)
      .single();

    if (fetchError) {
      console.error("verify-signature-otp: Fetch error", fetchError);
      return new Response(
        JSON.stringify({ valid: false, error: "Errore nel recupero della firma" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (!signature) {
      console.log("verify-signature-otp: Signature not found");
      return new Response(
        JSON.stringify({ valid: false, error: "Firma non trovata" }),
        { status: 404, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log("verify-signature-otp: Signature found", { 
      status: signature.status, 
      hasOtpCode: !!signature.otp_code,
      hasExpiry: !!signature.otp_expires_at 
    });

    if (signature.status !== "pending") {
      console.log("verify-signature-otp: Signature not pending", signature.status);
      return new Response(
        JSON.stringify({ valid: false, error: "Questa firma è già stata completata o annullata" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Check if OTP exists
    if (!signature.otp_code || !signature.otp_expires_at) {
      console.log("verify-signature-otp: No active OTP");
      return new Response(
        JSON.stringify({ valid: false, error: "Nessun codice OTP attivo. Richiedi un nuovo codice." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Check if OTP is expired
    const expiresAt = new Date(signature.otp_expires_at);
    const now = new Date();
    const secondsRemaining = Math.floor((expiresAt.getTime() - now.getTime()) / 1000);
    
    console.log("verify-signature-otp: Checking expiry", { 
      expiresAt: expiresAt.toISOString(), 
      now: now.toISOString(),
      secondsRemaining 
    });
    
    if (expiresAt < now) {
      console.log("verify-signature-otp: OTP expired");
      return new Response(
        JSON.stringify({ 
          valid: false, 
          reason: "otp_expired",
          error: "Il codice OTP è scaduto. Clicca su 'Reinvia codice' per riceverne uno nuovo.",
          hint: "Il codice OTP ha una validità di 5 minuti dalla richiesta."
        }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Verify OTP - detailed debug logging
    const storedOtp = signature.otp_code.trim();
    const providedOtp = otpCode.trim();
    
    console.log("verify-signature-otp: OTP comparison", { 
      storedLength: storedOtp.length, 
      providedLength: providedOtp.length,
      exactMatch: storedOtp === providedOtp
    });
    
    if (storedOtp !== providedOtp) {
      console.log("verify-signature-otp: OTP mismatch");
      return new Response(
        JSON.stringify({ 
          valid: false, 
          reason: "otp_mismatch",
          error: "Codice OTP non valido.",
          hint: "Assicurati di inserire esattamente il codice a 6 cifre ricevuto. Se hai richiesto più codici, quello valido è sempre lo stesso finché non scade.",
          expiresAt: expiresAt.toISOString(),
          secondsRemaining
        }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Clear OTP after successful verification
    console.log("verify-signature-otp: OTP valid, clearing OTP");
    await supabase
      .from("contract_signatures")
      .update({ otp_code: null, otp_expires_at: null })
      .eq("id", signatureId);

    console.log("verify-signature-otp: Success");
    return new Response(
      JSON.stringify({ valid: true }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("verify-signature-otp: Unhandled error", error);
    return new Response(
      JSON.stringify({ valid: false, reason: "server_error", error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
