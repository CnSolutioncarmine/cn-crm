import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the calling user is authenticated and has admin/hr role
    const authHeader = req.headers.get("authorization");
    if (!authHeader) throw new Error("Non autorizzato");

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAdmin.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) throw new Error("Non autorizzato");

    const callerId = claimsData.claims.sub as string;

    const { data: userRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId)
      .in("role", ["admin", "hr"])
      .single();

    if (!userRole) throw new Error("Non hai i permessi per creare account");

    // Get request body
    const { email, password, firstName, lastName, systemRole, companyId } = await req.json();

    if (!email || !password) throw new Error("Email e password sono obbligatori");

    // Try to create user; if already exists, look up the existing one
    let userId: string;

    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { first_name: firstName, last_name: lastName },
    });

    if (createError) {
      // If user already exists, find and link them
      if (createError.message.includes("already been registered") || createError.message.includes("already exists")) {
        const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();
        if (listError) throw new Error("Errore nel recupero utenti esistenti");
        const existing = users.find((u: any) => u.email === email);
        if (!existing) throw new Error("Utente esistente non trovato");
        userId = existing.id;
        console.log("Linking existing auth user:", userId);
      } else {
        throw new Error(createError.message);
      }
    } else {
      if (!newUser?.user?.id) throw new Error("Errore nella creazione dell'utente");
      userId = newUser.user.id;
    }

    // Assign role
    if (systemRole) {
      await supabaseAdmin.from("user_roles").insert([{ user_id: userId, role: systemRole }]);
    }

    // Assign company membership
    if (companyId) {
      await supabaseAdmin.from("company_memberships").insert([{
        user_id: userId,
        company_id: companyId,
        role: "member",
        is_default: true,
      }]);
    }

    return new Response(
      JSON.stringify({ success: true, userId }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error in create-employee-account:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
