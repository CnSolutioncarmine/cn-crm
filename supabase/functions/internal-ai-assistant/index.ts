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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");

    if (!openaiApiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    // Validate JWT authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = claimsData.claims.sub as string;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { message, conversationHistory, companyId } = await req.json();

    // Verify user belongs to the requested company
    if (companyId) {
      const { data: membership } = await supabase
        .from("company_memberships")
        .select("id")
        .eq("user_id", userId)
        .eq("company_id", companyId)
        .maybeSingle();

      if (!membership) {
        return new Response(
          JSON.stringify({ error: "Forbidden: not a member of this company" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    if (!message) {
      return new Response(
        JSON.stringify({ error: "Message is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get company info for assistant name
    let assistantName = "Sara";
    if (companyId) {
      const { data: company } = await supabase
        .from("companies")
        .select("ai_assistant_name, name")
        .eq("id", companyId)
        .single();

      if (company?.ai_assistant_name) {
        assistantName = company.ai_assistant_name;
      }
    }

    // Gather context from Knowledge Base
    let kbContext = "";
    if (companyId) {
      // Search in ai_learned_solutions
      const { data: solutions } = await supabase
        .from("ai_learned_solutions")
        .select("problem_description, solution_summary, machine_brand, machine_model")
        .eq("company_id", companyId)
        .eq("is_verified", true)
        .limit(10);

      if (solutions && solutions.length > 0) {
        kbContext += "\n\n--- SOLUZIONI DALLA KNOWLEDGE BASE ---\n";
        solutions.forEach((s, i) => {
          kbContext += `${i + 1}. [${s.machine_brand} ${s.machine_model}] ${s.problem_description}\n   Soluzione: ${s.solution_summary}\n`;
        });
      }

      // Search in knowledge base articles
      const { data: articles } = await supabase
        .from("knowledge_base")
        .select("title, content, category")
        .eq("company_id", companyId)
        .limit(5);

      if (articles && articles.length > 0) {
        kbContext += "\n\n--- ARTICOLI KNOWLEDGE BASE ---\n";
        articles.forEach((a, i) => {
          kbContext += `${i + 1}. [${a.category}] ${a.title}\n   ${a.content?.substring(0, 200)}...\n`;
        });
      }
    }

    // Build system prompt
    const systemPrompt = `Sei ${assistantName}, l'assistente AI interno dell'azienda. Il tuo ruolo è supportare i tecnici e dipendenti con:

1. **Supporto Tecnico**: Rispondi a domande su procedure, errori stampanti, manutenzione
2. **Knowledge Base**: Usa le informazioni dalla KB aziendale per risposte accurate
3. **Suggerimenti**: Proponi soluzioni basate su casi risolti precedentemente

LINEE GUIDA:
- Rispondi sempre in italiano
- Sii conciso ma completo
- Se non conosci una risposta, ammettilo e suggerisci di consultare un collega senior
- Usa formattazione markdown per liste e codici errore
- Cita le fonti quando usi informazioni dalla KB

CONTESTO DISPONIBILE:
${kbContext || "Nessun contesto aggiuntivo dalla Knowledge Base."}`;

    // Build messages array
    const messages = [
      { role: "system", content: systemPrompt },
      ...(conversationHistory || []).slice(-10), // Keep last 10 messages for context
      { role: "user", content: message },
    ];

    // Call OpenAI API
    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages,
        max_tokens: 1000,
        temperature: 0.7,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI Gateway error:", aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI Gateway error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const responseContent = aiData.choices?.[0]?.message?.content || "Mi dispiace, non ho potuto elaborare la richiesta.";

    return new Response(
      JSON.stringify({
        response: responseContent,
        assistantName,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Internal AI Assistant error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
