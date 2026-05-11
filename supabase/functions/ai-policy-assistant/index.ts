import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, policyContent, policyType, contractTypes, companyId } = await req.json();
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (action === "enhance") {
      // AI-powered policy text enhancement
      const policyTypeLabels: Record<string, string> = {
        instruction: "ISTRUZIONE (indica all'AI come comportarsi)",
        restriction: "RESTRIZIONE (vieta all'AI determinate azioni)",
        escalation: "REGOLA ESCALATION (definisce quando passare a un operatore)",
        response_template: "TEMPLATE RISPOSTA (fornisce risposte predefinite)"
      };

      const systemPrompt = `Sei un esperto nella creazione di policy per assistenti AI di customer support.
Il tuo compito è RIFORMULARE e POTENZIARE il testo di una policy per renderlo più efficace.

REGOLE:
1. Usa un formato IMPERATIVO e STRUTTURATO
2. Specifica QUANDO la regola si applica (condizioni)
3. Specifica COSA l'AI DEVE fare (azioni obbligatorie)
4. Specifica COSA l'AI NON DEVE fare (restrizioni)
5. Usa elenchi numerati per le azioni
6. Aggiungi esempi di frasi da usare se appropriato
7. Mantieni il significato originale ma rendilo più dettagliato
8. Scrivi SEMPRE in italiano

FORMATO OUTPUT CONSIGLIATO:
---
QUANDO: [condizioni di applicazione]

AZIONI OBBLIGATORIE:
1. [Prima azione]
2. [Seconda azione]
...

NON DEVI:
- [Cosa evitare]

FRASI SUGGERITE:
- "[Esempio frase 1]"
- "[Esempio frase 2]"
---`;

      const userPrompt = `Tipo policy: ${policyTypeLabels[policyType] || policyType}
${contractTypes?.length > 0 ? `Tipi contratto target: ${contractTypes.join(', ')}` : ''}

TESTO ORIGINALE DA MIGLIORARE:
"${policyContent}"

Riformula questo testo in modo più strutturato, imperativo e dettagliato. Mantieni lo stesso intento ma rendilo molto più chiaro per l'AI.`;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-5-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          max_tokens: 1500,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("AI gateway error:", response.status, errorText);
        throw new Error("Errore nel servizio AI");
      }

      const data = await response.json();
      const enhancedContent = data.choices?.[0]?.message?.content || policyContent;

      return new Response(
        JSON.stringify({ enhancedContent }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } else if (action === "suggest") {
      // Analyze past conversations and suggest policies
      if (!companyId) {
        throw new Error("companyId is required for suggestions");
      }

      // Fetch recent conversations with escalations or issues
      const { data: conversations } = await supabase
        .from('conversations')
        .select(`
          id,
          status,
          customer_name,
          created_at,
          messages:conversation_messages(role, content, created_at)
        `)
        .eq('company_id', companyId)
        .in('status', ['escalated', 'closed'])
        .order('created_at', { ascending: false })
        .limit(50);

      // Fetch existing policies to avoid duplicates
      const { data: existingPolicies } = await supabase
        .from('ai_chat_policies')
        .select('name, policy_content')
        .eq('company_id', companyId);

      // Fetch contract types in use
      const { data: contracts } = await supabase
        .from('contracts')
        .select('contract_type')
        .eq('company_id', companyId)
        .eq('status', 'attivo');

      const contractTypesInUse = [...new Set(contracts?.map(c => c.contract_type) || [])];

      // Prepare conversation summaries for AI analysis
      const conversationSummaries = conversations?.slice(0, 20).map(conv => {
        const msgs = (conv.messages as any[])?.slice(0, 10) || [];
        return {
          status: conv.status,
          messages: msgs.map((m: any) => `${m.role}: ${m.content?.substring(0, 200)}`).join('\n')
        };
      }) || [];

      const existingPolicyNames = existingPolicies?.map(p => p.name) || [];

      const systemPrompt = `Sei un esperto nella creazione di policy per assistenti AI di customer support nel settore stampanti/multifunzione.

Analizza le conversazioni passate e suggerisci 3-5 nuove policy che potrebbero migliorare le risposte dell'AI.

TIPI DI POLICY COMUNI NEL SETTORE:
1. Assistenza software a pagamento per noleggi (reinstallazione driver, configurazione rete dopo formattazione)
2. Gestione carnet ore (scalare ore per interventi)
3. Priorità SLA per contratti full-service
4. Upselling pacchetti assistenza per clienti senza contratto
5. Gestione richieste materiali di consumo
6. Escalation per problemi hardware critici
7. Comunicazione costi intervento prima di aprire ticket

POLICY GIÀ ESISTENTI (da NON suggerire):
${existingPolicyNames.join(', ') || 'Nessuna'}

TIPI CONTRATTO IN USO: ${contractTypesInUse.join(', ') || 'Vari'}`;

      const userPrompt = `Analizza queste conversazioni recenti e suggerisci policy utili:

${conversationSummaries.map((c, i) => `--- Conversazione ${i + 1} (${c.status}) ---\n${c.messages}`).join('\n\n')}

Rispondi in formato JSON con questo schema:
{
  "suggestions": [
    {
      "name": "Nome policy",
      "description": "Breve descrizione",
      "policy_type": "instruction|restriction|escalation|response_template",
      "suggested_content": "Contenuto suggerito della policy",
      "applies_to_contract_types": ["noleggio", "noleggio_finanziato"],
      "reason": "Perché questa policy sarebbe utile"
    }
  ]
}`;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-5-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("AI gateway error:", response.status, errorText);
        throw new Error("Errore nel servizio AI");
      }

      const data = await response.json();
      let suggestionsText = data.choices?.[0]?.message?.content || '{"suggestions":[]}';
      
      // Extract JSON from response (may be wrapped in markdown)
      const jsonMatch = suggestionsText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        suggestionsText = jsonMatch[0];
      }

      let suggestions = [];
      try {
        const parsed = JSON.parse(suggestionsText);
        suggestions = parsed.suggestions || [];
      } catch (e) {
        console.error("Failed to parse suggestions:", e);
        // Return predefined common suggestions as fallback
        suggestions = [
          {
            name: "Assistenza Software a Pagamento - Noleggio",
            description: "Avvisa che interventi software/rete sono a pagamento per noleggi",
            policy_type: "instruction",
            suggested_content: `QUANDO il cliente con contratto noleggio/noleggio_finanziato chiede:
- Configurazione scanner dopo formattazione PC
- Reinstallazione driver
- Problemi di rete/scansione
- Installazione su nuovo computer

DEVI:
1. AVVISARE SUBITO che questo intervento è A PAGAMENTO
2. INDICARE che riceverà un preventivo
3. CHIEDERE se vuole procedere
4. Solo dopo conferma, aprire il ticket`,
            applies_to_contract_types: ["noleggio", "noleggio_finanziato"],
            reason: "Evita malintesi sui costi degli interventi software"
          },
          {
            name: "Priorità Interventi Full Service",
            description: "Garantisce priorità massima ai clienti full service",
            policy_type: "instruction",
            suggested_content: `QUANDO un cliente full_service segnala un problema:

DEVI:
1. Riconoscere immediatamente il contratto premium
2. Assicurare intervento PRIORITARIO entro SLA
3. Menzionare i vantaggi del contratto
4. NON proporre soluzioni fai-da-te complesse, offri subito tecnico`,
            applies_to_contract_types: ["full_service"],
            reason: "Valorizza i clienti premium con trattamento dedicato"
          }
        ];
      }

      return new Response(
        JSON.stringify({ suggestions }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } else {
      throw new Error(`Unknown action: ${action}`);
    }

  } catch (error) {
    console.error("ai-policy-assistant error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
