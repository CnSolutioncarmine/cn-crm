import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface Message {
  role: "user" | "assistant";
  content: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { conversationId, recentMessages } = await req.json();

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch conversation context
    let conversationContext = "";
    if (conversationId) {
      const { data: conversation } = await supabase
        .from("customer_ai_conversations")
        .select("customer_name, serial_number, machine_brand, machine_model, contract_status")
        .eq("id", conversationId)
        .single();

      if (conversation) {
        conversationContext = `
Cliente: ${conversation.customer_name || "Anonimo"}
Macchina: ${conversation.machine_brand || ""} ${conversation.machine_model || ""} (Matricola: ${conversation.serial_number || "N/D"})
Stato contratto: ${conversation.contract_status || "sconosciuto"}
`;
      }
    }

    // Fetch canned responses for context
    const { data: cannedResponses } = await supabase
      .from("canned_responses")
      .select("title, content, category")
      .eq("is_active", true)
      .order("usage_count", { ascending: false })
      .limit(10);

    const cannedContext = cannedResponses?.length
      ? `\nRisposte predefinite disponibili (per riferimento stilistico):\n${cannedResponses.map((r) => `- ${r.title}: "${r.content.slice(0, 100)}..."`).join("\n")}`
      : "";

    // Fetch recent similar conversations for learning
    const { data: recentConversations } = await supabase
      .from("customer_ai_messages")
      .select("content, role")
      .eq("role", "assistant")
      .not("sent_by_user_id", "is", null) // Only operator messages
      .order("created_at", { ascending: false })
      .limit(20);

    const operatorExamples = recentConversations?.length
      ? `\nEsempi di risposte recenti degli operatori:\n${recentConversations.slice(0, 5).map((m) => `"${m.content.slice(0, 150)}..."`).join("\n")}`
      : "";

    // Build the messages for analysis
    const messagesForAnalysis = (recentMessages || [])
      .slice(-6) // Last 6 messages for context
      .map((m: Message) => `${m.role === "user" ? "Cliente" : "Assistente"}: ${m.content}`)
      .join("\n");

    const systemPrompt = `Sei un assistente che genera risposte rapide per un operatore di supporto tecnico.
Analizza la conversazione e genera 3-4 risposte brevi e professionali che l'operatore potrebbe usare.

Regole:
- Risposte concise (max 2 frasi ciascuna)
- Tono professionale ma cordiale
- Risposte contestualizzate al problema del cliente
- Includi almeno una risposta che chiede chiarimenti
- Includi almeno una risposta risolutiva se possibile
- In italiano

${conversationContext}
${cannedContext}
${operatorExamples}`;

    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-5-mini",
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: `Conversazione recente:\n${messagesForAnalysis}\n\nGenera 3-4 risposte rapide che l'operatore potrebbe inviare al cliente.`,
            },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "generate_replies",
                description: "Genera risposte rapide per l'operatore",
                parameters: {
                  type: "object",
                  properties: {
                    replies: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          text: {
                            type: "string",
                            description: "Il testo della risposta",
                          },
                          type: {
                            type: "string",
                            enum: ["greeting", "question", "solution", "followup", "closing"],
                            description: "Tipo di risposta",
                          },
                        },
                        required: ["text", "type"],
                      },
                    },
                  },
                  required: ["replies"],
                },
              },
            },
          ],
          tool_choice: { type: "function", function: { name: "generate_replies" } },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded", replies: [] }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    
    let replies: { text: string; type: string }[] = [];
    
    // Extract from tool call
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      try {
        const args = JSON.parse(toolCall.function.arguments);
        replies = args.replies || [];
      } catch (e) {
        console.error("Failed to parse tool call arguments:", e);
      }
    }

    return new Response(JSON.stringify({ replies }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error generating quick replies:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        replies: [] 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
