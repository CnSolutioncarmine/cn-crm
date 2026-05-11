import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { order_id, subject, body, to_email, company_id } = await req.json();

    if (!order_id || !subject || !body || !to_email) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get company email settings
    const { data: settings } = await supabase
      .from('email_settings')
      .select('sender_email, sender_name')
      .eq('company_id', company_id)
      .maybeSingle();

    const senderEmail = settings?.sender_email || 'noreply@resend.dev';
    const senderName = settings?.sender_name || 'E-commerce';

    // Send email via Resend
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: `${senderName} <${senderEmail}>`,
        to: [to_email],
        subject,
        html: body,
      }),
    });

    const emailData = await emailRes.json();

    if (emailData.statusCode && emailData.statusCode >= 400) {
      throw new Error(emailData.message || 'Email send failed');
    }

    // Log note on order
    // Get auth user from JWT
    const authHeader = req.headers.get('Authorization');
    let userId = null;
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: claimsData } = await supabase.auth.getClaims(token);
      userId = claimsData?.claims?.sub as string || null;
    }

    await supabase.from('ecommerce_order_notes').insert({
      order_id,
      company_id,
      user_id: userId,
      note_type: 'email_sent',
      content: `Email inviata a ${to_email}: "${subject}"`,
      metadata: { to: to_email, subject, resend_id: emailData.id },
    });

    return new Response(JSON.stringify({ success: true, email_id: emailData.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
