/**
 * cross-client-benchmarks — Sprint 5 v4.8.0 (Group D)
 *
 * Aggrega snapshot anonimi da tutti gli agent installati e ritorna i benchmark
 * (percentili) per (brand, model, category). Permette al CRM di mostrare:
 *   "Il tuo modello stampa 1.250 pag/mese — sei nel 75° percentile della tua categoria"
 *
 * Endpoints:
 *   POST /submit  → riceve uno snapshot dall'agent (memorizza in ai_context_cache)
 *   GET  /query   → ritorna percentili per ?brand=&model=&category=
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-agent-signature, x-agent-timestamp",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const url = new URL(req.url);
  const action = url.pathname.split("/").pop();

  try {
    if (req.method === "POST" && action === "submit") {
      const body = await req.json().catch(() => ({}));
      const { agent_hash, snapshot, sample_size } = body;
      if (!agent_hash || !Array.isArray(snapshot)) {
        return json({ error: "agent_hash and snapshot required" }, 400);
      }
      // Memorizza snapshot anonimo (ttl 7 giorni)
      await supabase.from("ai_context_cache").upsert({
        cache_key: `benchmark_${agent_hash}`,
        cache_type: "cross_client_benchmark",
        cache_data: { agent_hash, sample_size, snapshot, submitted_at: new Date().toISOString() },
        expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
      });
      return json({ ok: true, accepted: snapshot.length });
    }

    if (req.method === "GET" && action === "query") {
      const brand = url.searchParams.get("brand");
      const model = url.searchParams.get("model");
      const category = url.searchParams.get("category");

      // Recupera tutti gli snapshot validi
      const { data, error } = await supabase
        .from("ai_context_cache")
        .select("cache_data")
        .eq("cache_type", "cross_client_benchmark")
        .gt("expires_at", new Date().toISOString());

      if (error) throw error;

      // Aggrega tutti i gruppi rilevanti
      const buckets: Record<string, number[]> = {
        pages_30d: [],
        errors_30d: [],
        uptime_pct: [],
        kwh_per_page: [],
        cost_per_page: [],
      };

      let totalSamples = 0;
      let matchedGroups = 0;

      for (const row of data || []) {
        const snap = (row.cache_data as any)?.snapshot || [];
        for (const g of snap) {
          if (brand && g.brand !== brand) continue;
          if (model && g.model !== model) continue;
          if (category && g.category !== category) continue;
          matchedGroups++;
          totalSamples += g.sample_count || 0;
          for (const k of Object.keys(buckets)) {
            const s = g[k];
            if (s && s.mean != null) {
              for (let i = 0; i < (s.n || 1); i++) buckets[k].push(s.mean);
            }
          }
        }
      }

      const percentiles: Record<string, any> = {};
      for (const [k, arr] of Object.entries(buckets)) {
        if (arr.length === 0) { percentiles[k] = null; continue; }
        const sorted = arr.sort((a, b) => a - b);
        percentiles[k] = {
          n: sorted.length,
          min: sorted[0],
          p25: sorted[Math.floor(sorted.length * 0.25)],
          median: sorted[Math.floor(sorted.length * 0.5)],
          p75: sorted[Math.floor(sorted.length * 0.75)],
          p90: sorted[Math.floor(sorted.length * 0.9)],
          max: sorted[sorted.length - 1],
          mean: Number((sorted.reduce((s, x) => s + x, 0) / sorted.length).toFixed(3)),
        };
      }

      return json({
        ok: true,
        filters: { brand, model, category },
        matched_groups: matchedGroups,
        total_samples: totalSamples,
        percentiles,
      });
    }

    return json({ error: "Unknown action" }, 404);
  } catch (e: any) {
    console.error("[cross-client-benchmarks] error:", e);
    return json({ error: e.message || "internal error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
