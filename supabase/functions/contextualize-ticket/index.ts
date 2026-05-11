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
    const lovableApiKey = Deno.env.get('OPENAI_API_KEY')
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    const { ticketId, machineId, description, title } = await req.json()

    // Gather context data
    const context: Record<string, any> = {}

    // Get machine details and history
    if (machineId) {
      const { data: machine } = await supabase
        .from('machines')
        .select(`
          *,
          clients(company_name, client_tier, sla_multiplier)
        `)
        .eq('id', machineId)
        .single()
      
      context.machine = machine

      // Get machine manuals (parsed content + extracted images)
      const { data: manuals } = await supabase
        .from('machine_manuals')
        .select('id, file_name, manual_type, description, parsed_content, is_parsed, extracted_images, extraction_status')
        .eq('machine_id', machineId)
        .order('created_at', { ascending: false })
      
      context.manuals = manuals

      // Get recent meter readings
      const { data: readings } = await supabase
        .from('meter_readings')
        .select('*')
        .eq('machine_id', machineId)
        .order('reading_at', { ascending: false })
        .limit(10)
      
      context.recentReadings = readings

      // Get machine's contract
      const { data: contracts } = await supabase
        .from('contracts')
        .select('*')
        .eq('machine_id', machineId)
        .eq('status', 'attivo')
        .limit(1)
      
      context.activeContract = contracts?.[0]

      // Get fault history for this machine
      const { data: faultHistory } = await supabase
        .from('tickets')
        .select('id, title, description, priority, status, resolution_notes, created_at, closed_at')
        .eq('machine_id', machineId)
        .order('created_at', { ascending: false })
        .limit(20)
      
      context.faultHistory = faultHistory

      // Get machine history events
      const { data: machineHistory } = await supabase
        .from('machine_history')
        .select('*')
        .eq('machine_id', machineId)
        .order('event_date', { ascending: false })
        .limit(10)
      
      context.machineHistory = machineHistory
    }

    // Find similar tickets across all machines of same model
    if (context.machine?.model) {
      const { data: similarTickets } = await supabase
        .from('tickets')
        .select(`
          id, title, description, priority, status, resolution_notes,
          machines!inner(brand, model)
        `)
        .eq('machines.model', context.machine.model)
        .eq('status', 'chiuso')
        .order('created_at', { ascending: false })
        .limit(10)
      
      context.similarTickets = similarTickets
    }

    // Get relevant knowledge base articles
    const searchTerms = `${title || ''} ${description || ''} ${context.machine?.model || ''}`.toLowerCase()
    const { data: articles } = await supabase
      .from('knowledge_base_articles')
      .select('id, title, content, tags, category')
      .eq('status', 'published')
      .limit(5)
    
    // Filter articles that might be relevant
    context.relevantArticles = articles?.filter(a => {
      const articleText = `${a.title} ${a.content} ${a.tags?.join(' ') || ''}`.toLowerCase()
      return searchTerms.split(' ').some(term => term.length > 3 && articleText.includes(term))
    })

    // Calculate priority based on multiple factors
    const priorityFactors: Record<string, any> = {
      clientTier: context.machine?.clients?.client_tier || 'standard',
      slaMultiplier: context.machine?.clients?.sla_multiplier || 1,
      recentTicketCount: context.faultHistory?.length || 0,
      hasActiveContract: !!context.activeContract,
      contractType: context.activeContract?.contract_type,
      hasManual: (context.manuals?.length || 0) > 0
    }

    // Calculate fault frequency (tickets in last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    priorityFactors.recentFaultCount = context.faultHistory?.filter(
      (t: any) => new Date(t.created_at) > thirtyDaysAgo
    ).length || 0

    // Determine calculated priority
    let calculatedPriority = 'normale'
    if (priorityFactors.clientTier === 'enterprise' || priorityFactors.recentFaultCount >= 3) {
      calculatedPriority = 'alta'
    } else if (priorityFactors.clientTier === 'premium' || priorityFactors.recentFaultCount >= 2) {
      calculatedPriority = 'alta'
    } else if (priorityFactors.clientTier === 'basic') {
      calculatedPriority = 'bassa'
    }

    // Build manual content for AI analysis
    const parsedManuals = context.manuals?.filter((m: any) => m.is_parsed && m.parsed_content) || []
    const manualContent = parsedManuals.map((m: any) => 
      `--- MANUALE: ${m.file_name} (${m.manual_type}) ---\n${m.parsed_content?.substring(0, 8000)}`
    ).join('\n\n')

    // Collect all extracted images from manuals with their context
    const allManualImages: { name: string; url: string; context?: string }[] = []
    context.manuals?.forEach((m: any) => {
      if (m.extracted_images && Array.isArray(m.extracted_images)) {
        m.extracted_images.forEach((img: any) => {
          allManualImages.push({
            name: img.name,
            url: img.url,
            context: img.context
          })
        })
      }
    })

    // Use AI to suggest cause and solution
    let aiSuggestions = null
    if (lovableApiKey && (description || title)) {
      const hasManualText = manualContent.length > 0
      const hasManualImages = allManualImages.length > 0
      const hasAnyManualSignal = hasManualText || hasManualImages

      const aiPrompt = `Sei un esperto tecnico di stampanti e multifunzione. Analizza questo ticket di assistenza e fornisci suggerimenti.

TICKET:
Titolo: ${title || 'Non specificato'}
Descrizione: ${description || 'Non specificata'}
Macchina: ${context.machine?.brand || ''} ${context.machine?.model || ''}
Serial: ${context.machine?.serial_number || ''}

CONTESTO:
- Ultimo contatore BN: ${context.recentReadings?.[0]?.counter_bw || 'N/A'}
- Ultimo contatore Colore: ${context.recentReadings?.[0]?.counter_color || 'N/A'}
- Ticket precedenti su questa macchina: ${context.faultHistory?.length || 0}
- Guasti recenti (30gg): ${priorityFactors.recentFaultCount}

STORICO GUASTI RECENTI:
${context.faultHistory?.slice(0, 5).map((t: any) => 
  `- ${t.title}: ${t.resolution_notes || 'Non risolto'}`
).join('\n') || 'Nessuno'}

TICKET SIMILI SU STESSO MODELLO:
${context.similarTickets?.slice(0, 3).map((t: any) => 
  `- ${t.title}: ${t.resolution_notes || 'N/A'}`
).join('\n') || 'Nessuno'}

${hasAnyManualSignal ? `
MANUALI TECNICI DISPONIBILI:
${hasManualText ? manualContent : '[Testo manuale non disponibile: usa immagini e contesto macchina]'}

${hasManualImages ? `
IMMAGINI DISPONIBILI NEI MANUALI:
${allManualImages.slice(0, 20).map((img, i) => `[IMG_${i}] ${img.name}${img.context ? `: ${img.context.substring(0, 100)}` : ''}`).join('\n')}

Quando suggerisci soluzioni, indica quali immagini (IMG_0, IMG_1, ecc.) sono rilevanti per il problema.
` : ''}

IMPORTANTE: Se ci sono immagini, usale come riferimento visivo per indicare componenti/parti/cablaggi/posizioni. Se non c'è testo manuale, basati su immagini + storico + modello.
` : `
NOTA: Non sono disponibili manuali tecnici (né testo né immagini) per questa macchina. Fornisci suggerimenti basati sulla tua conoscenza generale di stampanti/multifunzione ${context.machine?.brand || ''} ${context.machine?.model || ''}.
`}

Fornisci una risposta strutturata con:
1. La causa probabile del problema (basata sui manuali se disponibili)
2. La soluzione suggerita passo-passo
3. Una checklist di verifiche da effettuare
4. Le parti/componenti da controllare
5. La complessità stimata dell'intervento
${hasManualImages ? '6. Gli indici delle immagini rilevanti (es: [0, 2, 5])' : ''}`

      try {
        const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${lovableApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-5-mini',
            messages: [
              { role: 'system', content: 'Sei un tecnico esperto di stampanti e multifunzione. Quando sono disponibili manuali tecnici, usali per fornire risposte precise e specifiche. Altrimenti, fornisci suggerimenti basati sulla tua conoscenza generale.' },
              { role: 'user', content: aiPrompt }
            ],
            tools: [{
              type: 'function',
              function: {
                name: 'provide_suggestions',
                description: 'Fornisce suggerimenti strutturati per il ticket',
                parameters: {
                  type: 'object',
                  properties: {
                    probable_cause: {
                      type: 'string',
                      description: 'Causa più probabile del problema'
                    },
                    suggested_solution: {
                      type: 'string',
                      description: 'Soluzione suggerita passo-passo'
                    },
                    checklist_items: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Checklist di verifiche da effettuare'
                    },
                    parts_to_check: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Parti/componenti da verificare o sostituire'
                    },
                    estimated_complexity: {
                      type: 'string',
                      enum: ['simple', 'medium', 'complex'],
                      description: 'Complessità stimata dell\'intervento'
                    },
                    confidence: {
                      type: 'number',
                      description: 'Confidenza nella diagnosi (0-1)'
                    },
                    based_on_manual: {
                      type: 'boolean',
                      description: 'Se i suggerimenti sono basati sul manuale tecnico'
                    },
                    manual_reference: {
                      type: 'string',
                      description: 'Riferimento alla sezione del manuale utilizzata (se applicabile)'
                    },
                    relevant_image_indices: {
                      type: 'array',
                      items: { type: 'number' },
                      description: 'Indici delle immagini rilevanti (es: [0, 2, 5])'
                    }
                  },
                  required: ['probable_cause', 'suggested_solution', 'checklist_items', 'confidence', 'based_on_manual']
                }
              }
            }],
            tool_choice: { type: 'function', function: { name: 'provide_suggestions' } }
          })
        })

        if (aiResponse.ok) {
          const aiResult = await aiResponse.json()
          const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0]
          if (toolCall) {
            aiSuggestions = JSON.parse(toolCall.function.arguments)
            
            // Map image indices to actual image URLs
            if (aiSuggestions.relevant_image_indices && allManualImages.length > 0) {
              aiSuggestions.reference_images = aiSuggestions.relevant_image_indices
                .filter((idx: number) => idx >= 0 && idx < allManualImages.length)
                .map((idx: number) => allManualImages[idx])
            }
          }
        } else {
          const errorText = await aiResponse.text()
          console.error('AI response error:', aiResponse.status, errorText)
        }
      } catch (aiError) {
        console.error('AI suggestion error:', aiError)
      }
    }

    // Update ticket with context if ticketId provided
    if (ticketId && aiSuggestions) {
      await supabase
        .from('tickets')
        .update({
          suggested_cause: aiSuggestions.probable_cause,
          suggested_solution: aiSuggestions.suggested_solution,
          ai_confidence: aiSuggestions.confidence,
          calculated_priority: calculatedPriority,
          priority_factors: priorityFactors,
          similar_tickets: context.similarTickets?.slice(0, 5).map((t: any) => t.id) || []
        })
        .eq('id', ticketId)

      // Create checklist items if provided
      if (aiSuggestions.checklist_items?.length > 0) {
        const { data: ticket } = await supabase
          .from('tickets')
          .select('company_id')
          .eq('id', ticketId)
          .single()

        // Delete existing AI-generated checklist items
        await supabase
          .from('ticket_checklist_items')
          .delete()
          .eq('ticket_id', ticketId)

        const checklistItems = aiSuggestions.checklist_items.map((item: string, index: number) => ({
          ticket_id: ticketId,
          company_id: ticket?.company_id,
          item_order: index,
          description: item
        }))

        await supabase
          .from('ticket_checklist_items')
          .insert(checklistItems)
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        context: {
          machine: context.machine,
          activeContract: context.activeContract,
          recentReadings: context.recentReadings,
          faultHistory: context.faultHistory?.slice(0, 5),
          similarTickets: context.similarTickets?.slice(0, 5),
          relevantArticles: context.relevantArticles,
          manuals: context.manuals?.map((m: any) => ({
            id: m.id,
            file_name: m.file_name,
            manual_type: m.manual_type,
            is_parsed: m.is_parsed
          }))
        },
        priorityFactors,
        calculatedPriority,
        aiSuggestions
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (err: any) {
    console.error('contextualize-ticket error:', err)
    return new Response(
      JSON.stringify({ error: err?.message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
