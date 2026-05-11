import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- AUTH CHECK: require a valid JWT ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify caller's JWT
    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await anonClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // --- END AUTH CHECK ---

    const { client_id, company_id } = await req.json();
    if (!client_id || !company_id) {
      return new Response(JSON.stringify({ error: "client_id and company_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Check if customer_users already exists for this client
    const { data: existingCu } = await supabase
      .from("customer_users")
      .select("id, email")
      .eq("client_id", client_id)
      .limit(1)
      .maybeSingle();

    // 2. Get client data
    const { data: clientData, error: clientError } = await supabase
      .from("clients")
      .select("customer_code, vat_number, company_name, fiscal_code")
      .eq("id", client_id)
      .single();

    if (clientError || !clientData) {
      return new Response(JSON.stringify({ error: "Client not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Generate customer_code if missing
    let customerCode = clientData.customer_code;
    if (!customerCode) {
      const { data: codeData } = await supabase.rpc("generate_customer_code", {
        p_company_id: company_id,
      });
      customerCode = codeData as string;
      await supabase
        .from("clients")
        .update({ customer_code: customerCode })
        .eq("id", client_id);
    }

    // If credentials already exist, return them
    if (existingCu) {
      return new Response(
        JSON.stringify({
          customer_code: customerCode,
          already_existed: true,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. Create auth user with fictitious email
    const portalEmail = `${customerCode.toLowerCase()}@portal.cnsolution.it`;
    const password = clientData.vat_number || clientData.fiscal_code || "Welcome1!";

    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email: portalEmail,
        password,
        email_confirm: true,
        user_metadata: {
          first_name: clientData.company_name,
          last_name: "",
        },
        app_metadata: {
          user_type: "customer",
        },
      });

    if (authError) {
      // If user already exists, try to find them
      if (authError.message?.includes("already") || (authError as any).code === "email_exists") {
        const { data: { users } } = await supabase.auth.admin.listUsers();
        const existingUser = users?.find((u: any) => u.email === portalEmail);
        if (existingUser) {
          // Ensure app_metadata is set
          await supabase.auth.admin.updateUserById(existingUser.id, {
            app_metadata: { user_type: "customer" },
          });

          // Create customer_users record
          await supabase.from("customer_users").insert({
            client_id,
            user_id: existingUser.id,
            first_name: clientData.company_name,
            last_name: "",
            email: portalEmail,
            is_primary_contact: true,
            is_active: true,
          });

          return new Response(
            JSON.stringify({ customer_code: customerCode, already_existed: false }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
      throw authError;
    }

    // 5. Create customer_users record
    await supabase.from("customer_users").insert({
      client_id,
      user_id: authData.user.id,
      first_name: clientData.company_name,
      last_name: "",
      email: portalEmail,
      is_primary_contact: true,
      is_active: true,
    });

    // 6. Create profile if needed
    await supabase.from("profiles").upsert({
      user_id: authData.user.id,
      email: portalEmail,
      first_name: clientData.company_name,
      last_name: "",
      vat_number: clientData.vat_number,
      company_name: clientData.company_name,
    }, { onConflict: "user_id" });

    return new Response(
      JSON.stringify({ customer_code: customerCode, already_existed: false }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
