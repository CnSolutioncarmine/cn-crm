import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface TicketRow {
  problem_description: string;
  solution_summary: string;
  machine_brand?: string;
  machine_model?: string;
}

interface ImportRequest {
  company_id: string;
  import_job_id: string;
  tickets: TicketRow[];
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { company_id, import_job_id, tickets }: ImportRequest = await req.json();

    if (!company_id || !import_job_id || !tickets) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    // Update job status to processing
    await supabase
      .from("ai_import_jobs")
      .update({ status: "processing" })
      .eq("id", import_job_id);

    for (let i = 0; i < tickets.length; i++) {
      const ticket = tickets[i];

      // Skip if no problem or solution
      if (!ticket.problem_description || ticket.problem_description.trim().length < 5) {
        skipped++;
        continue;
      }

      if (!ticket.solution_summary || ticket.solution_summary.trim().length < 5) {
        skipped++;
        continue;
      }

      // Extract keywords from problem description
      const keywords = extractKeywords(ticket.problem_description);

      try {
        // Check for existing similar solution
        const { data: existing } = await supabase
          .from("ai_learned_solutions")
          .select("id")
          .eq("company_id", company_id)
          .eq("machine_brand", ticket.machine_brand || "Generico")
          .eq("machine_model", ticket.machine_model || "Generico")
          .ilike("problem_description", `%${ticket.problem_description.slice(0, 50)}%`)
          .limit(1);

        if (existing && existing.length > 0) {
          // Update existing
          await supabase
            .from("ai_learned_solutions")
            .update({
              solution_summary: ticket.solution_summary,
              problem_keywords: keywords,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing[0].id);
          updated++;
        } else {
          // Create new
          const { error: insertError } = await supabase
            .from("ai_learned_solutions")
            .insert({
              company_id,
              machine_brand: ticket.machine_brand || "Generico",
              machine_model: ticket.machine_model || "Generico",
              problem_description: ticket.problem_description,
              solution_summary: ticket.solution_summary,
              problem_keywords: keywords,
              source_type: "imported",
              source_import_id: import_job_id,
              is_verified: false,
              confidence_score: 0.7,
              success_count: 0,
              failure_count: 0,
            });

          if (insertError) {
            errors.push(`Row ${i + 1}: ${insertError.message}`);
          } else {
            created++;
          }
        }
      } catch (err: any) {
        errors.push(`Row ${i + 1}: ${err.message}`);
      }

      // Update progress every 10 rows
      if (i % 10 === 0) {
        await supabase
          .from("ai_import_jobs")
          .update({ processed_rows: i + 1 })
          .eq("id", import_job_id);
      }
    }

    // Finalize job
    await supabase
      .from("ai_import_jobs")
      .update({
        status: "completed",
        processed_rows: tickets.length,
        solutions_created: created,
        solutions_updated: updated,
        skipped_rows: skipped,
        error_log: errors.length > 0 ? errors : null,
        completed_at: new Date().toISOString(),
      })
      .eq("id", import_job_id);

    return new Response(
      JSON.stringify({
        success: true,
        created,
        updated,
        skipped,
        errors: errors.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Import error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function extractKeywords(text: string): string[] {
  const stopWords = new Set([
    "il", "lo", "la", "i", "gli", "le", "un", "uno", "una",
    "di", "a", "da", "in", "con", "su", "per", "tra", "fra",
    "e", "o", "ma", "che", "non", "si", "è", "sono", "ha",
    "the", "a", "an", "is", "are", "was", "were", "be", "been",
    "and", "or", "but", "in", "on", "at", "to", "for", "of"
  ]);

  const words = text
    .toLowerCase()
    .replace(/[^a-zA-Z0-9àèéìòùÀÈÉÌÒÙ\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopWords.has(w));

  const unique = [...new Set(words)];
  return unique.slice(0, 10);
}
