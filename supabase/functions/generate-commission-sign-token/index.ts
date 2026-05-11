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

    const { commission_id, signer_email, company_id } = await req.json();

    if (!commission_id) {
      return new Response(
        JSON.stringify({ success: false, error: "commission_id richiesto" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    // Fetch commission status
    const { data: commission, error: commissionError } = await supabase
      .from("sales_commissions")
      .select("id, status")
      .eq("id", commission_id)
      .single();

    if (commissionError || !commission) {
      return new Response(
        JSON.stringify({ success: false, error: "Commissione non trovata" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 404 }
      );
    }

    // If already signed, reopen it for a new signature revision
    if (commission.status === "firmata") {
      const { error: reopenError } = await supabase
        .from("sales_commissions")
        .update({
          status: "compilata",
          otp_verified: false,
          otp_email: null,
          signed_at: null,
          signer_name: null,
          device_info: null,
          ip_address: null,
          document_hash: null,
        })
        .eq("id", commission_id);

      if (reopenError) {
        console.error("Reopen error:", reopenError);
        return new Response(
          JSON.stringify({ success: false, error: "Errore riapertura commissione per nuova firma" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
        );
      }
    }

    // Invalidate previous tokens for this commission
    await supabase
      .from("commission_signature_tokens")
      .update({ status: "expired" })
      .eq("commission_id", commission_id)
      .in("status", ["pending", "signed"]);

    // Create new token
    const { data, error } = await supabase
      .from("commission_signature_tokens")
      .insert({
        commission_id,
        signer_email: signer_email || null,
        company_id: company_id || null,
        status: "pending",
      })
      .select("token")
      .single();

    if (error) {
      console.error("Insert error:", error);
      return new Response(
        JSON.stringify({ success: false, error: "Errore creazione token" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
      );
    }

    return new Response(
      JSON.stringify({ success: true, token: data.token }),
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
