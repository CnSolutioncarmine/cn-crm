import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { renderEmail, EMAIL_FROM, escapeHtml, APP_URL } from "../_shared/email-template.ts";
import { logEmail } from "../_shared/log-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Find unanswered chats that have been waiting > 5 minutes
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    
    const { data: unanswereds, error: fetchError } = await supabase
      .from('customer_ai_conversations')
      .select(`
        id,
        customer_name,
        customer_email,
        company_id,
        created_at,
        updated_at,
        is_human_controlled
      `)
      .eq('is_human_controlled', true)
      .eq('is_live', true)
      .lt('updated_at', fiveMinutesAgo);

    if (fetchError) {
      console.error('Error fetching unanswered chats:', fetchError);
      throw fetchError;
    }

    if (!unanswereds || unanswereds.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No unanswered chats found', count: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${unanswereds.length} unanswered chats`);

    // Check which ones haven't been alerted yet
    const conversationIds = unanswereds.map(c => c.id);
    const { data: existingAlerts } = await supabase
      .from('chat_email_alerts')
      .select('conversation_id')
      .in('conversation_id', conversationIds)
      .gte('sent_at', fiveMinutesAgo);

    const alreadyAlerted = new Set((existingAlerts || []).map(a => a.conversation_id));
    const toAlert = unanswereds.filter(c => !alreadyAlerted.has(c.id));

    if (toAlert.length === 0) {
      return new Response(
        JSON.stringify({ message: 'All chats already alerted', count: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Group by company and get operator emails
    const companyIds = [...new Set(toAlert.map(c => c.company_id).filter(Boolean))];
    
    const { data: operators } = await supabase
      .from('employees')
      .select('email, company_id, first_name')
      .in('company_id', companyIds)
      .in('company_role', ['responsabile_tecnico', 'admin']);

    const operatorsByCompany = (operators || []).reduce((acc, op) => {
      if (!acc[op.company_id]) acc[op.company_id] = [];
      acc[op.company_id].push(op);
      return acc;
    }, {} as Record<string, typeof operators>);

    let sentCount = 0;

    for (const chat of toAlert) {
      const companyOperators = operatorsByCompany[chat.company_id] || [];

      // Fetch last 3 messages for snippet
      const { data: lastMsgs } = await supabase
        .from("customer_ai_messages")
        .select("role, content, created_at")
        .eq("conversation_id", chat.id)
        .order("created_at", { ascending: false })
        .limit(3);
      const snippet = (lastMsgs || []).reverse().map((m: any) =>
        `<div style="margin:6px 0;font-size:13px;"><strong style="color:${m.role === 'user' ? '#004A93' : '#6b7280'};">${m.role === 'user' ? (chat.customer_name || 'Cliente') : 'Operatore'}:</strong> ${escapeHtml((m.content || '').substring(0, 200))}</div>`
      ).join("");

      for (const operator of companyOperators) {
        if (!operator.email) continue;

        if (RESEND_API_KEY) {
          try {
            const ctaUrl = `${APP_URL}/assistenza-ai?conversation=${chat.id}`;
            const html = renderEmail({
              title: "💬 Chat in Attesa di Risposta",
              preheader: `${chat.customer_name || 'Cliente'} sta aspettando da oltre 5 minuti`,
              bodyHtml: `
                <p style="margin:0 0 12px;">Ciao <strong>${escapeHtml(operator.first_name || 'Operatore')}</strong>,</p>
                <p style="margin:0 0 14px;">una chat con <strong>${escapeHtml(chat.customer_name || 'un cliente')}</strong>${chat.customer_email ? ` (${escapeHtml(chat.customer_email)})` : ''} è in attesa di risposta da <strong>oltre 5 minuti</strong>.</p>
                ${snippet ? `<div style="background:#fff;border-left:4px solid #004A93;padding:12px 16px;border-radius:0 8px 8px 0;margin:12px 0;"><div style="font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:600;margin-bottom:6px;">Ultimi messaggi</div>${snippet}</div>` : ''}
              `,
              ctaUrl, ctaLabel: "Rispondi Ora",
            });
            await logEmail({ supabase, template_name: "chat-unanswered-alert", recipient_email: operator.email, status: "pending", function_name: "chat-email-alerts", company_id: chat.company_id });
            const r = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ from: EMAIL_FROM, to: operator.email, subject: `💬 Chat in attesa: ${chat.customer_name || 'Cliente'}`, html }),
            });
            const data = await r.json().catch(() => ({}));
            if (r.ok) {
              await logEmail({ supabase, template_name: "chat-unanswered-alert", recipient_email: operator.email, status: "sent", function_name: "chat-email-alerts", company_id: chat.company_id, message_id: data?.id });
              sentCount++;
            } else {
              await logEmail({ supabase, template_name: "chat-unanswered-alert", recipient_email: operator.email, status: "failed", function_name: "chat-email-alerts", company_id: chat.company_id, error_message: data?.message || `HTTP ${r.status}` });
            }
          } catch (emailError) {
            console.error('Error sending email:', emailError);
          }
        }

        await supabase.from('chat_email_alerts').insert({
          conversation_id: chat.id,
          company_id: chat.company_id,
          recipient_email: operator.email,
          alert_type: 'unanswered',
        });
      }
    }

    return new Response(
      JSON.stringify({ 
        message: `Sent ${sentCount} email alerts`, 
        count: sentCount,
        chatsChecked: toAlert.length
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('Chat email alerts error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
