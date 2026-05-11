import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-TICKET-CHECKOUT] ${step}${detailsStr}`);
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

    const { 
      amount, 
      currency = 'EUR',
      description,
      customerEmail,
      customerName,
      ticketSubject,
      machineSerial,
      companyId,
      clientId
    } = await req.json();

    if (!amount || amount <= 0) throw new Error("Invalid amount");
    if (!customerEmail) throw new Error("Customer email required");
    if (!companyId) throw new Error("Company ID required");
    logStep("Request parsed", { amount, customerEmail, companyId });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Check if customer exists in Stripe
    let stripeCustomerId: string | undefined;
    const customers = await stripe.customers.list({ email: customerEmail, limit: 1 });
    if (customers.data.length > 0) {
      stripeCustomerId = customers.data[0].id;
      logStep("Found existing Stripe customer", { stripeCustomerId });
    }

    const origin = req.headers.get("origin") || "https://crmcnsolution.lovable.app";

    // Create checkout session for ticket payment
    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      customer_email: stripeCustomerId ? undefined : customerEmail,
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            unit_amount: Math.round(amount * 100),
            product_data: {
              name: description || `Intervento tecnico - ${ticketSubject || 'Assistenza'}`,
              description: machineSerial ? `Macchina: ${machineSerial}` : undefined,
            },
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${origin}/customer-support?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/customer-support?payment=cancelled`,
      metadata: {
        company_id: companyId,
        client_id: clientId || '',
        ticket_subject: ticketSubject || '',
        machine_serial: machineSerial || '',
        customer_name: customerName || ''
      }
    });
    logStep("Checkout session created", { sessionId: session.id });

    // Save payment record
    const { data: payment, error: paymentError } = await supabaseClient
      .from('payments')
      .insert({
        company_id: companyId,
        client_id: clientId || null,
        amount,
        currency: currency.toUpperCase(),
        status: 'pending',
        stripe_checkout_session_id: session.id,
        stripe_customer_id: stripeCustomerId || null,
        reference_type: 'ticket',
        description: description || `Intervento tecnico - ${ticketSubject || 'Assistenza'}`,
        notes: machineSerial ? `Macchina: ${machineSerial}` : null
      })
      .select()
      .single();

    if (paymentError) {
      logStep("Error saving payment", { error: paymentError.message });
      // Don't fail - payment can still proceed
    } else {
      logStep("Payment saved", { paymentId: payment.id });
    }

    return new Response(JSON.stringify({
      success: true,
      url: session.url,
      sessionId: session.id,
      paymentId: payment?.id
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
