import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface CreateTicketRequest {
  conversationId: string;
  priority?: 'bassa' | 'normale' | 'alta' | 'fermo_macchina';
  subject?: string;
  description?: string;
  triggeredBy: 'customer' | 'ai' | 'operator';
  operatorId?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") || "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""
    );

    const body: CreateTicketRequest = await req.json();
    const { conversationId, priority = 'normale', subject, description, triggeredBy, operatorId } = body;

    if (!conversationId) {
      return new Response(
        JSON.stringify({ error: "conversationId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1. Get conversation data
    const { data: conversation, error: convError } = await supabase
      .from('customer_ai_conversations')
      .select(`
        *,
        client:clients(*),
        machine:machines(*)
      `)
      .eq('id', conversationId)
      .single();

    if (convError || !conversation) {
      return new Response(
        JSON.stringify({ error: "Conversation not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Get conversation messages
    const { data: messages } = await supabase
      .from('customer_ai_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    // 3. Generate subject and description if not provided
    let ticketSubject = subject;
    let ticketDescription = description;

    if (!ticketSubject || !ticketDescription) {
      // Try to extract from conversation
      const userMessages = messages?.filter(m => m.role === 'user') || [];
      const firstUserMessage = userMessages[0]?.content || '';
      
      // Use AI to generate subject/description if not provided
      const openRouterKey = Deno.env.get("OPENROUTER_API_KEY");
      
      if (openRouterKey && (!ticketSubject || !ticketDescription)) {
        try {
          const conversationSummary = messages
            ?.slice(0, 10)
            .map(m => `${m.role === 'user' ? 'Cliente' : 'Assistente'}: ${m.content}`)
            .join('\n') || '';

          const aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${openRouterKey}`,
              "Content-Type": "application/json",
              "HTTP-Referer": Deno.env.get("SUPABASE_URL") || "",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              messages: [
                {
                  role: "system",
                  content: `Sei un assistente che analizza conversazioni di supporto tecnico.
                  Data una conversazione, genera:
                  1. Un TITOLO breve e descrittivo per il ticket (max 80 caratteri)
                  2. Una DESCRIZIONE del problema riscontrato (2-3 frasi)
                  
                  Rispondi SOLO in formato JSON:
                  {"subject": "titolo", "description": "descrizione"}`
                },
                {
                  role: "user",
                  content: `Analizza questa conversazione e genera titolo e descrizione per un ticket di assistenza:\n\n${conversationSummary}`
                }
              ],
              max_tokens: 200,
            }),
          });

          if (aiResponse.ok) {
            const aiData = await aiResponse.json();
            const content = aiData.choices?.[0]?.message?.content || '';
            try {
              const parsed = JSON.parse(content.replace(/```json\n?|\n?```/g, ''));
              if (!ticketSubject) ticketSubject = parsed.subject;
              if (!ticketDescription) ticketDescription = parsed.description;
            } catch {
              // Fallback to first user message
            }
          }
        } catch (e) {
          console.error('AI generation error:', e);
        }
      }

      // Final fallback
      if (!ticketSubject) {
        ticketSubject = firstUserMessage.substring(0, 80) || 'Richiesta assistenza da chat AI';
      }
      if (!ticketDescription) {
        ticketDescription = `Richiesta aperta da chat AI.\n\nPrimo messaggio del cliente:\n${firstUserMessage}`;
      }
    }

    // 4. Create the ticket
    const ticketData = {
      subject: ticketSubject,
      description: ticketDescription,
      priority,
      status: 'aperto',
      channel: 'ai_chat',
      source_ai_conversation_id: conversationId,
      company_id: conversation.company_id,
      // Use direct client_id field first, then fallback to joined relation
      client_id: conversation.client_id || conversation.client?.id || null,
      machine_id: conversation.machine_id || conversation.machine?.id || null,
      customer_name: conversation.customer_name,
      customer_email: conversation.customer_email,
      customer_phone: conversation.customer_phone,
      ticket_type: 'guasto',
      ticket_category: 'segnalazione',
    };

    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .insert(ticketData)
      .select()
      .single();

    if (ticketError) {
      console.error('Ticket creation error:', ticketError);
      return new Response(
        JSON.stringify({ error: "Failed to create ticket", details: ticketError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 5. Update conversation with ticket reference
    await supabase
      .from('customer_ai_conversations')
      .update({ 
        ticket_id: ticket.id,
        machine_id: ticketData.machine_id
      })
      .eq('id', conversationId);

    // 6. Add a message to the conversation about ticket creation
    const ticketMessage = triggeredBy === 'customer' 
      ? `✅ Ho creato il ticket **#${ticket.ticket_number}** per la tua richiesta. Un tecnico ti contatterà presto.`
      : triggeredBy === 'ai'
      ? `📋 Ho aperto il ticket **#${ticket.ticket_number}** perché questa richiesta richiede un intervento tecnico. Sarai contattato presto.`
      : `👤 Un operatore ha aperto il ticket **#${ticket.ticket_number}** per gestire la tua richiesta.`;

    await supabase
      .from('customer_ai_messages')
      .insert({
        conversation_id: conversationId,
        role: 'assistant',
        content: ticketMessage,
        sent_by_user_id: triggeredBy === 'operator' ? operatorId : null,
        sender_name: triggeredBy === 'operator' ? 'Operatore' : null,
      });

    // 7. Log activity
    await supabase
      .from('ticket_activity_log')
      .insert({
        ticket_id: ticket.id,
        action: 'created',
        actor_type: triggeredBy === 'operator' ? 'user' : 'system',
        actor_id: operatorId || null,
        metadata: {
          source: 'ai_chat',
          conversation_id: conversationId,
          triggered_by: triggeredBy
        }
      });

    return new Response(
      JSON.stringify({ 
        success: true, 
        ticket: {
          id: ticket.id,
          ticket_number: ticket.ticket_number,
          subject: ticket.subject,
          status: ticket.status
        }
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
