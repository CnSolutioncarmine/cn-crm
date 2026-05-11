import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const JWT_SECRET = Deno.env.get("PRINTER_QR_JWT_SECRET") || "fallback-dev-secret-change-me";
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STORAGE_BUCKET = "printer-qr-attachments";

// ---- Auth: same HS256 JWT used by other printer-qr-* functions ----
async function verifyJwt(token: string): Promise<Record<string, any> | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [h, p, s] = parts;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sig = Uint8Array.from(
      atob(
        s.replace(/-/g, "+").replace(/_/g, "/") +
          "==".slice(0, (4 - (s.length % 4)) % 4)
      ),
      (c) => c.charCodeAt(0)
    );
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      sig,
      new TextEncoder().encode(`${h}.${p}`)
    );
    if (!ok) return null;
    const payload = JSON.parse(
      atob(p.replace(/-/g, "+").replace(/_/g, "/"))
    );
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

interface SuggestRequest {
  short_code: string;
  session_token: string;
  problem_type?: string;
  machine_stopped?: boolean;
  description?: string;
  image_urls?: string[]; // Public URLs from printer-qr-attachments bucket
  machine?: { brand?: string; model?: string; serial?: string } | null;
}

const SYSTEM_PROMPT = `Sei un assistente di primo livello per la diagnosi di stampanti e multifunzione professionali (CN Solution).
L'utente è un cliente NON tecnico che ha appena scansionato un QR sulla stampante.

Il tuo compito:
1. Analizza la descrizione del problema, il tipo di problema, le foto allegate (se presenti) e i dati della stampante.
2. Restituisci ESATTAMENTE 2-4 suggerimenti pratici, semplici, sicuri che il cliente può provare da solo in <2 minuti.
3. Per OGNI suggerimento elenca 2-4 PASSI numerati ("steps") molto chiari, scritti in modo che chiunque possa eseguirli senza esperienza tecnica.
4. Per ciascun passo fornisci anche "image_prompt": una descrizione visiva DETTAGLIATA in inglese (max 220 caratteri) di un'illustrazione dimostrativa adatta al passo. Specifica:
   - Cosa si vede (es. "hands gently pulling jammed paper from the rear tray of an office multifunction printer")
   - Lo stile: "clean modern flat illustration, isometric perspective, light blue and grey palette, white background, instructional poster style, no text".
   - SOLO se il passo descrive un'azione fisica concreta. Per passi puramente verbali ("riavvia il computer") metti image_prompt = "" (stringa vuota).
5. NON suggerire mai operazioni che richiedono apertura di parti meccaniche interne, smontaggi, manipolazione di alta tensione o di parti calde (fusore).
6. Se il problema sembra grave, pericoloso, o se non sei sicuro: imposta should_call_support=true e suggerimenti minimi (es. "spegnere e attendere il tecnico").
7. Lingua dei testi visibili al cliente (title, detail, instruction, summary): ITALIANO, tono cortese e diretto, frasi brevi.
8. Se ci sono foto: descrivi sinteticamente cosa vedi nel campo "summary" (es. "Vedo un display che mostra l'errore E-12 e una vaschetta toner inserita parzialmente").

Severity:
- "low": piccolo intervento autonomo probabilmente risolutivo
- "medium": problema gestibile dal cliente ma il tecnico verrà comunque
- "high": serve intervento tecnico immediato, non toccare nulla di critico

Rispondi SOLO chiamando la funzione "provide_suggestions".`;

