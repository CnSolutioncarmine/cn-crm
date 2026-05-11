import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface SuggestionOutput {
  name: string;
  type: 'upsell' | 'crosssell' | 'offer' | 'bundle' | 'product_pitch' | 'price_objection';
  trigger_keywords: string[];
  response_template: string;
  products_to_suggest?: any[];
  confidence_score: number;
  reason: string;
  source_insight: string;
}

interface ConversationSummary {
  id: string;
  cart_value: number;
  message_count: number;
  keywords: string[];
  products_mentioned: string[];
  successful: boolean;
}

function extractKeywords(messages: any[]): string[] {
  const keywords = new Set<string>();
  const stopWords = ['il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'una', 'e', 'o', 'ma', 'che', 'di', 'a', 'da', 'in', 'su', 'per', 'con', 'non', 'si', 'come', 'anche', 'più', 'sono', 'essere', 'avere', 'fare', 'questo', 'quello', 'tutto', 'molto', 'cosa', 'dove', 'quando', 'perché', 'ho', 'hai', 'ha', 'vorrei', 'voglio', 'cerco', 'mi', 'ti', 'ci', 'vi', 'si'];
  
  messages.forEach(msg => {
    if (msg.role === 'user' && msg.content) {
      const words = msg.content.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter((w: string) => w.length > 3 && !stopWords.includes(w));
      words.forEach((w: string) => keywords.add(w));
    }
  });
  
  return Array.from(keywords).slice(0, 20);
}

function summarizeConversations(conversations: any[]): ConversationSummary[] {
  return conversations.map(conv => ({
    id: conv.id,
    cart_value: conv.cart_value || 0,
    message_count: conv.message_count || conv.messages?.length || 0,
    keywords: extractKeywords(conv.messages || []),
    products_mentioned: [],
    successful: conv.conversion_completed || false,
  }));
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Read request body ONCE (Deno bodies are single-consume)
    const body = await req.json().catch((e) => {
      console.error("Request body parse error:", e);
      return null;
    });

    if (!body) {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { action, companyId, suggestionId } = body as {
      action?: string;
      companyId?: string;
      suggestionId?: string;
    };

    if (!companyId) {
      return new Response(JSON.stringify({ error: "companyId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    switch (action) {
      case "analyze":
      case "suggest": {
        // 1. Fetch successful conversations
        const { data: successfulConvs } = await supabase
          .from('sales_ai_conversations')
          .select(`
            id, cart_value, conversion_completed, message_count,
            messages:sales_ai_messages(role, content, created_at)
          `)
          .eq('company_id', companyId)
          .eq('conversion_completed', true)
          .order('created_at', { ascending: false })
          .limit(50);

        // 2. Fetch failed conversations for comparison
        const { data: failedConvs } = await supabase
          .from('sales_ai_conversations')
          .select(`
            id, cart_value, conversion_completed, message_count,
            messages:sales_ai_messages(role, content, created_at)
          `)
          .eq('company_id', companyId)
          .eq('conversion_completed', false)
          .gte('message_count', 5)
          .limit(30);

        // 3. Get existing strategies to avoid duplicates
        const { data: existingStrategies } = await supabase
          .from('ai_sales_training')
          .select('name, trigger_keywords, training_type')
          .eq('company_id', companyId);

        const successfulSummary = summarizeConversations(successfulConvs || []);
        const failedSummary = summarizeConversations(failedConvs || []);

        // 4. Prepare AI prompt
        const systemPrompt = `Sei un esperto di strategie di vendita per e-commerce B2B.

Analizza le conversazioni di vendita passate e identifica pattern di successo.

TIPI DI STRATEGIA DISPONIBILI:
- upsell: Proporre versioni premium o quantità maggiori
- crosssell: Suggerire prodotti complementari
- bundle: Creare pacchetti con sconto
- offer: Promozioni temporanee
- product_pitch: Presentazione proattiva prodotti
- price_objection: Gestione obiezioni prezzo

STRATEGIE GIÀ ESISTENTI (da NON duplicare):
${existingStrategies?.map(s => `- ${s.name} (${s.training_type})`).join('\n') || 'Nessuna'}

Genera 3-5 suggerimenti NUOVI e DIVERSI dalle strategie esistenti.

RISPONDI SOLO CON UN JSON VALIDO in questo formato:
{
  "suggestions": [
    {
      "name": "Nome della strategia",
      "type": "upsell|crosssell|bundle|offer|product_pitch|price_objection",
      "trigger_keywords": ["parola1", "parola2"],
      "response_template": "Template della risposta che l'AI userà",
      "confidence_score": 85,
      "reason": "Motivazione del suggerimento",
      "source_insight": "Pattern rilevato dalle conversazioni"
    }
  ]
}`;

        const userPrompt = `CONVERSAZIONI CON CONVERSIONE (${successfulSummary.length}):
${successfulSummary.slice(0, 10).map(c => `- Carrello: €${c.cart_value}, Keywords: ${c.keywords.slice(0, 10).join(', ')}`).join('\n')}

CONVERSAZIONI FALLITE (${failedSummary.length}):
${failedSummary.slice(0, 5).map(c => `- Carrello: €${c.cart_value}, Keywords: ${c.keywords.slice(0, 10).join(', ')}`).join('\n')}

Analizza i pattern e genera suggerimenti per migliorare le vendite.`;

        // 5. Call AI
        const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
        if (!OPENAI_API_KEY) {
          throw new Error("OPENAI_API_KEY is not configured");
        }

        const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: "gpt-5-mini",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.7,
            max_tokens: 2000,
          }),
        });

        if (!aiResponse.ok) {
          throw new Error(`AI request failed: ${aiResponse.status}`);
        }

        const aiResult = await aiResponse.json();
        const aiContent = aiResult.choices?.[0]?.message?.content || "";

        // 6. Parse AI response
        let suggestions: SuggestionOutput[] = [];
        try {
          const jsonMatch = aiContent.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            suggestions = parsed.suggestions || [];
          }
        } catch (parseError) {
          console.error("Error parsing AI response:", parseError);
          // Generate fallback suggestions based on data analysis
          suggestions = generateFallbackSuggestions(successfulSummary, failedSummary);
        }

        // 7. Save suggestions to database
        const savedSuggestions = [];
        for (const suggestion of suggestions) {
          const { data: saved, error } = await supabase
            .from('ai_sales_strategy_suggestions')
            .insert({
              company_id: companyId,
              suggestion_type: suggestion.type,
              name: suggestion.name,
              description: suggestion.reason,
              trigger_keywords: suggestion.trigger_keywords,
              response_template: suggestion.response_template,
              products_to_suggest: suggestion.products_to_suggest || [],
              confidence_score: suggestion.confidence_score,
              source_insight: suggestion.source_insight,
              status: 'pending',
            })
            .select()
            .single();

          if (!error && saved) {
            savedSuggestions.push(saved);
          }
        }

        return new Response(JSON.stringify({
          success: true,
          suggestions: savedSuggestions,
          analyzed: {
            successful: successfulSummary.length,
            failed: failedSummary.length,
          },
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "apply": {
        
        // Get the suggestion
        const { data: suggestion, error: fetchError } = await supabase
          .from('ai_sales_strategy_suggestions')
          .select('*')
          .eq('id', suggestionId)
          .single();

        if (fetchError || !suggestion) {
          return new Response(JSON.stringify({ error: "Suggestion not found" }), {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        // Create the training
        const { data: training, error: createError } = await supabase
          .from('ai_sales_training')
          .insert({
            company_id: companyId,
            name: suggestion.name,
            training_type: suggestion.suggestion_type,
            trigger_keywords: suggestion.trigger_keywords,
            response_template: suggestion.response_template,
            products_to_suggest: suggestion.products_to_suggest,
            description: suggestion.description,
            is_active: true,
            priority: 50,
          })
          .select()
          .single();

        if (createError) {
          return new Response(JSON.stringify({ error: createError.message }), {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        // Update suggestion status
        await supabase
          .from('ai_sales_strategy_suggestions')
          .update({
            status: 'applied',
            applied_training_id: training.id,
            processed_at: new Date().toISOString(),
          })
          .eq('id', suggestionId);

        return new Response(JSON.stringify({
          success: true,
          training,
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "dismiss": {
        await supabase
          .from('ai_sales_strategy_suggestions')
          .update({
            status: 'dismissed',
            processed_at: new Date().toISOString(),
          })
          .eq('id', suggestionId);

        return new Response(JSON.stringify({ success: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "auto_apply": {
        // Get auto-apply settings
        const { data: settings } = await supabase
          .from('ai_sales_auto_apply_settings')
          .select('*')
          .eq('company_id', companyId)
          .single();

        if (!settings?.is_enabled) {
          return new Response(JSON.stringify({
            success: false,
            message: "Auto-apply is disabled",
          }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        // Get pending suggestions above threshold
        const { data: suggestions } = await supabase
          .from('ai_sales_strategy_suggestions')
          .select('*')
          .eq('company_id', companyId)
          .eq('status', 'pending')
          .gte('confidence_score', settings.min_confidence_threshold)
          .in('suggestion_type', settings.allowed_types || ['upsell', 'crosssell', 'bundle'])
          .limit(settings.daily_limit || 3);

        const applied = [];
        for (const suggestion of suggestions || []) {
          const { data: training, error } = await supabase
            .from('ai_sales_training')
            .insert({
              company_id: companyId,
              name: suggestion.name,
              training_type: suggestion.suggestion_type,
              trigger_keywords: suggestion.trigger_keywords,
              response_template: suggestion.response_template,
              products_to_suggest: suggestion.products_to_suggest,
              description: suggestion.description,
              is_active: true,
              priority: 50,
            })
            .select()
            .single();

          if (!error && training) {
            await supabase
              .from('ai_sales_strategy_suggestions')
              .update({
                status: 'applied',
                auto_applied: true,
                applied_training_id: training.id,
                processed_at: new Date().toISOString(),
              })
              .eq('id', suggestion.id);

            applied.push(training);
          }
        }

        return new Response(JSON.stringify({
          success: true,
          applied_count: applied.length,
          applied,
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }
  } catch (error) {
    console.error("Error in ai-sales-strategy-assistant:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function generateFallbackSuggestions(
  successful: ConversationSummary[],
  failed: ConversationSummary[]
): SuggestionOutput[] {
  const suggestions: SuggestionOutput[] = [];

  // Analyze keyword frequency in successful vs failed
  const successKeywords: Record<string, number> = {};
  const failKeywords: Record<string, number> = {};

  successful.forEach(c => {
    c.keywords.forEach(k => {
      successKeywords[k] = (successKeywords[k] || 0) + 1;
    });
  });

  failed.forEach(c => {
    c.keywords.forEach(k => {
      failKeywords[k] = (failKeywords[k] || 0) + 1;
    });
  });

  // Find keywords that appear more in successful conversations
  const successOnlyKeywords = Object.entries(successKeywords)
    .filter(([k, count]) => count > 2 && (!failKeywords[k] || count > failKeywords[k] * 2))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k]) => k);

  if (successOnlyKeywords.length > 0) {
    suggestions.push({
      name: "Upsell Prodotti Popolari",
      type: "upsell",
      trigger_keywords: successOnlyKeywords,
      response_template: `Ottima scelta! Per questo tipo di prodotto, molti clienti preferiscono la versione premium. Vuoi che ti mostri le opzioni disponibili?`,
      confidence_score: 75,
      reason: "Basato su keywords frequenti nelle vendite concluse",
      source_insight: `Keywords come "${successOnlyKeywords.join(', ')}" appaiono spesso nelle conversazioni con conversione`,
    });
  }

  // Check cart values
  const avgSuccessCart = successful.reduce((sum, c) => sum + c.cart_value, 0) / (successful.length || 1);
  const avgFailCart = failed.reduce((sum, c) => sum + c.cart_value, 0) / (failed.length || 1);

  if (avgSuccessCart > avgFailCart * 1.5) {
    suggestions.push({
      name: "Bundle per Aumentare Valore Carrello",
      type: "bundle",
      trigger_keywords: ["ordine", "acquisto", "carrello"],
      response_template: `Ti propongo un bundle speciale: acquistando insieme questi prodotti risparmi il 10%! Vuoi che ti mostri i dettagli?`,
      confidence_score: 70,
      reason: "Carrelli più alti hanno maggior tasso di conversione",
      source_insight: `Carrello medio conversioni: €${avgSuccessCart.toFixed(0)} vs fallimenti: €${avgFailCart.toFixed(0)}`,
    });
  }

  // Default suggestion if none generated
  if (suggestions.length === 0) {
    suggestions.push({
      name: "Cross-sell Prodotti Complementari",
      type: "crosssell",
      trigger_keywords: ["toner", "cartuccia", "stampante"],
      response_template: "Ho notato che stai acquistando questo prodotto. Ti consiglio di aggiungere anche {prodotto_complementare} che è spesso acquistato insieme!",
      confidence_score: 60,
      reason: "Suggerimento base per aumentare vendite",
      source_insight: "Pattern di cross-selling standard per e-commerce B2B",
    });
  }

  return suggestions;
}
