import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[VERIFY-PAYMENT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not configured");

    const { sessionId, paymentId } = await req.json();

    if (!sessionId && !paymentId) {
      throw new Error("Session ID or Payment ID required");
    }
    logStep("Request parsed", { sessionId, paymentId });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    let session: Stripe.Checkout.Session | null = null;
    let paymentRecord: any = null;

    // If we have a session ID, retrieve from Stripe
    if (sessionId) {
      session = await stripe.checkout.sessions.retrieve(sessionId);
      logStep("Session retrieved", { 
        status: session.payment_status, 
        paymentIntent: session.payment_intent 
      });

      // Find payment record by session ID
      const { data } = await supabaseClient
        .from('payments')
        .select('*')
        .eq('stripe_checkout_session_id', sessionId)
        .single();
      paymentRecord = data;
    } else if (paymentId) {
      // Find by our payment ID
      const { data } = await supabaseClient
        .from('payments')
        .select('*')
        .eq('id', paymentId)
        .single();
      paymentRecord = data;

      if (paymentRecord?.stripe_checkout_session_id) {
        session = await stripe.checkout.sessions.retrieve(paymentRecord.stripe_checkout_session_id);
      }
    }

    // Determine payment status
    let status = 'pending';
    let paidAt: string | null = null;
    let paymentIntentId: string | null = null;
    let paymentMethod: string | null = null;

    if (session) {
      if (session.payment_status === 'paid') {
        status = 'paid';
        paidAt = new Date().toISOString();
        paymentIntentId = session.payment_intent as string;
        
        // Get payment method details
        if (paymentIntentId) {
          const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
          if (paymentIntent.payment_method) {
            const pm = await stripe.paymentMethods.retrieve(paymentIntent.payment_method as string);
            paymentMethod = pm.type;
          }
        }
        logStep("Payment confirmed", { paymentIntentId, paymentMethod });
      } else if (session.payment_status === 'unpaid' && session.status === 'expired') {
        status = 'expired';
        logStep("Session expired");
      }
    }

    // Update payment record if exists and status changed
    if (paymentRecord && paymentRecord.status !== status) {
      const updateData: any = { status };
      if (paidAt) updateData.paid_at = paidAt;
      if (paymentIntentId) updateData.stripe_payment_intent_id = paymentIntentId;
      if (paymentMethod) updateData.payment_method = paymentMethod;

      const { error: updateError } = await supabaseClient
        .from('payments')
        .update(updateData)
        .eq('id', paymentRecord.id);

      if (updateError) {
        logStep("Error updating payment", { error: updateError.message });
      } else {
        logStep("Payment record updated", { status });
      }
    }

    return new Response(JSON.stringify({
      success: true,
      status,
      paid: status === 'paid',
      paidAt,
      paymentId: paymentRecord?.id,
      referenceType: paymentRecord?.reference_type,
      referenceId: paymentRecord?.reference_id,
      amount: paymentRecord?.amount,
      currency: paymentRecord?.currency
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
