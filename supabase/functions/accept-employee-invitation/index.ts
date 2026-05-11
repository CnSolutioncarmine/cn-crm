import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface AcceptInvitationRequest {
  token: string;
  password: string;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { token, password }: AcceptInvitationRequest = await req.json();

    if (!token || !password) {
      throw new Error("Token e password sono obbligatori");
    }

    if (password.length < 6) {
      throw new Error("La password deve essere di almeno 6 caratteri");
    }

    // Get invitation by token
    const { data: invitation, error: inviteError } = await supabase
      .from("employee_invitations")
      .select("*, employees(id, first_name, last_name, company_id)")
      .eq("token", token)
      .is("accepted_at", null)
      .single();

    if (inviteError || !invitation) {
      throw new Error("Invito non valido o già utilizzato");
    }

    // Check if invitation has expired
    if (new Date(invitation.expires_at) < new Date()) {
      throw new Error("L'invito è scaduto. Richiedi un nuovo invito.");
    }

    const employee = invitation.employees;
    if (!employee) {
      throw new Error("Dipendente non trovato");
    }

    // Check if employee already has a user_id
    const { data: existingEmployee } = await supabase
      .from("employees")
      .select("user_id")
      .eq("id", employee.id)
      .single();

    if (existingEmployee?.user_id) {
      throw new Error("Questo dipendente ha già un account associato");
    }

    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: invitation.email,
      password: password,
      email_confirm: true,
      user_metadata: {
        first_name: employee.first_name,
        last_name: employee.last_name,
      },
    });

    if (authError || !authData.user) {
      console.error("Error creating auth user:", authError);
      throw new Error(authError?.message || "Errore nella creazione dell'account");
    }

    const userId = authData.user.id;

    // Update employee with user_id
    const { error: updateError } = await supabase
      .from("employees")
      .update({ user_id: userId })
      .eq("id", employee.id);

    if (updateError) {
      console.error("Error updating employee:", updateError);
      // Try to clean up the created user
      await supabase.auth.admin.deleteUser(userId);
      throw new Error("Errore nell'associazione dell'account al dipendente");
    }

    // Assign role
    const { error: roleError } = await supabase
      .from("user_roles")
      .insert({
        user_id: userId,
        role: invitation.role || "user",
      });

    if (roleError) {
      console.error("Error assigning role:", roleError);
      // Non-critical, continue
    }

    // Create company membership
    if (invitation.company_id) {
      const { error: membershipError } = await supabase
        .from("company_memberships")
        .insert({
          user_id: userId,
          company_id: invitation.company_id,
          role: "member",
          is_default: true,
        });

      if (membershipError) {
        console.error("Error creating company membership:", membershipError);
        // Non-critical, continue
      }
    }

    // Mark invitation as accepted
    const { error: acceptError } = await supabase
      .from("employee_invitations")
      .update({ accepted_at: new Date().toISOString() })
      .eq("id", invitation.id);

    if (acceptError) {
      console.error("Error marking invitation as accepted:", acceptError);
      // Non-critical, continue
    }

    console.log("Invitation accepted successfully for user:", userId);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Account creato con successo! Ora puoi accedere.",
        email: invitation.email,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in accept-employee-invitation:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
});