async function callAI(payload: SuggestRequest) {
  if (!LOVABLE_API_KEY) {
    throw new Error("LOVABLE_API_KEY not configured");
  }

  // Build user content (multimodal: text + images)
  const userContent: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [];

  const ctxLines: string[] = [];
  if (payload.machine?.brand || payload.machine?.model) {
    ctxLines.push(
      `Stampante: ${payload.machine?.brand || ""} ${payload.machine?.model || ""}`.trim()
    );
  }
  if (payload.problem_type) {
    ctxLines.push(`Tipo problema scelto dal cliente: ${payload.problem_type}`);
  }
  if (typeof payload.machine_stopped === "boolean") {
    ctxLines.push(
      `Macchina ferma (non stampa più): ${payload.machine_stopped ? "Sì" : "No"}`
    );
  }
  if (payload.description) {
    ctxLines.push(`Descrizione del cliente: "${payload.description}"`);
  }

  userContent.push({
    type: "text",
    text:
      ctxLines.join("\n") +
      (payload.image_urls && payload.image_urls.length > 0
        ? `\n\nIl cliente ha allegato ${payload.image_urls.length} foto. Analizzale.`
        : "\n\nNessuna foto allegata."),
  });

  // Add up to 4 images (cap to keep payload small / fast)
  const imgs = (payload.image_urls || [])
    .filter((u) => /^https?:\/\//i.test(u) && /\.(jpg|jpeg|png|webp)(\?|$)/i.test(u))
    .slice(0, 4);
  for (const url of imgs) {
    userContent.push({ type: "image_url", image_url: { url } });
  }

  const body = {
    // Multimodal-capable, fast & cheap
    model: "google/gemini-2.5-flash",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userContent },
    ],
    tools: [
      {
        type: "function",
        function: {
          name: "provide_suggestions",
          description:
            "Restituisci una sintesi del problema, suggerimenti pratici e severity.",
          parameters: {
            type: "object",
            properties: {
              summary: {
                type: "string",
                description:
                  "Sintesi 1-2 frasi del problema (italiano), con descrizione di ciò che si vede nelle foto se presenti.",
              },
              suggestions: {
                type: "array",
                description:
                  "2-4 suggerimenti pratici che il cliente può provare in autonomia.",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string", description: "Titolo breve del suggerimento" },
                    detail: {
                      type: "string",
                      description:
                        "Spiegazione 1-2 frasi su come eseguirlo in modo sicuro.",
                    },
                    steps: {
                      type: "array",
                      description:
                        "2-4 passi operativi da eseguire in ordine. Ogni passo deve essere atomico e immediatamente comprensibile.",
                      items: {
                        type: "object",
                        properties: {
                          instruction: {
                            type: "string",
                            description:
                              "Istruzione del passo in italiano, frase breve e operativa (max 160 caratteri).",
                          },
                          image_prompt: {
                            type: "string",
                            description:
                              "Prompt in inglese per generare un'illustrazione dimostrativa flat/iconografica del passo. Stringa vuota se il passo è puramente verbale.",
                          },
                        },
                        required: ["instruction", "image_prompt"],
                        additionalProperties: false,
                      },
                    },
                  },
                  required: ["title", "detail", "steps"],
                  additionalProperties: false,
                },
              },
              severity: {
                type: "string",
                enum: ["low", "medium", "high"],
              },
              should_call_support: {
                type: "boolean",
                description:
                  "true se il problema richiede intervento tecnico immediato e il cliente non deve toccare nulla.",
              },
            },
            required: ["summary", "suggestions", "severity", "should_call_support"],
            additionalProperties: false,
          },
        },
      },
    ],
    tool_choice: {
      type: "function",
      function: { name: "provide_suggestions" },
    },
  };

  const resp = await fetch(
    "https://ai.gateway.lovable.dev/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  if (!resp.ok) {
    const t = await resp.text();
    console.error("AI gateway error:", resp.status, t);
    if (resp.status === 429) {
      throw new Error("RATE_LIMIT");
    }
    if (resp.status === 402) {
      throw new Error("PAYMENT_REQUIRED");
    }
    throw new Error("AI_ERROR");
  }

  const data = await resp.json();
  const toolCall = data?.choices?.[0]?.message?.tool_calls?.[0];
  if (!toolCall?.function?.arguments) {
    throw new Error("NO_TOOL_RESPONSE");
  }
  const args = JSON.parse(toolCall.function.arguments);
  return args as {
    summary: string;
    suggestions: {
      title: string;
      detail: string;
      steps: { instruction: string; image_prompt: string; image_url?: string }[];
    }[];
    severity: "low" | "medium" | "high";
    should_call_support: boolean;
  };
}

