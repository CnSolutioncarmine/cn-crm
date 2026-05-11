import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip + "|qr-salt-v1");
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const slug = parts[parts.length - 1];
    const wantJson = url.searchParams.get("json") === "1";

    if (!slug) {
      return new Response(JSON.stringify({ error: "Missing slug" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const sb = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data, error } = await sb.rpc("resolve_qr_slug", { _slug: slug });
    if (error || !data || data.length === 0) {
      return new Response(JSON.stringify({ error: "QR non trovato" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const qr = data[0];
    if (!qr.is_active || (qr.expires_at && new Date(qr.expires_at) < new Date())) {
      return new Response(JSON.stringify({ error: "QR non più valido" }), {
        status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log scan (best-effort)
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "0.0.0.0";
    const ua = req.headers.get("user-agent") || "";
    const country = req.headers.get("cf-ipcountry") || null;
    const referer = req.headers.get("referer") || null;
    const ipHash = await hashIp(ip);
    sb.rpc("log_qr_scan", {
      _qr_id: qr.id, _ip_hash: ipHash, _user_agent: ua,
      _country: country, _city: null, _referer: referer,
    }).then(() => {}).catch(() => {});

    const p = qr.payload || {};
    let redirectUrl: string | null = null;
    if (qr.type === "link") redirectUrl = p.url || null;
    else if (qr.type === "file") redirectUrl = p.url || null;

    // Normalize URL: add https:// if missing protocol
    if (redirectUrl && !/^https?:\/\//i.test(redirectUrl) && !/^[a-z]+:/i.test(redirectUrl)) {
      redirectUrl = `https://${redirectUrl}`;
    }

    if (redirectUrl) {
      if (wantJson) {
        return new Response(JSON.stringify({ redirect: redirectUrl }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return Response.redirect(redirectUrl, 302);
    }

    // Non-redirectable types
    if (wantJson) {
      return new Response(JSON.stringify({ type: qr.type, payload: qr.payload }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Render minimal HTML fallback
    const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR</title><body style="font-family:system-ui;padding:24px;max-width:600px;margin:auto"><pre style="white-space:pre-wrap">${escapeHtml(JSON.stringify(qr.payload, null, 2))}</pre></body>`;
    return new Response(html, { headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}