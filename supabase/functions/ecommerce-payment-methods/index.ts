import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[ECOMMERCE-PAYMENT-METHODS] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Get user from auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Authorization header required");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      throw new Error("Invalid or expired token");
    }
    const user = { id: claimsData.claims.sub as string, email: claimsData.claims.email as string };
    logStep("User authenticated", { userId: user.id, email: user.email });

    // Get user's profile to find VAT number
    const { data: profile, error: profileError } = await supabaseClient
      .from("profiles")
      .select("vat_number, company_name")
      .eq("id", user.id)
      .single();

    if (profileError) {
      logStep("Profile not found", { error: profileError.message });
    }

    let clientId: string | null = null;
    let clientData: any = null;

    // Try to find client by VAT number
    if (profile?.vat_number) {
      const { data: client } = await supabaseClient
        .from("clients")
        .select("id, company_name, block_type")
        .eq("vat_number", profile.vat_number)
        .maybeSingle();

      if (client) {
        clientId = client.id;
        clientData = client;
        logStep("Client found by VAT", { clientId, companyName: client.company_name });
      }
    }

    // If no client found by VAT, try by email
    if (!clientId && user.email) {
      const { data: client } = await supabaseClient
        .from("clients")
        .select("id, company_name, block_type")
        .or(`decision_maker_email.eq.${user.email},admin_contact_email.eq.${user.email},email.eq.${user.email}`)
        .maybeSingle();

      if (client) {
        clientId = client.id;
        clientData = client;
        logStep("Client found by email", { clientId, companyName: client.company_name });
      }
    }

    // Check if client is blocked
    if (clientData?.block_type && clientData.block_type !== 'none') {
      logStep("Client is blocked", { blockType: clientData.block_type });
      return new Response(JSON.stringify({
        success: false,
        error: "account_blocked",
        message: "Il tuo account è attualmente bloccato. Contatta l'assistenza.",
        paymentMethods: []
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }

    let paymentMethods: any[] = [];

    if (clientId) {
      // Get client's custom payment methods
      const { data: methods, error: methodsError } = await supabaseClient
        .from("client_payment_methods")
        .select(`
          id,
          payment_type,
          label,
          bank_name,
          iban,
          bic_swift,
          account_holder,
          default_payment_terms,
          is_ecommerce_default,
          ecommerce_max_order_amount,
          ecommerce_requires_approval
        `)
        .eq("client_id", clientId)
        .eq("sync_to_ecommerce", true)
        .eq("ecommerce_enabled", true)
        .eq("is_active", true)
        .order("is_ecommerce_default", { ascending: false });

      if (methodsError) {
        logStep("Error fetching payment methods", { error: methodsError.message });
      } else {
        paymentMethods = methods || [];
        logStep("Payment methods found", { count: paymentMethods.length });
      }
    }

    // If no custom methods found, return default public methods
    if (paymentMethods.length === 0) {
      logStep("No custom methods, returning defaults");
      paymentMethods = [
        {
          id: "default_stripe",
          payment_type: "stripe",
          label: "Carta di Credito/Debito",
          is_ecommerce_default: true,
          ecommerce_max_order_amount: null,
          ecommerce_requires_approval: false
        },
        {
          id: "default_bonifico",
          payment_type: "bonifico",
          label: "Bonifico Bancario Anticipato",
          is_ecommerce_default: false,
          ecommerce_max_order_amount: null,
          ecommerce_requires_approval: false
        }
      ];
    }

    // Get company bank details for bank transfer option
    let companyBankDetails = null;
    if (paymentMethods.some(m => m.payment_type === 'bonifico')) {
      const { data: settings } = await supabaseClient
        .from("ecommerce_settings")
        .select("bank_iban, bank_beneficiary, bank_bic")
        .eq("enable_bank_transfer", true)
        .limit(1)
        .maybeSingle();
      
      if (settings) {
        companyBankDetails = {
          iban: settings.bank_iban,
          beneficiary: settings.bank_beneficiary,
          bic: settings.bank_bic
        };
      }
    }

    return new Response(JSON.stringify({
      success: true,
      clientId,
      isLinkedClient: !!clientId,
      paymentMethods: paymentMethods.map(m => ({
        id: m.id,
        type: m.payment_type,
        label: m.label || getDefaultLabel(m.payment_type),
        isDefault: m.is_ecommerce_default,
        maxOrderAmount: m.ecommerce_max_order_amount,
        requiresApproval: m.ecommerce_requires_approval,
        // Include bank details only for bonifico type
        ...(m.payment_type === 'bonifico' && m.iban ? {
          bankDetails: {
            iban: m.iban,
            bic: m.bic_swift,
            accountHolder: m.account_holder,
            bankName: m.bank_name
          }
        } : {}),
        // Include company bank details for default bonifico
        ...(m.id === 'default_bonifico' && companyBankDetails ? {
          bankDetails: companyBankDetails
        } : {})
      })),
      defaultMethod: paymentMethods.find(m => m.is_ecommerce_default)?.payment_type || 'stripe'
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ 
      success: false,
      error: errorMessage,
      paymentMethods: []
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

function getDefaultLabel(type: string): string {
  const labels: Record<string, string> = {
    stripe: "Carta di Credito/Debito",
    bonifico: "Bonifico Bancario",
    riba: "Ri.Ba.",
    rid: "RID/SDD",
    paypal: "PayPal",
    contanti: "Contanti alla consegna",
    carta: "Carta di Credito"
  };
  return labels[type] || type;
}
