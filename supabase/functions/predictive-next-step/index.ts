import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { ticketId } = await req.json();
    if (!ticketId) {
      return new Response(JSON.stringify({ error: "ticketId richiesto" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) throw new Error("LOVABLE_API_KEY missing");

    // 1. Ticket + macchina
    const { data: ticket } = await supabase
      .from("tickets")
      .select("id, machine_id, subject, intervention_type, machine:machines(id, brand, model, serial_number, installation_date)")
      .eq("id", ticketId)
      .maybeSingle();

    const machine = (ticket as any)?.machine;
    if (!machine) {
      return new Response(JSON.stringify({ error: "Macchina non collegata al ticket" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const machineId = machine.id;
    const ageMonths = machine.installation_date
      ? Math.floor(
          (Date.now() - new Date(machine.installation_date).getTime()) / (1000 * 60 * 60 * 24 * 30),
        )
      : null;

    // 2. Storico ticket ultimi 12 mesi (escluso questo)
    const yearAgo = new Date(Date.now() - 365 * 86400 * 1000).toISOString();
    const { data: history } = await supabase
      .from("tickets")
      .select("id, subject, root_cause, ticket_type, created_at, status")
      .eq("machine_id", machineId)
      .neq("id", ticketId)
      .gte("created_at", yearAgo)
      .order("created_at", { ascending: false })
      .limit(20);

    // 3. Ultima reading MPS
    const { data: mps } = await supabase
      .from("mps_readings")
      .select("toner_black, toner_cyan, toner_magenta, toner_yellow, drum_unit, fuser_unit, total_pages, read_at")
      .eq("machine_id", machineId)
      .order("read_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // 4. Template per modello
    const { data: templates } = await supabase
      .from("intervention_templates")
      .select("name, fault_type, required_parts, estimated_duration_minutes")
      .eq("is_active", true)
      .ilike("machine_brand", `%${machine.brand ?? ""}%`)
      .ilike("machine_model", `%${machine.model ?? ""}%`)
      .limit(5);

    // 5. Calcolo risk score deterministico (stesso schema del Predictive Risk Score)
    let risk = 0;
    const factors: string[] = [];
    if (ageMonths !== null) {
      if (ageMonths > 60) {
        risk += 25;
        factors.push(`Macchina vecchia (${Math.floor(ageMonths / 12)} anni)`);
      } else if (ageMonths > 36) {
        risk += 15;
        factors.push(`Età ${Math.floor(ageMonths / 12)} anni`);
      }
    }
    const recentTickets = (history ?? []).filter(
      (t) => new Date(t.created_at).getTime() > Date.now() - 90 * 86400 * 1000,
    ).length;
    if (recentTickets >= 3) {
      risk += 25;
      factors.push(`${recentTickets} ticket negli ultimi 90gg`);
    } else if (recentTickets >= 1) {
      risk += 10;
      factors.push(`${recentTickets} ticket recenti`);
    }
    if (mps) {
      const tonerLow = [mps.toner_black, mps.toner_cyan, mps.toner_magenta, mps.toner_yellow]
        .filter((v) => typeof v === "number" && v !== null && v < 10).length;
      if (tonerLow > 0) {
        risk += 15;
        factors.push(`${tonerLow} toner < 10%`);
      }
      if (typeof mps.drum_unit === "number" && mps.drum_unit < 15) {
        risk += 15;
        factors.push("Drum < 15%");
      }
      if (typeof mps.fuser_unit === "number" && mps.fuser_unit < 15) {
        risk += 15;
        factors.push("Fuser < 15%");
      }
    }
    risk = Math.min(100, risk);

    // 6. Prompt AI
    const historyText = (history ?? [])
      .slice(0, 10)
      .map((t) => `- ${t.created_at.slice(0, 10)} ${t.ticket_type ?? ""}: ${t.subject ?? ""}${t.root_cause ? ` (causa: ${t.root_cause})` : ""}`)
      .join("\n");
    const templatesText = (templates ?? [])
      .map((t) => `- ${t.name} (${t.fault_type ?? "n/a"}, parti: ${(t.required_parts ?? []).join(", ") || "-"})`)
      .join("\n");
    const mpsText = mps
      ? `Toner BK:${mps.toner_black ?? "?"}% C:${mps.toner_cyan ?? "?"}% M:${mps.toner_magenta ?? "?"}% Y:${mps.toner_yellow ?? "?"}% Drum:${mps.drum_unit ?? "?"}% Fuser:${mps.fuser_unit ?? "?"}% TotPag:${mps.total_pages ?? "?"}`
      : "n/d";

    const userPrompt = `Sei in intervento su questa macchina. Suggerisci 1-3 AZIONI PREVENTIVE da fare durante lo stesso intervento per evitare prossime chiamate.

## Macchina
${machine.brand} ${machine.model} (${machine.serial_number})
Età: ${ageMonths !== null ? ageMonths + " mesi" : "n/d"}
Risk score: ${risk}/100
Fattori rischio: ${factors.join(", ") || "nessuno significativo"}

## MPS attuali
${mpsText}

## Storico ticket recenti
${historyText || "nessuno"}

## Template manutenzione disponibili
${templatesText || "nessuno"}

## Ticket attuale
${ticket?.subject ?? "n/d"} (${ticket?.intervention_type ?? "?"})

Restituisci con il tool \`return_next_steps\`.`;

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "Sei un assistente di manutenzione preventiva per fotocopiatrici. Rispondi sempre in italiano, conciso, operativo.",
          },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_next_steps",
              description: "Suggerimenti manutenzione preventiva contestuale",
              parameters: {
                type: "object",
                properties: {
                  summary: { type: "string", description: "Riassunto stato macchina in 1 frase" },
                  actions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        action: { type: "string" },
                        rationale: { type: "string" },
                        urgency: { type: "string", enum: ["now", "soon", "monitor"] },
                        estimated_minutes: { type: "number" },
                        parts_needed: { type: "array", items: { type: "string" } },
                      },
                      required: ["action", "rationale", "urgency"],
                    },
                  },
                },
                required: ["summary", "actions"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_next_steps" } },
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429)
        return new Response(JSON.stringify({ error: "Rate limit" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      if (aiResp.status === 402)
        return new Response(JSON.stringify({ error: "Crediti AI esauriti" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      throw new Error(`AI gateway ${aiResp.status}`);
    }

    const aiJson = await aiResp.json();
    const tc = aiJson.choices?.[0]?.message?.tool_calls?.[0];
    let result: any = null;
    if (tc?.function?.arguments) {
      try {
        result = JSON.parse(tc.function.arguments);
      } catch {/* ignore */}
    }

    await supabase.from("tecnico_app_events").insert({
      event_name: "predictive.next_step.generated",
      event_category: "ticket",
      ticket_id: ticketId,
      metadata: {
        risk_score: risk,
        history_count: history?.length ?? 0,
        actions: result?.actions?.length ?? 0,
      },
    } as any);

    return new Response(
      JSON.stringify({
        risk_score: risk,
        risk_factors: factors,
        next_steps: result,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("predictive-next-step error", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});