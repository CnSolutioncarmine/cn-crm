/**
 * printer-config-backup
 * - POST /save: agent invia il backup catturato
 * - GET ?serial=xxx: lista backup di una stampante
 * - GET ?id=xxx: dettaglio singolo backup
 * - POST /diff: confronta due backup (restituisce keys aggiunte/rimosse/modificate)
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
    if (req.method === "POST" && action === "save") {
      const body = await req.json();
      const {
        agent_instance_id,
        printer_serial,
        printer_ip,
        printer_brand,
        printer_model,
        backup_method,
        backup_data,
        notes,
      } = body;

      if (!printer_serial || !backup_data) {
        return json({ error: "printer_serial and backup_data required" }, 400);
      }

      let companyId = null;
      if (agent_instance_id) {
        const { data: agent } = await supabase
          .from("agent_instances")
          .select("company_id")
          .eq("id", agent_instance_id)
          .single();
        companyId = agent?.company_id;
      }

      const sizeBytes = JSON.stringify(backup_data).length;

      const { data, error } = await supabase
        .from("printer_config_backups")
        .insert({
          agent_instance_id,
          company_id: companyId,
          printer_serial,
          printer_ip,
          printer_brand,
          printer_model,
          backup_method: backup_method || "snmp",
          backup_data,
          backup_size_bytes: sizeBytes,
          notes,
        })
        .select()
        .single();

      if (error) throw error;
      return json({ ok: true, backup: data });
    }

    if (req.method === "POST" && action === "diff") {
      const { backup_id_a, backup_id_b } = await req.json();
      if (!backup_id_a || !backup_id_b) {
        return json({ error: "backup_id_a and backup_id_b required" }, 400);
      }

      const { data: backups } = await supabase
        .from("printer_config_backups")
        .select("id, backup_data, captured_at")
        .in("id", [backup_id_a, backup_id_b]);

      if (!backups || backups.length !== 2) {
        return json({ error: "Backup non trovato" }, 404);
      }

      const a = backups.find((b) => b.id === backup_id_a);
      const b = backups.find((b) => b.id === backup_id_b);
      const diff = computeDiff(a?.backup_data || {}, b?.backup_data || {});
      return json({ diff, a: a?.captured_at, b: b?.captured_at });
    }

    if (req.method === "GET") {
      const id = url.searchParams.get("id");
      const serial = url.searchParams.get("serial");

      if (id) {
        const { data, error } = await supabase
          .from("printer_config_backups")
          .select("*")
          .eq("id", id)
          .single();
        if (error) throw error;
        return json({ backup: data });
      }

      if (serial) {
        const { data, error } = await supabase
          .from("printer_config_backups")
          .select("id, printer_serial, printer_brand, printer_model, backup_method, backup_size_bytes, captured_at, notes")
          .eq("printer_serial", serial)
          .order("captured_at", { ascending: false })
          .limit(50);
        if (error) throw error;
        return json({ backups: data || [] });
      }

      return json({ error: "id or serial required" }, 400);
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (e: any) {
    console.error("[printer-config-backup]", e);
    return json({ error: e.message }, 500);
  }
});

function computeDiff(a: any, b: any) {
  const allKeys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  const added: string[] = [];
  const removed: string[] = [];
  const changed: Array<{ key: string; from: any; to: any }> = [];

  for (const k of allKeys) {
    if (!(k in a)) added.push(k);
    else if (!(k in b)) removed.push(k);
    else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) {
      changed.push({ key: k, from: a[k], to: b[k] });
    }
  }
  return { added, removed, changed };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
