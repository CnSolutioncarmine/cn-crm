import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

interface DiscoveredPrinter {
  ip?: string;
  ip_address?: string;
  mac?: string;
  mac_address?: string;
  serial?: string;
  serial_number?: string;
  brand?: string;
  product_brand?: string;
  model?: string;
  product_model?: string;
  [key: string]: unknown;
}

function normalize(p: DiscoveredPrinter) {
  return {
    ip: p.ip || p.ip_address || null,
    mac: (p.mac || p.mac_address || "").toLowerCase() || null,
    serial: p.serial || p.serial_number || null,
    brand: p.brand || p.product_brand || null,
    model: p.model || p.product_model || null,
  };
}

function deviceKey(d: ReturnType<typeof normalize>): string {
  // Use serial > mac > ip as identity
  return d.serial || d.mac || d.ip || JSON.stringify(d);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey);

  try {
    // Get all agents with discovered_printers and last 2 scan sessions
    const { data: agents, error: agErr } = await admin
      .from("agent_instances")
      .select("id, company_id, hostname, discovered_printers, alert_notification_emails, last_heartbeat");
    if (agErr) throw agErr;

    let totalNewChanges = 0;
    const since1h = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    for (const agent of agents || []) {
      const current = Array.isArray(agent.discovered_printers)
        ? (agent.discovered_printers as DiscoveredPrinter[])
        : [];

      // Get last snapshot from agent_scan_sessions.scan_details
      const { data: lastScans } = await admin
        .from("agent_scan_sessions")
        .select("scan_details, started_at")
        .eq("agent_instance_id", agent.id)
        .eq("status", "completed")
        .order("started_at", { ascending: false })
        .limit(2);

      // Previous snapshot = second most recent (so we compare to prior scan, not current)
      const prevSnapshot = lastScans && lastScans.length > 1
        ? (lastScans[1].scan_details as { discovered?: DiscoveredPrinter[] })?.discovered || []
        : [];

      const currentNorm = current.map(normalize);
      const prevNorm = prevSnapshot.map(normalize);

      const currentKeys = new Set(currentNorm.map(deviceKey));
      const prevKeys = new Set(prevNorm.map(deviceKey));

      const appeared = currentNorm.filter((d) => !prevKeys.has(deviceKey(d)));
      const disappeared = prevNorm.filter((d) => !currentKeys.has(deviceKey(d)));

      // Avoid duplicate notifications: check existing recent changes
      const { data: recentChanges } = await admin
        .from("agent_device_changes")
        .select("device_serial, device_mac, device_ip, change_type")
        .eq("agent_instance_id", agent.id)
        .gte("detected_at", since1h);

      const recentKeys = new Set(
        (recentChanges || []).map((c) => `${c.change_type}:${c.device_serial || c.device_mac || c.device_ip}`)
      );

      const newRecords: Array<{
        agent_instance_id: string;
        company_id: string | null;
        change_type: string;
        device_ip: string | null;
        device_mac: string | null;
        device_serial: string | null;
        device_brand: string | null;
        device_model: string | null;
        device_info: Record<string, unknown>;
      }> = [];

      for (const d of appeared) {
        const key = `appeared:${d.serial || d.mac || d.ip}`;
        if (recentKeys.has(key)) continue;
        newRecords.push({
          agent_instance_id: agent.id,
          company_id: agent.company_id,
          change_type: "appeared",
          device_ip: d.ip,
          device_mac: d.mac,
          device_serial: d.serial,
          device_brand: d.brand,
          device_model: d.model,
          device_info: d as Record<string, unknown>,
        });
      }

      for (const d of disappeared) {
        const key = `disappeared:${d.serial || d.mac || d.ip}`;
        if (recentKeys.has(key)) continue;
        newRecords.push({
          agent_instance_id: agent.id,
          company_id: agent.company_id,
          change_type: "disappeared",
          device_ip: d.ip,
          device_mac: d.mac,
          device_serial: d.serial,
          device_brand: d.brand,
          device_model: d.model,
          device_info: d as Record<string, unknown>,
        });
      }

      if (newRecords.length === 0) continue;

      const { data: inserted, error: insErr } = await admin
        .from("agent_device_changes")
        .insert(newRecords)
        .select("id, change_type, device_ip, device_brand, device_model, device_serial");

      if (insErr) {
        console.error(`[detect-device-changes] insert error for agent ${agent.id}`, insErr);
        continue;
      }

      totalNewChanges += inserted?.length || 0;

      // Also create alerts in agent_alerts
      const alerts = (inserted || []).map((c) => ({
        agent_instance_id: agent.id,
        company_id: agent.company_id,
        alert_type: c.change_type === "appeared" ? "new_device_detected" : "device_disappeared",
        severity: c.change_type === "appeared" ? "info" : "warning",
        title: c.change_type === "appeared"
          ? `Nuovo dispositivo rilevato: ${c.device_brand || ""} ${c.device_model || ""}`.trim()
          : `Dispositivo non più rilevato: ${c.device_brand || ""} ${c.device_model || ""}`.trim(),
        message: c.change_type === "appeared"
          ? `Rilevato su IP ${c.device_ip || "n/d"} (SN: ${c.device_serial || "n/d"})`
          : `Ultimo IP noto: ${c.device_ip || "n/d"} (SN: ${c.device_serial || "n/d"})`,
        ip_address: c.device_ip,
        serial_number: c.device_serial,
        data_source: "device-change-detector",
        details: { change_id: c.id, agent_hostname: agent.hostname },
      }));

      if (alerts.length > 0) {
        await admin.from("agent_alerts").insert(alerts);
      }

      // Mark records as notified (email sending out of scope; alert row is the notification)
      await admin
        .from("agent_device_changes")
        .update({ notified: true, notified_at: new Date().toISOString() })
        .in("id", (inserted || []).map((r) => r.id));
    }

    return json({ success: true, agents_processed: agents?.length || 0, new_changes: totalNewChanges });
  } catch (err) {
    console.error("[detect-device-changes]", err);
    return json({ error: (err as Error).message }, 500);
  }
});
