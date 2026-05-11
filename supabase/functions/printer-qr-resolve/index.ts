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

async function signJwt(payload: Record<string, unknown>): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const enc = (obj: unknown) => btoa(JSON.stringify(obj))
    .replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const base = `${enc(header)}.${enc(payload)}`;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(base));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${base}.${sigB64}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { short_code } = await req.json();
    if (!short_code || typeof short_code !== "string") {
      return new Response(JSON.stringify({ error: "short_code mancante" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data, error } = await supabase.rpc("resolve_printer_qr_public", {
      p_short_code: short_code.toUpperCase(),
    });
    if (error) {
      // Soft-fail: never bubble raw Postgres exception text to the public page.
      console.error("resolve_printer_qr_public RPC error:", error);
      return new Response(
        JSON.stringify({ found: false, reason: "server_error" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Log scan
    const ip = req.headers.get("cf-connecting-ip")
      || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || "unknown";
    const ua = req.headers.get("user-agent") || "";
    const country = req.headers.get("cf-ipcountry") || null;
    const ipHash = await hashIp(ip);

    if (data && (data as any).found) {
      await supabase.rpc("log_printer_qr_scan", {
        p_short_code: short_code.toUpperCase(),
        p_ip_hash: ipHash,
        p_user_agent: ua,
        p_country: country,
        p_city: null,
        p_referer: req.headers.get("referer") || null,
      });

      // Sign short-lived session token (10 min)
      const exp = Math.floor(Date.now() / 1000) + 600;
      const session_token = await signJwt({
        qr_id: (data as any).qr_id,
        short_code: (data as any).short_code,
        exp,
      });

      // Check if there is a non-expired draft for this short_code
      let has_draft = false;
      try {
        const { count } = await supabase
          .from("printer_qr_ticket_drafts")
          .select("id", { count: "exact", head: true })
          .eq("short_code", short_code.toUpperCase())
          .gt("expires_at", new Date().toISOString());
        has_draft = (count ?? 0) > 0;
      } catch (draftErr) {
        console.warn("draft check failed:", draftErr);
      }

      return new Response(JSON.stringify({ ...(data as any), session_token, has_draft }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    // Never surface raw error text to the public page; UI shows a clean message.
    return new Response(
      JSON.stringify({ found: false, reason: "server_error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
