import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY non configurata");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const { payslip_id } = await req.json();
    if (!payslip_id) throw new Error("payslip_id richiesto");

    // Carica record payslip
    const { data: payslip, error: psErr } = await supabase
      .from("payslips")
      .select("id, employee_id, file_url, file_name, period_month, period_year")
      .eq("id", payslip_id)
      .single();
    if (psErr || !payslip) throw new Error("Busta paga non trovata");

    // Scarica PDF dal bucket privato
    const path = payslip.file_url.includes("/storage/v1/object/")
      ? payslip.file_url.split("/payslips/").pop()!
      : payslip.file_url;

    const { data: blob, error: dlErr } = await supabase.storage
      .from("payslips")
      .download(path);
    if (dlErr || !blob) throw new Error("Download PDF fallito: " + (dlErr?.message || "no data"));

    // PDF -> base64
    const buf = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]);
    const base64 = btoa(binary);

    // Chiamata Lovable AI Gateway con tool calling per estrazione strutturata
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "Sei un esperto di buste paga italiane. Estrai i saldi residui di FERIE e PERMESSI/ROL dal cedolino. " +
              "Le ferie sono espresse in GIORNI, i permessi/ROL in ORE. " +
              "Cerca le voci 'FERIE', 'RESIDUO FERIE', 'FERIE GODUTE', 'PERMESSI', 'ROL', 'RESIDUO ROL', 'PERMESSI GODUTI'. " +
              "Se un valore non è presente nel cedolino, restituisci null per quel campo. Non inventare numeri.",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Estrai i saldi ferie e permessi da questa busta paga (mese ${payslip.period_month}/${payslip.period_year}).`,
              },
              {
                type: "image_url",
                image_url: { url: `data:application/pdf;base64,${base64}` },
              },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "save_payslip_balances",
              description: "Salva i saldi ferie/permessi estratti dal cedolino",
              parameters: {
                type: "object",
                properties: {
                  vacation_balance_days: {
                    type: ["number", "null"],
                    description: "Giorni di ferie ancora disponibili (residuo)",
                  },
                  vacation_used_ytd_days: {
                    type: ["number", "null"],
                    description: "Giorni di ferie godute da inizio anno",
                  },
                  permission_balance_hours: {
                    type: ["number", "null"],
                    description: "Ore di permessi/ROL ancora disponibili (residuo)",
                  },
                  permission_used_ytd_hours: {
                    type: ["number", "null"],
                    description: "Ore di permessi/ROL godute da inizio anno",
                  },
                  notes: {
                    type: ["string", "null"],
                    description: "Note sull'estrazione (es. voci non trovate)",
                  },
                },
                required: [
                  "vacation_balance_days",
                  "vacation_used_ytd_days",
                  "permission_balance_hours",
                  "permission_used_ytd_hours",
                ],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "save_payslip_balances" } },
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite di richieste AI superato, riprova tra poco." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "Crediti AI esauriti. Aggiungi crediti al workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      throw new Error(`AI gateway error ${aiResponse.status}: ${errText}`);
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("L'AI non ha restituito i saldi estratti");

    const args = JSON.parse(toolCall.function.arguments);

    // Aggiorna payslip con i saldi estratti
    const { error: updErr } = await supabase
      .from("payslips")
      .update({
        vacation_balance_days: args.vacation_balance_days,
        vacation_used_ytd_days: args.vacation_used_ytd_days,
        permission_balance_hours: args.permission_balance_hours,
        permission_used_ytd_hours: args.permission_used_ytd_hours,
        balances_extracted_at: new Date().toISOString(),
      })
      .eq("id", payslip_id);

    if (updErr) throw new Error("Salvataggio fallito: " + updErr.message);

    return new Response(
      JSON.stringify({
        success: true,
        extracted: {
          vacation_balance_days: args.vacation_balance_days,
          vacation_used_ytd_days: args.vacation_used_ytd_days,
          permission_balance_hours: args.permission_balance_hours,
          permission_used_ytd_hours: args.permission_used_ytd_hours,
          notes: args.notes ?? null,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Errore sconosciuto";
    console.error("[extract-payslip-balances]", msg);
    return new Response(JSON.stringify({ success: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});