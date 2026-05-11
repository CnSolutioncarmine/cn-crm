import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface DiagnosisRequest {
  ticketId?: string;
  symptom: string;
  machineBrand?: string | null;
  machineModel?: string | null;
  errorCode?: string | null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as DiagnosisRequest;
    const { symptom, machineBrand, machineModel, errorCode, ticketId } = body;

    if (!symptom || symptom.trim().length < 3) {
      return new Response(
        JSON.stringify({ error: "Sintomo richiesto (min 3 caratteri)" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) throw new Error("LOVABLE_API_KEY missing");

    const supabase = createClient(supabaseUrl, supabaseKey);
    const symLower = symptom.toLowerCase();
    const symTokens = symLower.split(/\s+/).filter((t) => t.length > 3).slice(0, 6);

    // 1. Soluzioni apprese (verified)
    let solQ = supabase
      .from("ai_learned_solutions")
      .select("problem_description, solution_summary, detailed_steps, machine_brand, machine_model")
      .eq("is_verified", true)
      .limit(5);
    if (machineBrand) solQ = solQ.ilike("machine_brand", `%${machineBrand}%`);
    const { data: solutions } = await solQ;

    // 2. Articoli KB (full-text-ish con OR su title/content)
    let kbContext = "";
    if (symptom) {
      const term = symptom.slice(0, 60).replace(/[%,]/g, " ");
      const { data: articles } = await supabase
        .from("knowledge_base_articles")
        .select("id, title, content, category")
        .or(`title.ilike.%${term}%,content.ilike.%${term}%`)
        .eq("is_draft", false)
        .limit(4);
      if (articles?.length) {
        kbContext += "\n\n## Articoli KB pertinenti:\n";
        for (const a of articles) {
          kbContext += `- [${a.category ?? "generale"}] ${a.title}\n  ${(a.content ?? "").slice(0, 300)}\n`;
        }
      }
    }

    // 3. Template intervento per modello/sintomo
    let templateContext = "";
    let likelyParts: string[] = [];
    if (machineModel || machineBrand) {
      let tQ = supabase
        .from("intervention_templates")
        .select("name, fault_type, steps, required_parts, estimated_duration_minutes")
        .eq("is_active", true)
        .limit(3);
      if (machineBrand) tQ = tQ.ilike("machine_brand", `%${machineBrand}%`);
      if (machineModel) tQ = tQ.ilike("machine_model", `%${machineModel}%`);
      const { data: templates } = await tQ;
      if (templates?.length) {
        templateContext += "\n\n## Template intervento simili:\n";
        for (const t of templates) {
          templateContext += `- ${t.name} (${t.fault_type ?? "generico"}, ~${t.estimated_duration_minutes ?? "?"}min)\n`;
          if (t.required_parts?.length) {
            likelyParts.push(...t.required_parts);
            templateContext += `  Parti tipiche: ${t.required_parts.join(", ")}\n`;
          }
        }
      }
    }

    // 4. Cerca consumabili candidati per modello + matcha tokens del sintomo nel name
    const { data: consumables } = await supabase
      .from("consumables")
      .select("id, sku, name, consumable_type, quantity, compatible_brands, compatible_models")
      .limit(200);
    const candidates: Array<{
      consumable_id: string;
      sku: string;
      name: string;
      stock: number;
      score: number;
      reason: string;
    }> = [];
    for (const c of consumables ?? []) {
      let score = 0;
      const reasons: string[] = [];
      if (machineBrand && c.compatible_brands?.some((b: string) => b.toLowerCase().includes(machineBrand.toLowerCase()))) {
        score += 2;
        reasons.push("brand compatibile");
      }
      if (machineModel && c.compatible_models?.some((m: string) => m.toLowerCase().includes(machineModel.toLowerCase()))) {
        score += 3;
        reasons.push("modello compatibile");
      }
      const nameLower = (c.name ?? "").toLowerCase();
      const tokenHits = symTokens.filter((t) => nameLower.includes(t)).length;
      if (tokenHits > 0) {
        score += tokenHits;
        reasons.push(`match sintomo (${tokenHits})`);
      }
      if (likelyParts.some((p) => p && (c.sku?.toLowerCase().includes(p.toLowerCase()) || nameLower.includes(p.toLowerCase())))) {
        score += 4;
        reasons.push("indicato in template");
      }
      if (score > 0) {
        candidates.push({
          consumable_id: c.id,
          sku: c.sku,
          name: c.name,
          stock: c.quantity ?? 0,
          score,
          reason: reasons.join(", "),
        });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    const topParts = candidates.slice(0, 5);

    // 5. Solutions context
    let solContext = "";
    if (solutions?.length) {
      solContext += "\n\n## Soluzioni storiche verificate:\n";
      for (const s of solutions) {
        solContext += `- ${s.problem_description}: ${s.solution_summary}\n`;
      }
    }

    // 6. Prompt AI per diagnosi strutturata
    const systemPrompt = `Sei un assistente diagnostico AI per fotocopiatrici/MFP.
Analizza sintomo + dati macchina + KB e produci una diagnosi guidata.
Rispondi SEMPRE in italiano, conciso e operativo per tecnico sul campo.`;

    const userPrompt = `## Macchina
Brand: ${machineBrand ?? "n/d"}
Modello: ${machineModel ?? "n/d"}
${errorCode ? `Codice errore: ${errorCode}` : ""}

## Sintomo riportato
${symptom}
${kbContext}${templateContext}${solContext}

${topParts.length ? `## Ricambi candidati pre-filtrati (per il tuo riferimento):\n${topParts.map((p) => `- ${p.sku} ${p.name} (stock:${p.stock}) — ${p.reason}`).join("\n")}` : ""}

Usa lo strumento \`return_diagnosis\` per restituire l'analisi strutturata.`;

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_diagnosis",
              description: "Diagnosi guidata strutturata",
              parameters: {
                type: "object",
                properties: {
                  probable_causes: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        cause: { type: "string" },
                        confidence: { type: "string", enum: ["alta", "media", "bassa"] },
                        rationale: { type: "string" },
                      },
                      required: ["cause", "confidence", "rationale"],
                    },
                  },
                  diagnostic_steps: {
                    type: "array",
                    items: { type: "string" },
                    description: "Passi che il tecnico deve eseguire in sequenza per confermare/risolvere",
                  },
                  recommended_parts: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        sku: { type: "string", description: "Vuoto se non identificato" },
                        name: { type: "string" },
                        reason: { type: "string" },
                        priority: { type: "string", enum: ["urgent", "normal", "low"] },
                      },
                      required: ["name", "reason", "priority"],
                    },
                  },
                  estimated_minutes: { type: "number" },
                  safety_warnings: { type: "array", items: { type: "string" } },
                },
                required: ["probable_causes", "diagnostic_steps", "recommended_parts"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_diagnosis" } },
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit. Riprova fra poco." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResp.status === 402) {
        return new Response(JSON.stringify({ error: "Crediti AI esauriti." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const txt = await aiResp.text();
      throw new Error(`AI gateway ${aiResp.status}: ${txt}`);
    }

    const aiJson = await aiResp.json();
    const toolCall = aiJson.choices?.[0]?.message?.tool_calls?.[0];
    let diagnosis: any = null;
    if (toolCall?.function?.arguments) {
      try {
        diagnosis = JSON.parse(toolCall.function.arguments);
      } catch (e) {
        console.error("parse diagnosis failed", e);
      }
    }

    // Arricchisci recommended_parts con consumable_id se SKU matcha
    if (diagnosis?.recommended_parts && consumables) {
      diagnosis.recommended_parts = diagnosis.recommended_parts.map((p: any) => {
        const match = consumables.find(
          (c: any) =>
            (p.sku && c.sku?.toLowerCase() === p.sku.toLowerCase()) ||
            (p.name && c.name?.toLowerCase().includes(p.name.toLowerCase())),
        );
        return match
          ? { ...p, consumable_id: match.id, sku: match.sku, stock: match.quantity ?? 0 }
          : p;
      });
    }

    // Telemetria minimal
    if (ticketId) {
      await supabase.from("tecnico_app_events").insert({
        event_name: "diagnosis.generated",
        event_category: "ai",
        ticket_id: ticketId,
        metadata: {
          symptom_length: symptom.length,
          has_model: !!machineModel,
          parts_suggested: diagnosis?.recommended_parts?.length ?? 0,
          causes: diagnosis?.probable_causes?.length ?? 0,
        },
      } as any);
    }

    return new Response(
      JSON.stringify({
        diagnosis,
        candidate_parts: topParts,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("guided-diagnosis error", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});