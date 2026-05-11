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

async function verifyJwt(token: string): Promise<Record<string, any> | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [h, p, s] = parts;
    const key = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
    );
    const sig = Uint8Array.from(
      atob(s.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - s.length % 4) % 4)),
      c => c.charCodeAt(0)
    );
    const ok = await crypto.subtle.verify("HMAC", key, sig, new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;
    const payload = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json();
    const { short_code, session_token, draft_token, payload, current_step } = body || {};

    if (!short_code || !session_token || !draft_token || !isObject(payload)) {
      return new Response(JSON.stringify({ error: "Parametri mancanti" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (typeof draft_token !== "string" || draft_token.length < 16 || draft_token.length > 128) {
      return new Response(JSON.stringify({ error: "draft_token non valido" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const jwt = await verifyJwt(session_token);
    if (!jwt || jwt.short_code !== String(short_code).toUpperCase()) {
      return new Response(JSON.stringify({ error: "Sessione scaduta" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Sanitize: limit payload size (~10KB)
    const payloadStr = JSON.stringify(payload);
    if (payloadStr.length > 10_000) {
      return new Response(JSON.stringify({ error: "Bozza troppo grande" }), {
        status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Cleanup expired drafts opportunistically
    await supabase.rpc("cleanup_expired_qr_drafts");

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    // Upsert by draft_token (UNIQUE)
    const { error: upErr } = await supabase
      .from("printer_qr_ticket_drafts")
      .upsert({
        short_code: String(short_code).toUpperCase(),
        draft_token,
        payload,
        current_step: typeof current_step === "string" ? current_step : null,
        updated_at: new Date().toISOString(),
        expires_at: expiresAt,
      }, { onConflict: "draft_token" });

    if (upErr) throw upErr;

    return new Response(JSON.stringify({ ok: true, expires_at: expiresAt }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("draft-save error:", e);
    return new Response(JSON.stringify({ error: String((e as Error).message) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});