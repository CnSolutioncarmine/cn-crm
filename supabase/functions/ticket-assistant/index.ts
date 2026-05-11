import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface TicketContext {
  ticket: any;
  machine: any;
  client: any;
  contract: any;
  history: any[];
  manuals: any[];
  kbArticles: any[];
  similarTickets: any[];
}

const tools = [
  {
    type: "function",
    function: {
      name: "generate_report",
      description: "Genera un report di intervento tecnico strutturato",
      parameters: {
        type: "object",
        properties: {
          problem_description: { type: "string", description: "Descrizione del problema riscontrato" },
          solution_applied: { type: "string", description: "Soluzione applicata" },
          parts_used: { type: "array", items: { type: "string" }, description: "Ricambi utilizzati" },
          time_spent: { type: "string", description: "Tempo impiegato" },
          recommendations: { type: "string", description: "Raccomandazioni per il futuro" }
        },
        required: ["problem_description", "solution_applied"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "draft_email",
      description: "Crea una bozza email per il cliente",
      parameters: {
        type: "object",
        properties: {
          subject: { type: "string", description: "Oggetto email" },
          body: { type: "string", description: "Corpo email" },
          tone: { type: "string", enum: ["formal", "friendly", "technical"], description: "Tono email" }
        },
        required: ["subject", "body"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "suggest_parts",
      description: "Suggerisce ricambi necessari per la riparazione",
      parameters: {
        type: "object",
        properties: {
          parts: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                code: { type: "string" },
                priority: { type: "string", enum: ["high", "medium", "low"] },
                reason: { type: "string" }
              }
            }
          }
        },
        required: ["parts"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "create_checklist",
      description: "Crea una checklist di intervento personalizzata",
      parameters: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                step: { type: "number" },
                description: { type: "string" },
                category: { type: "string" }
              }
            }
          }
        },
        required: ["items"]
      }
    }
  }
];

async function getTicketContext(supabase: any, ticketId: string): Promise<TicketContext> {
  console.log("Fetching context for ticket:", ticketId);
  
  // Fetch ticket with related data
  const { data: ticket } = await supabase
    .from('tickets')
    .select(`
      *,
      machines:machine_id (
        id, brand, model, serial_number, installation_date,
        warranty_end_date, warranty_type, warranty_notes,
        current_counter_bw, current_counter_color
      ),
      clients:client_id (
        id, company_name, tech_contact_name, tech_contact_email, tech_contact_phone
      ),
      assigned_employee:assigned_to (
        id, first_name, last_name
      )
    `)
    .eq('id', ticketId)
    .single();

  if (!ticket) {
    return { ticket: null, machine: null, client: null, contract: null, history: [], manuals: [], kbArticles: [], similarTickets: [] };
  }

  // Fetch contract if machine has one
  let contract = null;
  if (ticket.machines?.id) {
    const { data: contractMachine } = await supabase
      .from('contract_machines')
      .select(`
        *,
        contracts:contract_id (
          id, contract_number, contract_type, status, start_date, end_date
        )
      `)
      .eq('machine_id', ticket.machines.id)
      .eq('contracts.status', 'attivo')
      .limit(1)
      .maybeSingle();
    
    contract = contractMachine?.contracts;
  }

  // Fetch ticket history for this machine
  const { data: history } = await supabase
    .from('tickets')
    .select('id, ticket_number, subject, description, status, created_at, closed_at')
    .eq('machine_id', ticket.machine_id)
    .neq('id', ticketId)
    .order('created_at', { ascending: false })
    .limit(10);

  // Fetch related manuals
  const { data: manuals } = await supabase
    .from('machine_manuals')
    .select('id, title, description, file_url, manual_type')
    .or(`brand.ilike.%${ticket.machines?.brand || ''}%,model.ilike.%${ticket.machines?.model || ''}%`)
    .limit(5);

  // Fetch relevant KB articles
  const searchTerms = `${ticket.subject} ${ticket.description}`.substring(0, 100);
  const { data: kbArticles } = await supabase
    .from('knowledge_base_articles')
    .select('id, title, content, category, helpful_count')
    .textSearch('title', searchTerms, { type: 'websearch' })
    .limit(5);

  // Fetch similar resolved tickets
  const { data: similarTickets } = await supabase
    .from('tickets')
    .select('id, ticket_number, subject, description, resolution_notes, closed_at')
    .eq('status', 'chiuso')
    .neq('id', ticketId)
    .textSearch('subject', ticket.subject?.split(' ').slice(0, 3).join(' ') || '', { type: 'websearch' })
    .limit(5);

  return {
    ticket,
    machine: ticket.machines,
    client: ticket.clients,
    contract,
    history: history || [],
    manuals: manuals || [],
    kbArticles: kbArticles || [],
    similarTickets: similarTickets || []
  };
}

