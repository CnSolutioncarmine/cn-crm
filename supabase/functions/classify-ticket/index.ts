import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    const { ticketId } = await req.json()

    if (!ticketId) {
      return new Response(
        JSON.stringify({ error: 'Missing ticketId' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get ticket details
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select('*, clients(company_name), machines(brand, model)')
      .eq('id', ticketId)
      .single()

    if (ticketError || !ticket) {
      return new Response(
        JSON.stringify({ error: 'Ticket not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Build context for AI
    const ticketContext = `
Ticket Title: ${ticket.title}
Description: ${ticket.description || 'N/A'}
Current Priority: ${ticket.priority}
Client: ${ticket.clients?.company_name || 'Unknown'}
Machine: ${ticket.machines ? `${ticket.machines.brand} ${ticket.machines.model}` : 'N/A'}
Type: ${ticket.ticket_type}
`

    // Call AI for classification
    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-5-mini',
        messages: [
          {
            role: 'system',
            content: `Sei un sistema di classificazione ticket per un'azienda di assistenza stampanti e multifunzione.
Analizza il ticket e restituisci una classificazione strutturata.

Categorie possibili: hardware, software, consumabili, rete, configurazione, formazione, altro
Priorità suggerite: low, normal, high, critical
Tags suggeriti: urgente, garanzia, ricorrente, escalation, vip, sla-risk`
          },
          {
            role: 'user',
            content: ticketContext
          }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'classify_ticket',
              description: 'Classifica il ticket con categoria, priorità suggerita e tags',
              parameters: {
                type: 'object',
                properties: {
                  category: {
                    type: 'string',
                    enum: ['hardware', 'software', 'consumabili', 'rete', 'configurazione', 'formazione', 'altro']
                  },
                  suggested_priority: {
                    type: 'string',
                    enum: ['low', 'normal', 'high', 'critical']
                  },
                  suggested_tags: {
                    type: 'array',
                    items: { type: 'string' }
                  },
                  confidence: {
                    type: 'number',
                    description: 'Confidence score 0-1'
                  },
                  reasoning: {
                    type: 'string',
                    description: 'Brief explanation of classification'
                  }
                },
                required: ['category', 'suggested_priority', 'suggested_tags', 'confidence', 'reasoning']
              }
            }
          }
        ],
        tool_choice: { type: 'function', function: { name: 'classify_ticket' } }
      })
    })

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text()
      console.error('AI classification error:', errorText)
      return new Response(
        JSON.stringify({ error: 'AI classification failed', details: errorText }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const aiResult = await aiResponse.json()
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
    
    if (!toolCall) {
      return new Response(
        JSON.stringify({ error: 'No classification result' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const classification = JSON.parse(toolCall.function.arguments)

    // Optionally auto-apply classification if confidence is high
    if (classification.confidence >= 0.8) {
      const updates: Record<string, any> = {
        category: classification.category
      }

      // Only update priority if it would escalate (not downgrade)
      const priorityOrder = ['low', 'normal', 'high', 'critical']
      const currentPriorityIndex = priorityOrder.indexOf(ticket.priority)
      const suggestedPriorityIndex = priorityOrder.indexOf(classification.suggested_priority)
      
      if (suggestedPriorityIndex > currentPriorityIndex) {
        updates.priority = classification.suggested_priority
      }

      // Merge tags
      const currentTags = ticket.tags || []
      const newTags = [...new Set([...currentTags, ...classification.suggested_tags])]
      updates.tags = newTags

      await supabase
        .from('tickets')
        .update(updates)
        .eq('id', ticketId)

      // Log the auto-classification
      await supabase.from('ticket_activity_log').insert({
        ticket_id: ticketId,
        action: 'ai_classified',
        actor_type: 'system',
        metadata: {
          classification,
          auto_applied: true
        }
      })
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        classification,
        auto_applied: classification.confidence >= 0.8
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (err: any) {
    console.error('classify-ticket error:', err)
    return new Response(
      JSON.stringify({ error: err?.message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
