import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const JWT_SECRET = Deno.env.get("PRINTER_QR_JWT_SECRET") || "fallback-dev-secret-change-me";

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip + "|printer-qr-salt");
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function verifyJwt(token: string): Promise<Record<string, any> | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [h, p, s] = parts;
    const key = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
    );
    const sig = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - s.length % 4) % 4)), c => c.charCodeAt(0));
    const ok = await crypto.subtle.verify("HMAC", key, sig, new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;
    const payload = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json();
    const { short_code, session_token, payload, draft_token, resolve_by_ai, ai_summary } = body;
    if (!short_code || !session_token || !payload) {
      return new Response(JSON.stringify({ error: "Parametri mancanti" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const jwt = await verifyJwt(session_token);
    if (!jwt || jwt.short_code !== String(short_code).toUpperCase()) {
      return new Response(JSON.stringify({ error: "Sessione scaduta o non valida. Ricarica la pagina." }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Rate limit by IP
    const ip = req.headers.get("cf-connecting-ip")
      || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || "unknown";
    const ipHash = await hashIp(ip);
    const { data: rateOk } = await supabase.rpc("printer_qr_check_rate_limit", {
      p_ip_hash: ipHash, p_max: 10, p_window_minutes: 60,
    });
    if (!rateOk) {
      return new Response(JSON.stringify({ error: "Troppe richieste. Riprova tra un'ora." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Lookup token to pass to RPC
    const { data: label, error: labelErr } = await supabase
      .from("printer_qr_labels")
      .select("access_token")
      .eq("short_code", String(short_code).toUpperCase())
      .maybeSingle();
    if (labelErr || !label) {
      return new Response(JSON.stringify({ error: "QR non trovato" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Append counters (if provided) to the description so they are persisted
    // even though the RPC signature does not yet have dedicated columns.
    const baseDescription = String(payload.description || "");
    const counterParts: string[] = [];
    if (payload.counter_bw != null && !Number.isNaN(Number(payload.counter_bw))) {
      counterParts.push(`B/N: ${Number(payload.counter_bw).toLocaleString("it-IT")}`);
    }
    if (payload.counter_color != null && !Number.isNaN(Number(payload.counter_color))) {
      counterParts.push(`Colore: ${Number(payload.counter_color).toLocaleString("it-IT")}`);
    }
    const finalDescription = counterParts.length
      ? `${baseDescription}\n\n— Contatori dichiarati dall'utente —\n${counterParts.join(" · ")}`
      : baseDescription;

    const { data, error } = await supabase.rpc("create_ticket_from_qr", {
      p_short_code: String(short_code).toUpperCase(),
      p_token: label.access_token,
      p_problem_type: payload.problem_type || "Altro",
      p_priority: payload.priority || "normale",
      p_description: finalDescription,
      p_requester_name: payload.requester_name || "",
      p_requester_phone: payload.requester_phone || "",
      p_requester_email: payload.requester_email || "",
      p_preferred_window: payload.preferred_window || null,
      p_attachments: payload.attachments || [],
    });
    if (error) throw error;

    // If the customer resolved the issue using AI suggestions, close the ticket
    // immediately and mark it as resolved by AI.
    if (resolve_by_ai && data?.ticket_id) {
      try {
        const aiNote = `\n\n--- Risolto autonomamente dal cliente con AI ---\n${ai_summary ? `Sintesi AI: ${ai_summary}\n` : ""}Il cliente ha confermato che la procedura suggerita dall'assistente AI ha risolto il problema. Ticket chiuso automaticamente.`;
        const { data: cur } = await supabase
          .from("tickets")
          .select("description, notes, resolution_notes")
          .eq("id", data.ticket_id)
          .maybeSingle();
        const updates: Record<string, any> = {
          status: "chiuso",
          closed_at: new Date().toISOString(),
          resolution_type: "remoto",
          resolution_notes: ((cur?.resolution_notes as string | null) || "")
            + (cur?.resolution_notes ? "\n" : "")
            + "Risolto dal cliente seguendo i suggerimenti dell'assistente AI.",
          notes: ((cur?.notes as string | null) || "") + aiNote,
        };
        await supabase.from("tickets").update(updates).eq("id", data.ticket_id);
      } catch (closeErr) {
        console.warn("Failed to auto-close AI-resolved ticket:", closeErr);
      }
    }

    // Best-effort: cleanup the saved draft after successful submission
    if (draft_token && typeof draft_token === "string") {
      try {
        await supabase
          .from("printer_qr_ticket_drafts")
          .delete()
          .eq("draft_token", draft_token);
      } catch (delErr) {
        console.warn("Failed to cleanup draft:", delErr);
      }
    }

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String((e as Error).message) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
