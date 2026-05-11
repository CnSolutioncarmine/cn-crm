import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { mps_device_id } = await req.json();
    if (!mps_device_id) {
      return new Response(JSON.stringify({ error: "mps_device_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build context
    const { data: device } = await supabase
      .from("mps_device_cache")
      .select("*")
      .eq("mps_device_id", mps_device_id)
      .maybeSingle();

    if (!device) {
      return new Response(JSON.stringify({ suggestions: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [{ data: alerts }, { data: deliveries }, { data: readings }] = await Promise.all([
      supabase
        .from("agent_alerts")
        .select("severity,title,created_at,resolved_at")
        .eq("mps_device_id", mps_device_id)
        .gte("created_at", since30)
        .limit(20),
      supabase
        .from("agent_supply_deliveries")
        .select("supply_type,supply_name,status,created_at,toner_installed")
        .eq("mps_device_id", mps_device_id)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("agent_readings_history")
        .select("counter_mono,counter_color,reading_at,toner_black,toner_cyan,toner_magenta,toner_yellow")
        .eq("mps_device_id", mps_device_id)
        .gte("reading_at", since30)
        .order("reading_at", { ascending: true })
        .limit(60),
    ]);

    const ctx = {
      device: {
        brand: device.product_brand,
        model: device.product_model,
        serial: device.serial_number,
        is_offline: device.is_offline,
        last_update: device.last_update,
        toners: {
          K: device.toner_black,
          C: device.toner_cyan,
          M: device.toner_magenta,
          Y: device.toner_yellow,
        },
        components: {
          fuser: device.fuser_unit,
          transfer_belt: device.transfer_belt,
          waste_toner: device.waste_toner,
          maintenance_kit: device.maintenance_kit_black,
          drum_K: device.drum_black,
        },
        counters: {
          mono: device.counter_mono,
          color: device.counter_color,
        },
        monthly_volume: {
          mono: device.monthly_mono_volume,
          color: device.monthly_color_volume,
        },
      },
      recent_alerts_count: alerts?.length || 0,
      open_alerts_count: alerts?.filter((a: any) => !a.resolved_at).length || 0,
      pending_deliveries: deliveries?.filter((d: any) => d.status === "pending").length || 0,
      recent_readings: readings?.length || 0,
    };

    const systemPrompt = `Sei un esperto MPS (Managed Print Services) che analizza lo stato di una stampante e propone azioni intelligenti per il tecnico/commerciale.
Genera 3-6 suggerimenti CONCRETI e ad alto valore basati sui dati.
Ogni suggerimento deve essere actionable. Evita ovvietà. Pensa: cosa farebbe un esperto guardando questi dati?

REGOLE CRITICHE PER L'INTERPRETAZIONE DEI VALORI:
- Tutti i livelli (toner, drum, fusore, transfer_belt, waste_toner, maintenance_kit) sono espressi come PERCENTUALE RESIDUA (capacità rimanente).
- 100% = nuovo/pieno di capacità, 0% = esaurito/da sostituire.
- waste_toner = "capacità residua della vaschetta di recupero". Es. 96% significa che la vaschetta ha ancora il 96% di spazio libero (OK, nessuna azione). Solo valori BASSI (<15%) indicano necessità di sostituzione imminente.
- Stessa logica per fuser, transfer_belt, maintenance_kit, drum: valori ALTI = OK, valori BASSI = da sostituire.
- NON suggerire MAI sostituzioni urgenti per componenti con livello residuo > 25%.
- Per Epson inkjet (WF-C, WF-M) la "vaschetta" è il Maintenance Box: stessa semantica (% = capacità residua).

Esempi di buoni suggerimenti:
- "Toner Nero al 8% — ordina ricambio (nessuna scorta in casa)"
- "Volume +35% vs contratto — proponi upgrade canone al cliente"
- "Fusore al 12% e 480k pagine stampate — programma intervento preventivo"
- "Macchina offline da 3h — verifica connettività"
- "3 alert critici in 30gg — pianifica visita tecnica"

Tipi di severity: "info" (neutro), "warning" (giallo, attenzione), "critical" (rosso, urgente), "opportunity" (verde, business)
Tipi di action: "order" (ordine ricambi), "ticket" (apri ticket), "contact_client" (contatta cliente), "investigate" (analizza), "schedule" (programma intervento), "none" (solo info)`;

    const userPrompt = `Contesto stampante:\n${JSON.stringify(ctx, null, 2)}\n\nGenera i suggerimenti più utili.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "emit_suggestions",
              description: "Restituisce la lista di suggerimenti intelligenti.",
              parameters: {
                type: "object",
                properties: {
                  suggestions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string", description: "Titolo breve max 80 char" },
                        description: { type: "string", description: "Spiegazione 1-2 frasi" },
                        severity: {
                          type: "string",
                          enum: ["info", "warning", "critical", "opportunity"],
                        },
                        action_type: {
                          type: "string",
                          enum: [
                            "order",
                            "ticket",
                            "contact_client",
                            "investigate",
                            "schedule",
                            "none",
                          ],
                        },
                        action_label: {
                          type: "string",
                          description: "Etichetta del pulsante azione",
                        },
                      },
                      required: ["title", "description", "severity", "action_type", "action_label"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["suggestions"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "emit_suggestions" } },
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit, riprova tra poco." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "Crediti AI esauriti, contatta l'amministratore." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const t = await aiResponse.text();
      throw new Error(`AI gateway error: ${aiResponse.status} ${t}`);
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    const args = toolCall ? JSON.parse(toolCall.function.arguments) : { suggestions: [] };

    return new Response(
      JSON.stringify({ suggestions: args.suggestions || [], computed_at: new Date().toISOString() }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("mps-ai-suggestions error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
