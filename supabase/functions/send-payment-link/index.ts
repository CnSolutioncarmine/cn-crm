import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { amount, ticketId, customerEmail, description, companyName, companyId, clientId } = await req.json();
    
    if (!amount || amount <= 0) {
      throw new Error("Importo non valido");
    }

    if (!customerEmail || !customerEmail.includes("@")) {
      throw new Error("Email cliente non valida");
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Get company_id from auth if not provided
    let resolvedCompanyId = companyId;
    let createdBy: string | null = null;
    
    const authHeader = req.headers.get("Authorization");
    if (authHeader) {
      const anonClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_ANON_KEY") ?? ""
      );
      const token = authHeader.replace("Bearer ", "");
      const { data: { user } } = await anonClient.auth.getUser(token);
      if (user) {
        createdBy = user.id;
        if (!resolvedCompanyId) {
          const { data: emp } = await supabaseClient
            .from("employees")
            .select("company_id")
            .eq("user_id", user.id)
            .maybeSingle();
          if (emp) resolvedCompanyId = emp.company_id;
        }
      }
    }

    // Convert amount to cents
    const amountInCents = Math.round(amount * 100);

    const origin = req.headers.get("origin") || "https://crmcnsolution.lovable.app";

    // Create a one-time payment session with custom amount
    const session = await stripe.checkout.sessions.create({
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: "Intervento Tecnico",
              description: description || `Pagamento intervento - Ticket ${ticketId}`,
            },
            unit_amount: amountInCents,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${origin}/payment-success?session_id={CHECKOUT_SESSION_ID}&ticket=${ticketId}`,
      cancel_url: `${origin}/payment-cancelled?ticket=${ticketId}`,
      customer_email: customerEmail,
      metadata: {
        ticketId,
      },
    });

    console.log(`[SEND-PAYMENT-LINK] Created checkout session ${session.id} for ticket ${ticketId}, amount: €${amount}`);

    // Save payment record in DB
    const { error: insertError } = await supabaseClient
      .from("payments")
      .insert({
        company_id: resolvedCompanyId || null,
        client_id: clientId || null,
        amount,
        currency: "EUR",
        status: "pending",
        stripe_checkout_session_id: session.id,
        reference_type: "ticket",
        reference_id: ticketId || null,
        description: description || `Pagamento intervento - Ticket ${ticketId}`,
        payment_link_url: session.url,
        created_by: createdBy,
      });

    if (insertError) {
      console.error("[SEND-PAYMENT-LINK] Error saving payment record:", insertError.message);
      // Don't fail the whole request, the link was already created
    } else {
      console.log("[SEND-PAYMENT-LINK] Payment record saved successfully");
    }

    // Send email with payment link
    const businessName = companyName || "Assistenza Tecnica";
    const formattedAmount = amount.toFixed(2).replace(".", ",");

    const emailResponse = await resend.emails.send({
      from: `${businessName} <no-reply@cnsolution.it>`,
      to: [customerEmail],
      subject: `Pagamento intervento - €${formattedAmount}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
          <table role="presentation" style="width: 100%; border-collapse: collapse;">
            <tr>
              <td align="center" style="padding: 40px 0;">
                <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                  <!-- Header -->
                  <tr>
                    <td style="padding: 40px 40px 20px; text-align: center; background: linear-gradient(135deg, #003366 0%, #004080 100%); border-radius: 12px 12px 0 0;">
                      <img src="https://rfkvdqxtgozshtmypwis.supabase.co/storage/v1/object/public/company-logos/logo-cn-white.png" alt="CN Solution" style="max-height:50px;max-width:180px;margin-bottom:10px;" /><br/>
                      <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">${businessName}</h1>
                    </td>
                  </tr>
                  
                  <!-- Content -->
                  <tr>
                    <td style="padding: 40px;">
                      <h2 style="margin: 0 0 20px; color: #18181b; font-size: 20px; font-weight: 600;">Richiesta di Pagamento</h2>
                      
                      <p style="margin: 0 0 20px; color: #52525b; font-size: 16px; line-height: 1.6;">
                        Gentile Cliente,<br><br>
                        La contattiamo per richiedere il pagamento relativo all'intervento tecnico effettuato.
                      </p>
                      
                      <!-- Amount Box -->
                      <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 30px 0;">
                        <tr>
                          <td style="background-color: #f0f9ff; border: 2px solid #3b82f6; border-radius: 12px; padding: 24px; text-align: center;">
                            <p style="margin: 0 0 8px; color: #64748b; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">Importo dovuto</p>
                            <p style="margin: 0; color: #1d4ed8; font-size: 36px; font-weight: 700;">€${formattedAmount}</p>
                          </td>
                        </tr>
                      </table>

                      ${description ? `
                      <p style="margin: 0 0 30px; color: #71717a; font-size: 14px; background-color: #fafafa; padding: 16px; border-radius: 8px; border-left: 4px solid #3b82f6;">
                        <strong>Descrizione:</strong><br>
                        ${description}
                      </p>
                      ` : ''}
                      
                      <!-- CTA Button -->
                      <table role="presentation" style="width: 100%; border-collapse: collapse;">
                        <tr>
                          <td align="center" style="padding: 20px 0;">
                            <a href="${session.url}" style="display: inline-block; padding: 16px 48px; background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; border-radius: 8px; box-shadow: 0 4px 14px rgba(59, 130, 246, 0.4);">
                              Paga ora
                            </a>
                          </td>
                        </tr>
                      </table>
                      
                      <p style="margin: 30px 0 0; color: #a1a1aa; font-size: 13px; text-align: center; line-height: 1.5;">
                        🔒 Pagamento sicuro tramite Stripe.<br>
                        Clicca il pulsante qui sopra per procedere con il pagamento.
                      </p>
                    </td>
                  </tr>
                  
                  <!-- Footer -->
                  <tr>
                    <td style="padding: 24px 40px; background-color: #fafafa; border-radius: 0 0 12px 12px; text-align: center;">
                      <p style="margin: 0 0 8px; color: #52525b; font-size: 13px; font-weight: 600;">${businessName}</p>
                      <p style="margin: 0 0 4px; color: #a1a1aa; font-size: 12px;">
                        VIALE DELLA RESISTENZA 227, 80145 - Napoli (NA)<br>
                        P. IVA 10553711218 | Tel. 3667157421<br>
                        <a href="mailto:amministrazione@cnsolution.it" style="color:#a1a1aa;">amministrazione@cnsolution.it</a> | <a href="https://cnsolution.it" style="color:#a1a1aa;">cnsolution.it</a>
                      </p>
                      <p style="margin: 8px 0 0; color: #a1a1aa; font-size: 11px;">
                        Questa email è stata inviata da ${businessName}.<br>
                        In caso di problemi, risponda a questa email.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });

    console.log(`[SEND-PAYMENT-LINK] Email sent to ${customerEmail}:`, emailResponse);

    return new Response(JSON.stringify({ 
      success: true,
      message: "Link di pagamento inviato con successo",
      checkoutUrl: session.url,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("[SEND-PAYMENT-LINK] Error:", errorMessage);
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
