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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const oneDayFromNow = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000);

    // Get pending signatures that need reminders
    const { data: signatures, error: fetchError } = await supabase
      .from("contract_signatures")
      .select(`
        *,
        contracts:contract_id (
          contract_number,
          clients:client_id (
            company_name
          )
        )
      `)
      .eq("status", "pending")
      .gte("token_expires_at", now.toISOString());

    if (fetchError) {
      throw fetchError;
    }

    const results = {
      processed: 0,
      sent3d: 0,
      sent1d: 0,
      errors: [] as string[],
    };

    for (const sig of signatures || []) {
      const expiresAt = new Date(sig.token_expires_at);
      const daysRemaining = Math.ceil((expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
      
      results.processed++;

      // Check if we need to send 3-day reminder
      if (daysRemaining <= 3 && daysRemaining > 1 && !sig.reminder_sent_3d) {
        try {
          const contract = sig.contracts as any;
          await sendReminder(req, {
            signerName: sig.signer_name,
            signerEmail: sig.signer_email,
            signatureToken: sig.token,
            contractNumber: contract?.contract_number || "N/A",
            clientName: contract?.clients?.company_name || "N/A",
            expiresAt: sig.token_expires_at,
            daysRemaining,
          });

          await supabase
            .from("contract_signatures")
            .update({ reminder_sent_3d: true })
            .eq("id", sig.id);

          results.sent3d++;
        } catch (e: any) {
          results.errors.push(`3d reminder for ${sig.id}: ${e.message}`);
        }
      }

      // Check if we need to send 1-day reminder
      if (daysRemaining <= 1 && !sig.reminder_sent_1d) {
        try {
          const contract = sig.contracts as any;
          await sendReminder(req, {
            signerName: sig.signer_name,
            signerEmail: sig.signer_email,
            signatureToken: sig.token,
            contractNumber: contract?.contract_number || "N/A",
            clientName: contract?.clients?.company_name || "N/A",
            expiresAt: sig.token_expires_at,
            daysRemaining,
          });

          await supabase
            .from("contract_signatures")
            .update({ reminder_sent_1d: true })
            .eq("id", sig.id);

          results.sent1d++;
        } catch (e: any) {
          results.errors.push(`1d reminder for ${sig.id}: ${e.message}`);
        }
      }
    }

    console.log("Reminder processing completed:", results);

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in process-signature-reminders:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

async function sendReminder(req: Request, payload: any) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const response = await fetch(`${supabaseUrl}/functions/v1/send-signature-reminder`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      "origin": req.headers.get("origin") || "",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to send reminder: ${response.statusText}`);
  }
}

serve(handler);
