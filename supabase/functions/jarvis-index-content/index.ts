// Phase 3: Deep RAG - nightly indexing of contracts, MIF, tickets, KB into jarvis_knowledge_chunks
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") ?? "";

function svc() { return createClient(SUPABASE_URL, SERVICE_ROLE); }

async function sha256(text: string): Promise<string> {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function embedBatch(texts: string[]): Promise<number[][] | null> {
  if (!LOVABLE_API_KEY || !texts.length) return null;
  const r = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
    method: "POST",
    headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "openai/text-embedding-3-small", input: texts }),
  });
  if (!r.ok) { console.error("embed batch fail", r.status, await r.text()); return null; }
  const j = await r.json();
  return (j.data ?? []).map((d: any) => d.embedding);
}

type Chunk = {
  source_type: string;
  source_id: string | null;
  source_label: string;
  source_url?: string | null;
  company_id: string | null;
  client_id?: string | null;
  content: string;
  metadata?: any;
};

async function upsertChunks(chunks: Chunk[]): Promise<number> {
  if (!chunks.length) return 0;
  const s = svc();
  let count = 0;
  // Process in batches of 32 (embedding batch)
  for (let i = 0; i < chunks.length; i += 32) {
    const batch = chunks.slice(i, i + 32);
    const hashes = await Promise.all(batch.map((c) => sha256(`${c.source_type}|${c.source_id ?? ""}|${c.content}`)));
    // Skip already-indexed
    const { data: existing } = await s.from("jarvis_knowledge_chunks").select("content_hash").in("content_hash", hashes);
    const existSet = new Set((existing ?? []).map((e: any) => e.content_hash));
    const todo = batch.filter((_, idx) => !existSet.has(hashes[idx]));
    const todoHashes = hashes.filter((h) => !existSet.has(h));
    if (!todo.length) continue;
    const embs = await embedBatch(todo.map((t) => t.content));
    if (!embs) continue;
    const rows = todo.map((c, idx) => ({
      ...c,
      content_hash: todoHashes[idx],
      embedding: embs[idx] as any,
    }));
    const { error } = await s.from("jarvis_knowledge_chunks").insert(rows);
    if (error) console.error("insert fail", error);
    else count += rows.length;
  }
  return count;
}

function chunkText(text: string, max = 1200): string[] {
  if (!text) return [];
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return [clean];
  const out: string[] = [];
  for (let i = 0; i < clean.length; i += max) out.push(clean.slice(i, i + max));
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const s = svc();
    const stats: Record<string, number> = {};

    // 1. Soluzioni tecniche apprese
    const { data: kb } = await s
      .from("ai_learned_solutions")
      .select("id, problem_description, solution_summary, detailed_steps, machine_brand, machine_model, company_id, updated_at")
      .order("updated_at", { ascending: false })
      .limit(500);
    if (kb?.length) {
      const chunks: Chunk[] = kb.map((k: any) => ({
        source_type: "kb",
        source_id: k.id,
        source_label: `KB ${k.machine_brand || ""} ${k.machine_model || ""}`.trim(),
        company_id: k.company_id,
        content: `${k.problem_description}\n\nSoluzione: ${k.solution_summary}\n\n${k.detailed_steps || ""}`,
      }));
      stats.kb = await upsertChunks(chunks);
    }

    // 1b. Knowledge base articles
    const { data: kbArt } = await s
      .from("knowledge_base_articles")
      .select("id, title, content, excerpt, category, company_id, updated_at")
      .order("updated_at", { ascending: false })
      .limit(300);
    if (kbArt?.length) {
      const chunks: Chunk[] = kbArt.map((a: any) => ({
        source_type: "manual",
        source_id: a.id,
        source_label: `Manuale: ${a.title}`,
        company_id: a.company_id,
        content: `${a.title}\n${a.excerpt ?? ""}\n${a.content ?? ""}`,
      }));
      stats.manuals = await upsertChunks(chunks);
    }

    // 2. Tickets recenti chiusi (ultimi 90gg) con dati di chiusura
    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const { data: closures } = await s
      .from("ticket_closure")
      .select("ticket_id, root_cause, solution_applied, preventive_action, company_id, created_at, tickets!inner(id, ticket_number, subject, description, client_id)")
      .gte("created_at", since)
      .limit(300);
    if (closures?.length) {
      const chunks: Chunk[] = closures.map((cl: any) => ({
        source_type: "ticket",
        source_id: cl.ticket_id,
        source_label: `Ticket ${cl.tickets?.ticket_number}: ${cl.tickets?.subject}`,
        company_id: cl.company_id,
        client_id: cl.tickets?.client_id ?? null,
        content: `${cl.tickets?.subject}\n${cl.tickets?.description ?? ""}\nCausa: ${cl.root_cause ?? ""}\nSoluzione: ${cl.solution_applied ?? ""}\nPrevenzione: ${cl.preventive_action ?? ""}`,
      }));
      stats.tickets = await upsertChunks(chunks);
    }

    // 3. Contracts attivi (sintesi)
    const { data: contracts } = await s
      .from("contracts")
      .select("id, contract_number, contract_type, client_id, company_id, monthly_fee, included_copies_bw, included_copies_color, status, notes")
      .eq("status", "active")
      .limit(500);
    if (contracts?.length) {
      const chunks: Chunk[] = contracts.map((c: any) => ({
        source_type: "contract",
        source_id: c.id,
        source_label: `Contratto ${c.contract_number}`,
        company_id: c.company_id,
        client_id: c.client_id,
        content: `Contratto ${c.contract_number} tipo ${c.contract_type}, canone ${c.monthly_fee || 0}€/mese, copie incluse B/N ${c.included_copies_bw || 0} colore ${c.included_copies_color || 0}. Note: ${c.notes ?? ""}`,
      }));
      stats.contracts = await upsertChunks(chunks);
    }

    // 4. MIF (machines installate)
    const { data: machines } = await s
      .from("machines")
      .select("id, brand, model, serial_number, installation_address, installation_city, status, client_id, company_id")
      .eq("status", "active")
      .limit(800);
    if (machines?.length) {
      const chunks: Chunk[] = machines.map((m: any) => ({
        source_type: "mif",
        source_id: m.id,
        source_label: `MIF ${m.brand} ${m.model} S/N ${m.serial_number || ""}`,
        company_id: m.company_id,
        client_id: m.client_id,
        content: `Macchina ${m.brand} ${m.model} matricola ${m.serial_number || ""} installata presso ${m.installation_address || ""} ${m.installation_city || ""}, stato ${m.status}`,
      }));
      stats.mif = await upsertChunks(chunks);
    }

    return new Response(JSON.stringify({ ok: true, stats }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("index-content err", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "err" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});