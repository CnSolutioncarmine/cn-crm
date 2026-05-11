import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface InvitationRequest {
  employeeId: string;
  email: string;
  role: string;
  makeTechnician?: boolean;
}

interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

async function sendEmail(to: string, subject: string, html: string): Promise<EmailResult> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "CRM <onboarding@resend.dev>",
      to: [to],
      subject,
      html,
    }),
  });
  
  const data = await res.json();
  
  if (!res.ok) {
    console.error("Resend API error:", { status: res.status, data });
    return { success: false, error: data?.message || data?.error || `HTTP ${res.status}` };
  }
  
  return { success: true, messageId: data?.id };
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get the authorization header to verify user
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      throw new Error("Non autorizzato");
    }

    // Verify the user is authenticated
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);

    if (claimsError || !claimsData?.claims) {
      throw new Error("Non autorizzato");
    }
    const user = { id: claimsData.claims.sub as string, email: claimsData.claims.email as string };

    // Check if user has HR or admin role
    const { data: userRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .in("role", ["admin", "hr"])
      .single();

    if (!userRole) {
      throw new Error("Non hai i permessi per invitare dipendenti");
    }

    const { employeeId, email, role, makeTechnician }: InvitationRequest = await req.json();

    if (!employeeId || !email) {
      throw new Error("ID dipendente e email sono obbligatori");
    }

    // Get employee details
    const { data: employee, error: employeeError } = await supabase
      .from("employees")
      .select("id, first_name, last_name, company_id, user_id")
      .eq("id", employeeId)
      .single();

    if (employeeError || !employee) {
      throw new Error("Dipendente non trovato");
    }

    if (employee.user_id) {
      throw new Error("Questo dipendente ha già un account");
    }

    // If requested, set company_role='tecnico' so the user gets access to the
    // Technician app once they accept the invitation.
    if (makeTechnician) {
      const { error: updErr } = await supabase
        .from("employees")
        .update({ company_role: "tecnico", is_technician: true })
        .eq("id", employeeId);
      if (updErr) {
        console.error("Error setting company_role to tecnico:", updErr);
        throw new Error("Errore nell'impostazione del ruolo tecnico");
      }
    }

    // Generate unique token
    const token = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiration

    // Create invitation record
    const { error: inviteError } = await supabase
      .from("employee_invitations")
      .insert({
        employee_id: employeeId,
        email: email,
        token: token,
        role: role || "user",
        invited_by: user.id,
        company_id: employee.company_id,
        expires_at: expiresAt.toISOString(),
      });

    if (inviteError) {
      console.error("Error creating invitation:", inviteError);
      throw new Error("Errore nella creazione dell'invito");
    }

    // Get company details for email
    const { data: company } = await supabase
      .from("companies")
      .select("name")
      .eq("id", employee.company_id)
      .single();

    // Build invitation URL
    const origin = req.headers.get("origin") || "https://crmcnsolution.lovable.app";
    const inviteUrl = `${origin}/accept-invitation?token=${token}`;

    // Send invitation email
    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 24px;">Benvenuto nel Team!</h1>
        </div>
        
        <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 10px 10px;">
          <p style="font-size: 18px; margin-bottom: 20px;">
            Ciao <strong>${employee.first_name}</strong>!
          </p>
          
          <p style="margin-bottom: 20px;">
            Sei stato invitato ad accedere al sistema CRM di <strong>${company?.name || "l'azienda"}</strong>.
          </p>
          
          <p style="margin-bottom: 30px;">
            Clicca il pulsante qui sotto per creare il tuo account e iniziare:
          </p>
          
          <div style="text-align: center; margin-bottom: 30px;">
            <a href="${inviteUrl}" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 14px 30px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
              Crea il tuo Account
            </a>
          </div>
          
          <p style="color: #6b7280; font-size: 14px; margin-bottom: 10px;">
            Oppure copia e incolla questo link nel tuo browser:
          </p>
          <p style="color: #667eea; font-size: 14px; word-break: break-all; margin-bottom: 20px;">
            ${inviteUrl}
          </p>
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
          
          <p style="color: #9ca3af; font-size: 12px; text-align: center;">
            Questo link scadrà tra 7 giorni.<br>
            Se non hai richiesto questo invito, puoi ignorare questa email.
          </p>
        </div>
      </body>
      </html>
    `;

    const emailResult = await sendEmail(
      email,
      `Sei stato invitato ad accedere a ${company?.name || "CRM"}`,
      emailHtml
    );

    if (!emailResult.success) {
      console.error("Failed to send email:", emailResult.error);
      throw new Error(`Errore nell'invio dell'email: ${emailResult.error}`);
    }

    console.log("Invitation email sent:", emailResult.messageId);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Invito inviato con successo",
        inviteId: token 
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-employee-invitation:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
});
