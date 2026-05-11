/**
 * intelligence-analyze — Sprint 5 v4.8.0 (Group D)
 *
 * Endpoint multi-azione per il motore di intelligence:
 *   POST /classify-fingerprint  → riceve un feature vector, ritorna brand/model/confidence
 *   POST /save-energy           → salva metriche energetiche (agent_energy_metrics)
 *   POST /save-prediction       → salva predizioni e crea ticket logistica se richiesto
 *   POST /save-rtt-location     → registra geolocalizzazione RTT del device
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
    const body = await req.json().catch(() => ({}));

    if (action === "classify-fingerprint") {
      const result = classifyFingerprint(body);
      return json({ ok: true, classification: result });
    }

    if (action === "save-energy") {
      const { agent_instance_id, company_id, metrics } = body;
      if (!Array.isArray(metrics) || metrics.length === 0) {
        return json({ error: "metrics[] required" }, 400);
      }
      const rows = metrics.map((m: any) => ({
        agent_instance_id,
        company_id,
        printer_serial: m.serial_number,
        device_brand: m.device_brand,
        device_model: m.device_model,
        period_start: m.period_start,
        period_end: m.period_end,
        active_hours: m.active_hours,
        standby_hours: m.standby_hours,
        sleep_hours: m.sleep_hours,
        power_active_watts: m.power_active_watts,
        power_standby_watts: m.power_standby_watts,
        power_sleep_watts: m.power_sleep_watts,
        estimated_kwh: m.estimated_kwh,
        estimated_co2_kg: m.estimated_co2_kg,
        estimated_cost_eur: m.estimated_cost_eur,
        calculation_method: m.calculation_method,
      }));
      const { error } = await supabase.from("agent_energy_metrics").insert(rows);
      if (error) throw error;
      return json({ ok: true, inserted: rows.length });
    }

    if (action === "save-prediction") {
      const { agent_instance_id, company_id, predictions = [] } = body;
      const autoOrders = predictions.filter((p: any) => p.should_auto_order);

      // Crea alert per ogni auto-order
      for (const p of autoOrders) {
        await supabase.from("agent_alerts").insert({
          agent_instance_id,
          company_id,
          alert_type: "predictive_supply_order",
          severity: "warning",
          title: `Riordino predittivo: ${p.supply_type} (${p.serial})`,
          message: `Livello ${p.current_level}%. Stimato esaurimento in ${p.forecast?.days_to_empty || '?'} giorni. Confidenza: ${p.forecast?.confidence}`,
          serial_number: p.serial,
          data_source: "predictive_forecast",
          confidence_score: p.forecast?.confidence === 'high' ? 0.9 :
                             p.forecast?.confidence === 'medium' ? 0.7 : 0.5,
          details: { prediction: p },
        });
      }
      return json({ ok: true, alerts_created: autoOrders.length });
    }

    if (action === "save-rtt-location") {
      const { agent_instance_id, company_id, target_ip, location } = body;
      if (!target_ip || !location) return json({ error: "target_ip and location required" }, 400);
      // Salva in cache contestuale
      await supabase.from("ai_context_cache").upsert({
        cache_key: `rtt_location_${agent_instance_id}_${target_ip}`,
        cache_type: "rtt_geolocation",
        company_id,
        cache_data: { target_ip, location, agent_instance_id },
        expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
      });
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 404);
  } catch (e: any) {
    console.error("[intelligence-analyze] error:", e);
    return json({ error: e.message || "internal error" }, 500);
  }
});

function classifyFingerprint(features: any) {
  // Stessa logica del modulo agent ma con regole estese e telemetria server-side
  const desc = (features.sys_descr || "").toLowerCase();
  const server = (features.http_headers?.server || "").toLowerCase();
  const oui = features.mac_oui;
  const ports = features.open_ports || [];

  const ouiMap: Record<string, { brand: string; confidence: number }> = {
    "00184D": { brand: "Ricoh", confidence: 0.9 },
    "00266C": { brand: "Konica Minolta", confidence: 0.9 },
    "0017C8": { brand: "Kyocera", confidence: 0.9 },
    "0080A3": { brand: "Lexmark", confidence: 0.9 },
    "0021B7": { brand: "Brother", confidence: 0.9 },
    "00204E": { brand: "HP", confidence: 0.9 },
    "94C7AF": { brand: "Canon", confidence: 0.9 },
    "ECB1D7": { brand: "Epson", confidence: 0.9 },
  };
  if (oui && ouiMap[oui]) {
    return { ...ouiMap[oui], reason: "mac_oui_match", model: extractModel(desc) };
  }

  // sysDescr keywords
  const brandKeywords: Record<string, string> = {
    "hp ": "HP", "xerox": "Xerox", "canon": "Canon", "epson": "Epson",
    "brother": "Brother", "kyocera": "Kyocera", "ricoh": "Ricoh",
    "konica": "Konica Minolta", "lexmark": "Lexmark", "samsung": "Samsung",
    "olivetti": "Olivetti", "sharp": "Sharp", "toshiba": "Toshiba",
  };
  for (const [k, brand] of Object.entries(brandKeywords)) {
    if (desc.includes(k)) {
      return { brand, confidence: 0.75, reason: "sys_descr_keyword", model: extractModel(desc) };
    }
  }

  // Port-based heuristic
  if (ports.includes(9100) && ports.includes(631)) {
    return { brand: "unknown_printer", confidence: 0.5, reason: "raw_9100_ipp_open" };
  }

  // HTTP server header
  if (server.includes("hp")) return { brand: "HP", confidence: 0.6, reason: "http_server_header" };

  return { brand: "unknown", confidence: 0, reason: "no_match" };
}

function extractModel(desc: string): string | null {
  // Pattern comuni: "HP LaserJet M404dn", "Konica bizhub C284e", etc.
  const m = desc.match(/(laserjet|bizhub|workforce|imageclass|brava|ecosys|xpress|aficio)\s*[a-z0-9-]+/i);
  return m ? m[0] : null;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
