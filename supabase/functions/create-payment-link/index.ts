import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-PAYMENT-LINK] ${step}${detailsStr}`);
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

    // Authenticate operator
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Authorization header required");
    
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) throw new Error("Invalid or expired token");
    const user = { id: claimsData.claims.sub as string, email: claimsData.claims.email as string };
    logStep("User authenticated", { userId: user.id });

    // Get operator's company
    const { data: employee } = await supabaseClient
      .from('employees')
      .select('company_id')
      .eq('user_id', user.id)
      .single();
    
    if (!employee?.company_id) throw new Error("Employee not found");
    const companyId = employee.company_id;
    logStep("Company found", { companyId });

    // Parse request body
    const { 
      amount, 
      currency = 'EUR',
      description,
      clientId,
      clientEmail,
      referenceType, // 'ticket', 'invoice', 'quote', 'manual'
      referenceId,
      referenceNumber,
      expiresInDays = 7
    } = await req.json();

    if (!amount || amount <= 0) throw new Error("Invalid amount");
    if (!referenceType) throw new Error("Reference type required");
    logStep("Request parsed", { amount, referenceType, referenceId });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Check if client has a Stripe customer ID
    let stripeCustomerId: string | undefined;
    if (clientEmail) {
      const customers = await stripe.customers.list({ email: clientEmail, limit: 1 });
      if (customers.data.length > 0) {
        stripeCustomerId = customers.data[0].id;
        logStep("Found existing Stripe customer", { stripeCustomerId });
      }
    }

    // Calculate expiration
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    // Create Stripe Payment Link
    const origin = req.headers.get("origin") || "https://crmcnsolution.lovable.app";
    
    // First create a price for this one-time payment
    const price = await stripe.prices.create({
      unit_amount: Math.round(amount * 100), // Convert to cents
      currency: currency.toLowerCase(),
      product_data: {
        name: description || `Pagamento ${referenceType} ${referenceNumber || ''}`,
      },
    });
    logStep("Stripe price created", { priceId: price.id });

    // Create the payment link
    const paymentLink = await stripe.paymentLinks.create({
      line_items: [{ price: price.id, quantity: 1 }],
      after_completion: {
        type: 'redirect',
        redirect: { url: `${origin}/payment-success?ref=${referenceType}&id=${referenceId || ''}` }
      },
      metadata: {
        company_id: companyId,
        client_id: clientId || '',
        reference_type: referenceType,
        reference_id: referenceId || '',
        reference_number: referenceNumber || ''
      }
    });
    logStep("Payment link created", { paymentLinkId: paymentLink.id, url: paymentLink.url });

    // Save payment record in database
    const { data: payment, error: paymentError } = await supabaseClient
      .from('payments')
      .insert({
        company_id: companyId,
        client_id: clientId || null,
        amount,
        currency: currency.toUpperCase(),
        status: 'pending',
        stripe_payment_link_id: paymentLink.id,
        stripe_customer_id: stripeCustomerId || null,
        reference_type: referenceType,
        reference_id: referenceId || null,
        reference_number: referenceNumber || null,
        description,
        payment_link_url: paymentLink.url,
        payment_link_expires_at: expiresAt.toISOString(),
        expires_at: expiresAt.toISOString(),
        created_by: user.id
      })
      .select()
      .single();

    if (paymentError) {
      logStep("Error saving payment", { error: paymentError.message });
      throw new Error(`Failed to save payment: ${paymentError.message}`);
    }
    logStep("Payment saved", { paymentId: payment.id });

    return new Response(JSON.stringify({
      success: true,
      paymentId: payment.id,
      paymentLinkUrl: paymentLink.url,
      expiresAt: expiresAt.toISOString()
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
