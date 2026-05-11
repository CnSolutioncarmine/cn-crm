import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ExtractedPayslip {
  fiscal_code: string | null;
  full_name: string | null;
  period_month: number | null;
  period_year: number | null;
  // Ferie (giorni)
  vacation_balance_days: number | null;
  vacation_accrued_days: number | null;
  vacation_used_ytd_days: number | null;
  vacation_prev_year_days: number | null;
  // Permessi (ore)
  permission_balance_hours: number | null;
  permission_accrued_hours: number | null;
  permission_used_ytd_hours: number | null;
  permission_prev_year_hours: number | null;
  // ROL (ore)
  rol_balance_hours: number | null;
  rol_accrued_hours: number | null;
  rol_used_ytd_hours: number | null;
  rol_prev_year_hours: number | null;
  // Ex Festività (ore)
  ex_festivita_balance_hours: number | null;
  ex_festivita_accrued_hours: number | null;
  ex_festivita_used_ytd_hours: number | null;
  ex_festivita_prev_year_hours: number | null;
  // Economici
  gross_amount: number | null;
  net_amount: number | null;
  worked_hours: number | null;
  worked_days: number | null;
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function nameMatch(extracted: string, first: string, last: string): boolean {
  const e = normalize(extracted);
  const f = normalize(first);
  const l = normalize(last);
  return e.includes(f) && e.includes(l);
}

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

    // Auth: user must be admin or hr
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Authorization header mancante");
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) throw new Error("Non autenticato");

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id);
    const allowed = (roles || []).some((r: any) => r.role === "admin" || r.role === "hr");
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Permesso negato" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { file_base64, file_name, persist } = body;
    if (!file_base64) throw new Error("file_base64 richiesto");

    // Chiamata AI con tool calling per estrazione strutturata multi-dipendente
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          {
            role: "system",
            content:
              "Sei un esperto di buste paga italiane (cedolini). Il PDF può contenere PIÙ dipendenti, una busta paga per pagina. " +
              "Per OGNI dipendente trovato, estrai i dati richiesti. Cerca: " +
              "- Codice fiscale (16 caratteri alfanumerici, in alto vicino COD. FISC.). " +
              "- Cognome e Nome del dipendente. " +
              "- Mese e anno di competenza (es. 'Marzo 2026'). " +
              "- Sezione 'RATEI' con colonne: ANNI PREC. | MATURATI | GODUTI | RESIDUI per le righe FERIE Gg, PERMESSI, ROL, EX FESTIVITA' Ore, BANCA ORE. " +
              "- 'NETTO' (ultimo importo grande in basso, accredito al dipendente). " +
              "- 'RETRIB. di FATTO' o totale competenze (lordo). " +
              "- 'ORE LAV' e 'GG LAV' (ore e giorni effettivamente lavorati nel mese). " +
              "Le ferie sono in GIORNI, permessi/ROL/ex-festività in ORE. Restituisci null per i campi non presenti, MAI inventare numeri. " +
              "Restituisci tutti i dipendenti trovati nel PDF, anche se sono molti.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Estrai tutte le buste paga contenute in questo PDF." },
              {
                type: "image_url",
                image_url: { url: `data:application/pdf;base64,${file_base64}` },
              },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "save_payslips_batch",
              description: "Salva tutte le buste paga estratte dal PDF",
              parameters: {
                type: "object",
                properties: {
                  payslips: {
                    type: "array",
                    description: "Array di buste paga, una per dipendente",
                    items: {
                      type: "object",
                      properties: {
                        fiscal_code: { type: ["string", "null"], description: "Codice fiscale 16 caratteri" },
                        full_name: { type: ["string", "null"], description: "Cognome e nome del dipendente" },
                        period_month: { type: ["number", "null"], description: "Mese 1-12" },
                        period_year: { type: ["number", "null"], description: "Anno (es. 2026)" },
                        vacation_balance_days: { type: ["number", "null"] },
                        vacation_accrued_days: { type: ["number", "null"] },
                        vacation_used_ytd_days: { type: ["number", "null"] },
                        vacation_prev_year_days: { type: ["number", "null"] },
                        permission_balance_hours: { type: ["number", "null"] },
                        permission_accrued_hours: { type: ["number", "null"] },
                        permission_used_ytd_hours: { type: ["number", "null"] },
                        permission_prev_year_hours: { type: ["number", "null"] },
                        rol_balance_hours: { type: ["number", "null"] },
                        rol_accrued_hours: { type: ["number", "null"] },
                        rol_used_ytd_hours: { type: ["number", "null"] },
                        rol_prev_year_hours: { type: ["number", "null"] },
                        ex_festivita_balance_hours: { type: ["number", "null"] },
                        ex_festivita_accrued_hours: { type: ["number", "null"] },
                        ex_festivita_used_ytd_hours: { type: ["number", "null"] },
                        ex_festivita_prev_year_hours: { type: ["number", "null"] },
                        gross_amount: { type: ["number", "null"] },
                        net_amount: { type: ["number", "null"] },
                        worked_hours: { type: ["number", "null"] },
                        worked_days: { type: ["number", "null"] },
                      },
                      required: ["fiscal_code", "full_name", "period_month", "period_year"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["payslips"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "save_payslips_batch" } },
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
    if (!toolCall) throw new Error("L'AI non ha restituito buste paga");

    const args = JSON.parse(toolCall.function.arguments);
    const extracted: ExtractedPayslip[] = args.payslips || [];

    // Carica tutti i dipendenti per il match
    const { data: employees } = await supabase
      .from("employees")
      .select("id, first_name, last_name, fiscal_code")
      .eq("status", "active");

    const empList = employees || [];

    // Match e prepara risultati
    const results = extracted.map((p) => {
      let matched: any = null;
      let confidence: "high" | "medium" | "low" = "low";

      // 1) Match per codice fiscale (high)
      if (p.fiscal_code) {
        const cf = p.fiscal_code.toUpperCase().trim();
        matched = empList.find((e) => e.fiscal_code?.toUpperCase().trim() === cf);
        if (matched) confidence = "high";
      }

      // 2) Match per nome+cognome (medium)
      if (!matched && p.full_name) {
        matched = empList.find((e) => nameMatch(p.full_name!, e.first_name, e.last_name));
        if (matched) confidence = "medium";
      }

      return {
        extracted: p,
        matched_employee_id: matched?.id ?? null,
        matched_employee_name: matched
          ? `${matched.first_name} ${matched.last_name}`
          : null,
        confidence,
      };
    });

    // Se persist=true, salva direttamente le buste paga matchate
    let saved_count = 0;
    let errors: any[] = [];
    if (persist === true) {
      // Upload PDF unico nel bucket
      const pdfBuffer = Uint8Array.from(atob(file_base64), (c) => c.charCodeAt(0));
      const safeName = (file_name || "payslips.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
      const folderPath = `batch/${userData.user.id}/${Date.now()}_${safeName}`;

      const { error: upErr } = await supabase.storage
        .from("payslips")
        .upload(folderPath, pdfBuffer, { contentType: "application/pdf", upsert: false });
      if (upErr) throw new Error("Upload fallito: " + upErr.message);

      for (const r of results) {
        if (!r.matched_employee_id || !r.extracted.period_month || !r.extracted.period_year) {
          errors.push({ name: r.extracted.full_name, reason: "no_match_or_missing_period" });
          continue;
        }
        const upsertPayload = {
          employee_id: r.matched_employee_id,
          period_month: r.extracted.period_month,
          period_year: r.extracted.period_year,
          file_url: folderPath,
          file_name: safeName,
          gross_amount: r.extracted.gross_amount,
          net_amount: r.extracted.net_amount,
          vacation_balance_days: r.extracted.vacation_balance_days,
          vacation_accrued_days: r.extracted.vacation_accrued_days,
          vacation_used_ytd_days: r.extracted.vacation_used_ytd_days,
          vacation_prev_year_days: r.extracted.vacation_prev_year_days,
          permission_balance_hours: r.extracted.permission_balance_hours,
          permission_accrued_hours: r.extracted.permission_accrued_hours,
          permission_used_ytd_hours: r.extracted.permission_used_ytd_hours,
          permission_prev_year_hours: r.extracted.permission_prev_year_hours,
          rol_balance_hours: r.extracted.rol_balance_hours,
          rol_accrued_hours: r.extracted.rol_accrued_hours,
          rol_used_ytd_hours: r.extracted.rol_used_ytd_hours,
          rol_prev_year_hours: r.extracted.rol_prev_year_hours,
          ex_festivita_balance_hours: r.extracted.ex_festivita_balance_hours,
          ex_festivita_accrued_hours: r.extracted.ex_festivita_accrued_hours,
          ex_festivita_used_ytd_hours: r.extracted.ex_festivita_used_ytd_hours,
          ex_festivita_prev_year_hours: r.extracted.ex_festivita_prev_year_hours,
          worked_hours: r.extracted.worked_hours,
          worked_days: r.extracted.worked_days,
          extracted_fiscal_code: r.extracted.fiscal_code,
          extracted_full_name: r.extracted.full_name,
          extraction_confidence: r.confidence,
          balances_extracted_at: new Date().toISOString(),
          uploaded_by: null,
        };
        const { error: upsertErr } = await supabase
          .from("payslips")
          .upsert(upsertPayload, { onConflict: "employee_id,period_month,period_year" });
        if (upsertErr) {
          errors.push({ name: r.extracted.full_name, reason: upsertErr.message });
        } else {
          saved_count++;
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        total_extracted: extracted.length,
        results,
        saved_count,
        errors,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Errore sconosciuto";
    console.error("[extract-payslip-batch]", msg);
    return new Response(JSON.stringify({ success: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});