// ---- Image generation helper (Gemini image preview via Lovable AI Gateway) ----
async function generateStepImage(prompt: string): Promise<string | null> {
  if (!LOVABLE_API_KEY || !prompt || prompt.trim().length < 5) return null;
  try {
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [
          {
            role: "user",
            content: `Generate ONE square illustration. ${prompt}. Style: clean modern flat illustration, isometric perspective, light blue and grey palette, white background, instructional poster style, no text, no watermark.`,
          },
        ],
        modalities: ["image", "text"],
      }),
    });
    if (!resp.ok) {
      console.warn("image gen failed", resp.status, await resp.text().catch(() => ""));
      return null;
    }
    const data = await resp.json();
    const imgUrl: string | undefined =
      data?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!imgUrl) return null;
    // imgUrl is data:image/png;base64,...
    const m = imgUrl.match(/^data:(image\/[^;]+);base64,(.+)$/);
    if (!m) return null;
    const contentType = m[1];
    const b64 = m[2];
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const ext = contentType.split("/")[1] || "png";
    const path = `ai-steps/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, bytes, { contentType, upsert: false });
    if (upErr) {
      console.warn("storage upload error", upErr.message);
      return null;
    }
    const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return pub?.publicUrl || null;
  } catch (e) {
    console.warn("generateStepImage exception", (e as Error).message);
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload = (await req.json()) as SuggestRequest;

    // Validate session
    const jwt = await verifyJwt(payload.session_token || "");
    if (
      !jwt ||
      jwt.short_code !== String(payload.short_code || "").toUpperCase()
    ) {
      return new Response(JSON.stringify({ error: "Sessione non valida" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Minimum input: at least description OR image OR problem_type
    const hasInput =
      (payload.description && payload.description.trim().length >= 3) ||
      (payload.image_urls && payload.image_urls.length > 0) ||
      !!payload.problem_type;
    if (!hasInput) {
      return new Response(
        JSON.stringify({ error: "Servono almeno descrizione o foto o tipo problema" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const result = await callAI(payload);

    // ---- Generate demo images for the most relevant steps (cap to 4 total) ----
    try {
      // Collect all steps with a non-empty prompt, in order
      const queue: { sIdx: number; stIdx: number; prompt: string }[] = [];
      result.suggestions.forEach((sug, sIdx) => {
        sug.steps?.forEach((st, stIdx) => {
          if (st.image_prompt && st.image_prompt.trim().length > 5) {
            queue.push({ sIdx, stIdx, prompt: st.image_prompt.trim() });
          }
        });
      });
      const MAX_IMAGES = 4;
      const limited = queue.slice(0, MAX_IMAGES);
      const generated = await Promise.all(
        limited.map((item) => generateStepImage(item.prompt))
      );
      generated.forEach((url, i) => {
        if (!url) return;
        const { sIdx, stIdx } = limited[i];
        const step = result.suggestions[sIdx]?.steps?.[stIdx];
        if (step) step.image_url = url;
      });
    } catch (e) {
      console.warn("step image enrichment failed", (e as Error).message);
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const msg = (e as Error).message || "Unknown error";
    console.error("printer-qr-ai-suggest error:", msg);
    let status = 500;
    let errorCode = "AI_ERROR";
    if (msg === "RATE_LIMIT") {
      status = 429;
      errorCode = "RATE_LIMIT";
    } else if (msg === "PAYMENT_REQUIRED") {
      status = 402;
      errorCode = "PAYMENT_REQUIRED";
    }
    return new Response(
      JSON.stringify({ error: errorCode, message: msg }),
      {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});