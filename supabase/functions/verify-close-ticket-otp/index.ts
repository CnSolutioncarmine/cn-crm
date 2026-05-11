import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { ticketId, otpCode } = await req.json();

    if (!ticketId || !otpCode) {
      return new Response(JSON.stringify({ valid: false, error: "ticketId e otpCode richiesti" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: ticket, error } = await supabase
      .from("tickets")
      .select("close_otp_code, close_otp_expires_at")
      .eq("id", ticketId)
      .single();

    if (error || !ticket) {
      return new Response(JSON.stringify({ valid: false, error: "Ticket non trovato" }), {
        status: 404, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (!ticket.close_otp_code || !ticket.close_otp_expires_at) {
      return new Response(JSON.stringify({ valid: false, error: "Nessun codice OTP generato per questo ticket" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Check expiration
    if (new Date(ticket.close_otp_expires_at) < new Date()) {
      return new Response(JSON.stringify({ valid: false, error: "Codice OTP scaduto. Richiedi un nuovo codice." }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Check code
    if (ticket.close_otp_code !== otpCode) {
      return new Response(JSON.stringify({ valid: false, error: "Codice OTP non valido" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Mark as verified
    await supabase
      .from("tickets")
      .update({ close_otp_verified_at: new Date().toISOString() })
      .eq("id", ticketId);

    return new Response(JSON.stringify({ valid: true }), {
      status: 200, headers: { "Content-Type": "application/json", ...corsHeaders },
    });

  } catch (error: any) {
    console.error("verify-close-ticket-otp error:", error);
    return new Response(JSON.stringify({ valid: false, error: error.message }), {
      status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);
