import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface TicketData {
  id: string;
  subject: string;
  description: string;
  resolution_notes: string | null;
  suggested_solution: string | null;
  machine?: {
    brand: string;
    model: string;
  } | null;
  company_id: string | null;
}

interface LearnedSolution {
  machine_brand: string;
  machine_model: string;
  problem_keywords: string[];
  problem_description: string;
  solution_summary: string;
  detailed_steps: string | null;
  source_ticket_id: string;
  company_id: string | null;
}

// Extract keywords from text
function extractKeywords(text: string): string[] {
  const stopWords = new Set([
    'il', 'la', 'lo', 'i', 'gli', 'le', 'un', 'una', 'uno',
    'di', 'da', 'in', 'su', 'per', 'con', 'a', 'che', 'è', 'non',
    'ho', 'ha', 'sono', 'siamo', 'hanno', 'come', 'quando', 'dove',
    'cosa', 'questo', 'questa', 'quello', 'quella', 'mio', 'mia',
    'essere', 'fare', 'stato', 'stata', 'fatto', 'the', 'is', 'and', 'or'
  ]);

  const words = text.toLowerCase()
    .replace(/[^a-zA-Z0-9àèéìòùÀÈÉÌÒÙ\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 3 && !stopWords.has(w));

  // Count frequency
  const freq: Record<string, number> = {};
  for (const word of words) {
    freq[word] = (freq[word] || 0) + 1;
  }

  // Return top 10 keywords by frequency
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word]) => word);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { ticket_id } = await req.json();

    if (!ticket_id) {
      return new Response(
        JSON.stringify({ error: "ticket_id required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("OPENAI_API_KEY");

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch ticket with machine info
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select(`
        id,
        subject,
        description,
        resolution_notes,
        suggested_solution,
        company_id,
        machine:machines(brand, model)
      `)
      .eq('id', ticket_id)
      .single();

    if (ticketError || !ticket) {
      console.error('Ticket not found:', ticketError);
      return new Response(
        JSON.stringify({ error: "Ticket not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Must have a machine and resolution
    if (!ticket.machine || (!ticket.resolution_notes && !ticket.suggested_solution)) {
      return new Response(
        JSON.stringify({ skipped: true, reason: "Missing machine or resolution" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const machineData = ticket.machine as { brand: string; model: string };
    const problemText = `${ticket.subject}\n${ticket.description || ''}`;
    const solutionText = ticket.resolution_notes || ticket.suggested_solution || '';

    // Use AI to generate structured summary if available
    let solutionSummary = solutionText.substring(0, 500);
    let detailedSteps: string | null = null;

    if (lovableApiKey && solutionText.length > 50) {
      try {
        const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${lovableApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gpt-5-mini",
            messages: [
              {
                role: "system",
                content: `Sei un esperto tecnico. Data la descrizione di un problema e la sua risoluzione, genera:
1. Un riassunto breve della soluzione (max 200 caratteri)
2. I passaggi dettagliati in formato numerato

Rispondi SOLO in JSON con questo formato:
{"summary": "...", "steps": "1. ...\n2. ...\n3. ..."}`
              },
              {
                role: "user",
                content: `PROBLEMA:\n${problemText}\n\nRISOLUZIONE:\n${solutionText}`
              }
            ],
            max_tokens: 500
          }),
        });

        if (aiResponse.ok) {
          const aiData = await aiResponse.json();
          const content = aiData.choices?.[0]?.message?.content || '';
          
          try {
            // Parse JSON from response
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              solutionSummary = parsed.summary || solutionSummary;
              detailedSteps = parsed.steps || null;
            }
          } catch {
            console.log('Could not parse AI response, using original text');
          }
        }
      } catch (error) {
        console.error('AI processing error:', error);
      }
    }

    // Extract keywords
    const keywords = extractKeywords(problemText);

    // Check if similar solution already exists
    const { data: existing } = await supabase
      .from('ai_learned_solutions')
      .select('id, success_count')
      .eq('machine_brand', machineData.brand)
      .eq('machine_model', machineData.model)
      .overlaps('problem_keywords', keywords.slice(0, 3))
      .maybeSingle();

    if (existing) {
      // Increment success count for existing solution
      await supabase
        .from('ai_learned_solutions')
        .update({ 
          success_count: (existing.success_count || 1) + 1,
          updated_at: new Date().toISOString()
        })
        .eq('id', existing.id);

      return new Response(
        JSON.stringify({ 
          action: "incremented", 
          solution_id: existing.id,
          new_count: (existing.success_count || 1) + 1
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create new learned solution
    const newSolution: LearnedSolution = {
      machine_brand: machineData.brand,
      machine_model: machineData.model,
      problem_keywords: keywords,
      problem_description: problemText.substring(0, 1000),
      solution_summary: solutionSummary,
      detailed_steps: detailedSteps,
      source_ticket_id: ticket.id,
      company_id: ticket.company_id
    };

    const { data: inserted, error: insertError } = await supabase
      .from('ai_learned_solutions')
      .insert(newSolution)
      .select('id')
      .single();

    if (insertError) {
      console.error('Insert error:', insertError);
      return new Response(
        JSON.stringify({ error: "Failed to save solution" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Learned solution created: ${inserted.id} from ticket ${ticket_id}`);

    return new Response(
      JSON.stringify({ 
        action: "created", 
        solution_id: inserted.id,
        keywords 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in learn-from-ticket:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