function buildSystemPrompt(context: TicketContext): string {
  const { ticket, machine, client, contract, history, manuals, kbArticles, similarTickets } = context;
  
  let prompt = `Sei un assistente AI esperto per il supporto tecnico. Aiuti i tecnici a risolvere problemi con stampanti, multifunzione e apparecchiature IT.

## Contesto Ticket Corrente
- **Numero Ticket**: ${ticket?.ticket_number || 'N/A'}
- **Oggetto**: ${ticket?.subject || 'N/A'}
- **Descrizione**: ${ticket?.description || 'Nessuna descrizione'}
- **Priorità**: ${ticket?.priority || 'normale'}
- **Stato**: ${ticket?.status || 'N/A'}
- **Tipo**: ${ticket?.ticket_type || 'N/A'}
`;

  if (machine) {
    prompt += `
## Macchina
- **Marca/Modello**: ${machine.brand} ${machine.model}
- **Seriale**: ${machine.serial_number || 'N/A'}
- **Data Installazione**: ${machine.installation_date || 'N/A'}
- **Contatore B/N**: ${machine.current_counter_bw || 0}
- **Contatore Colore**: ${machine.current_counter_color || 0}
`;
    if (machine.warranty_end_date) {
      prompt += `- **Garanzia**: ${machine.warranty_type || 'Standard'} fino al ${machine.warranty_end_date}\n`;
    }
  }

  if (client) {
    prompt += `
## Cliente
- **Ragione Sociale**: ${client.company_name}
- **Contatto Tecnico**: ${client.tech_contact_name || 'N/A'} (${client.tech_contact_email || ''})
`;
  }

  if (contract) {
    prompt += `
## Contratto Attivo
- **Numero**: ${contract.contract_number}
- **Tipo**: ${contract.contract_type}
- **Scadenza**: ${contract.end_date || 'N/A'}
`;
  }

  if (history.length > 0) {
    prompt += `
## Storico Interventi (ultimi ${history.length})
${history.map(h => `- [${h.ticket_number}] ${h.subject} - ${h.status} (${new Date(h.created_at).toLocaleDateString('it-IT')})`).join('\n')}
`;
  }

  if (kbArticles && kbArticles.length > 0) {
    prompt += `
## Articoli Knowledge Base Rilevanti
${kbArticles.map(a => `- **${a.title}**: ${a.content?.substring(0, 150)}...`).join('\n')}
`;
  }

  if (similarTickets && similarTickets.length > 0) {
    prompt += `
## Ticket Simili Risolti
${similarTickets.map(t => `- [${t.ticket_number}] ${t.subject}
  Risoluzione: ${t.resolution_notes?.substring(0, 200) || 'Non specificata'}`).join('\n')}
`;
  }

  if (manuals && manuals.length > 0) {
    prompt += `
## Manuali Disponibili
${manuals.map(m => `- ${m.title} (${m.manual_type})`).join('\n')}
`;
  }

  prompt += `
## Istruzioni
1. Rispondi sempre in italiano
2. Basa le tue risposte sul contesto fornito sopra
3. Quando suggerisci soluzioni, cita le fonti (manuali, ticket precedenti, KB)
4. Se non hai informazioni sufficienti, chiedi chiarimenti
5. Puoi usare i tool disponibili per generare report, email, suggerire ricambi o creare checklist
6. Sii conciso ma completo nelle risposte
7. Per ogni risposta, indica le fonti utilizzate in formato JSON alla fine: {"sources": [...]}
`;

  return prompt;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { ticketId, messages, conversationId, action } = await req.json();
    
    if (!ticketId) {
      return new Response(
        JSON.stringify({ error: 'ticketId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader || '' } } }
    );

    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    // Get ticket context
    const context = await getTicketContext(supabaseClient, ticketId);
    if (!context.ticket) {
      return new Response(
        JSON.stringify({ error: 'Ticket not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const systemPrompt = buildSystemPrompt(context);
    
    // Build messages array
    const aiMessages = [
      { role: 'system', content: systemPrompt },
      ...(messages || [])
    ];

    // Handle quick actions
    if (action) {
      let actionPrompt = '';
      switch (action) {
        case 'suggest_solution':
          actionPrompt = 'Analizza il problema descritto e suggerisci le possibili soluzioni, ordinandole per probabilità di successo. Cita le fonti.';
          break;
        case 'generate_report':
          actionPrompt = 'Genera un report di intervento strutturato basato sulle informazioni disponibili. Usa il tool generate_report.';
          break;
        case 'draft_email':
          actionPrompt = 'Crea una bozza email professionale per aggiornare il cliente sullo stato del ticket. Usa il tool draft_email.';
          break;
        case 'summarize':
          actionPrompt = 'Fornisci un riepilogo completo della situazione: problema, storico, stato attuale e prossimi passi consigliati.';
          break;
        case 'suggest_parts':
          actionPrompt = 'In base al problema descritto, suggerisci quali ricambi potrebbero essere necessari. Usa il tool suggest_parts.';
          break;
        default:
          actionPrompt = messages?.[messages.length - 1]?.content || 'Come posso aiutarti?';
      }
      aiMessages.push({ role: 'user', content: actionPrompt });
    }

    console.log("Calling Lovable AI with", aiMessages.length, "messages");

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-5-mini',
        messages: aiMessages,
        tools: tools,
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    // Stream the response
    return new Response(response.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    console.error('Error in ticket-assistant:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
