import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[ECOMMERCE-VERIFY-PAYMENT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");

    if (!stripeSecretKey) {
      return new Response(
        JSON.stringify({ error: "Stripe not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const stripe = new Stripe(stripeSecretKey, { apiVersion: "2025-08-27.basil" });

    const { order_id, session_id } = await req.json();
    logStep("Verifying payment", { order_id, session_id });

    if (!order_id && !session_id) {
      return new Response(
        JSON.stringify({ error: "Missing order_id or session_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get order
    let query = supabase.from("ecommerce_orders").select("*");
    if (order_id) {
      query = query.eq("id", order_id);
    } else if (session_id) {
      query = query.eq("stripe_session_id", session_id);
    }

    const { data: order, error: orderError } = await query.single();

    if (orderError || !order) {
      logStep("Order not found", { error: orderError?.message });
      return new Response(
        JSON.stringify({ error: "Order not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    logStep("Order found", { order_id: order.id, payment_status: order.payment_status });

    // If already paid, return success
    if (order.payment_status === 'paid') {
      return new Response(
        JSON.stringify({
          success: true,
          order_id: order.id,
          order_number: order.order_number,
          payment_status: 'paid',
          order_status: order.order_status,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify with Stripe if it's a Stripe payment
    if (order.payment_method === 'stripe' && order.stripe_session_id) {
      const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
      logStep("Stripe session retrieved", { status: session.status, payment_status: session.payment_status });

      if (session.payment_status === 'paid') {
        // Update order as paid
        const { error: updateError } = await supabase
          .from("ecommerce_orders")
          .update({
            payment_status: 'paid',
            order_status: 'confirmed',
            stripe_payment_intent_id: session.payment_intent as string,
          })
          .eq("id", order.id);

        if (updateError) {
          logStep("Update error", { error: updateError.message });
        }

        logStep("Order marked as paid");

        // --- Sync Stripe card details to CRM client_payment_methods ---
        try {
          if (session.payment_intent) {
            const paymentIntent = await stripe.paymentIntents.retrieve(session.payment_intent as string);
            if (paymentIntent.payment_method) {
              const pm = await stripe.paymentMethods.retrieve(paymentIntent.payment_method as string);
              
              if (pm.card) {
                // Find client by VAT or email
                const customerVat = order.customer_vat?.replace(/^IT/i, '');
                let clientId: string | null = null;

                if (customerVat) {
                  const { data: clientByVat } = await supabase
                    .from("clients")
                    .select("id, company_id")
                    .eq("vat_number", customerVat)
                    .maybeSingle();
                  if (clientByVat) clientId = clientByVat.id;
                }

                if (!clientId && order.customer_email) {
                  const { data: clientByEmail } = await supabase
                    .from("clients")
                    .select("id, company_id")
                    .eq("email", order.customer_email)
                    .maybeSingle();
                  if (clientByEmail) clientId = clientByEmail.id;
                }

                if (clientId) {
                  // Check if this card already exists (by last4 + brand + exp)
                  const { data: existingCard } = await supabase
                    .from("client_payment_methods")
                    .select("id")
                    .eq("client_id", clientId)
                    .eq("payment_type", "stripe")
                    .eq("stripe_card_last4", pm.card.last4)
                    .eq("stripe_card_brand", pm.card.brand)
                    .eq("stripe_card_exp_month", pm.card.exp_month)
                    .eq("stripe_card_exp_year", pm.card.exp_year)
                    .maybeSingle();

                  if (!existingCard) {
                    // Get client's company_id
                    const { data: clientData } = await supabase
                      .from("clients")
                      .select("company_id")
                      .eq("id", clientId)
                      .single();

                    await supabase.from("client_payment_methods").insert({
                      client_id: clientId,
                      company_id: clientData?.company_id || order.company_id,
                      payment_type: "stripe",
                      label: `Carta ${pm.card.brand?.toUpperCase()} ****${pm.card.last4}`,
                      stripe_card_last4: pm.card.last4,
                      stripe_card_brand: pm.card.brand,
                      stripe_card_exp_month: pm.card.exp_month,
                      stripe_card_exp_year: pm.card.exp_year,
                      stripe_customer_id: typeof paymentIntent.customer === 'string' ? paymentIntent.customer : null,
                      stripe_payment_method_id: pm.id,
                      sync_to_ecommerce: true,
                      ecommerce_enabled: true,
                      is_active: true,
                    });
                    logStep("Stripe card saved to CRM", { clientId, last4: pm.card.last4, brand: pm.card.brand });
                  } else {
                    logStep("Card already exists in CRM", { existingId: existingCard.id });
                  }
                } else {
                  logStep("No CRM client found for card sync", { customerVat, email: order.customer_email });
                }
              }
            }
          }
        } catch (cardSyncError) {
          // Don't fail the payment verification if card sync fails
          logStep("Card sync error (non-fatal)", { error: cardSyncError instanceof Error ? cardSyncError.message : String(cardSyncError) });
        }

        return new Response(
          JSON.stringify({
            success: true,
            order_id: order.id,
            order_number: order.order_number,
            payment_status: 'paid',
            order_status: 'confirmed',
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (session.status === 'expired') {
        // Update order as failed
        await supabase
          .from("ecommerce_orders")
          .update({
            payment_status: 'failed',
            order_status: 'cancelled',
          })
          .eq("id", order.id);

        return new Response(
          JSON.stringify({
            success: false,
            order_id: order.id,
            order_number: order.order_number,
            payment_status: 'failed',
            order_status: 'cancelled',
            message: 'Payment session expired',
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Return current status for pending payments
    return new Response(
      JSON.stringify({
        success: true,
        order_id: order.id,
        order_number: order.order_number,
        payment_status: order.payment_status,
        order_status: order.order_status,
        message: 'Payment pending',
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in ecommerce-verify-payment", { message: errorMessage });
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
