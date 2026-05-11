import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-agent-signature, x-agent-timestamp, x-agent-hmac-register',
};

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/**
 * Recursively sanitize any value to remove PostgreSQL-incompatible Unicode escapes (\u0000)
 * and control characters from all strings in objects, arrays, etc.
 */
function sanitizeForPg(val: any): any {
  if (val === null || val === undefined) return val;
  if (typeof val === 'string') {
    return val.replace(/\x00/g, '').replace(/\\u0000/g, '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  }
  if (Array.isArray(val)) return val.map(sanitizeForPg);
  if (typeof val === 'object') {
    const result: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      result[k] = sanitizeForPg(v);
    }
    return result;
  }
  return val;
}
/**
 * Estimate page/color coverage from delta toner vs delta counters
 * between current reading and previous one stored in agent_readings_history.
 *
 * Returns null when delta is too small or unreliable (toner refilled, no pages printed, etc.).
 * Yield defaults: 5000 pages B/W, 6000 pages color, 5% coverage reference.
 * Per-model overrides via models.model_specs (Yield Toner B/N / Colore / Coverage di riferimento).
 */
async function estimateCoverageFromHistory(
  adminClient: any,
  companyId: string,
  mpsDeviceId: string,
  newCounterMono: number | null | undefined,
  newCounterColor: number | null | undefined,
  newTonerBlack: number | null | undefined,
  newTonerCyan: number | null | undefined,
  newTonerMagenta: number | null | undefined,
  newTonerYellow: number | null | undefined,
  productBrand: string | null,
  productModel: string | null,
): Promise<{ page_coverage: number | null; color_coverage: number | null; estimated: boolean }> {
  const result = { page_coverage: null as number | null, color_coverage: null as number | null, estimated: false };
  try {
    const { data: prevRows } = await adminClient
      .from("agent_readings_history")
      .select("counter_mono, counter_color, toner_black, toner_cyan, toner_magenta, toner_yellow, reading_at")
      .eq("mps_device_id", mpsDeviceId)
      .order("reading_at", { ascending: false })
      .limit(1);

    const prev = prevRows?.[0];
    if (!prev) return result;

    let yieldBw = 5000;
    let yieldColor = 6000;
    let coverageRef = 5;
    if (productBrand && productModel) {
      const { data: model } = await adminClient
        .from("models")
        .select("id")
        .eq("company_id", companyId)
        .ilike("brand", productBrand)
        .ilike("model", productModel)
        .maybeSingle();
      if (model?.id) {
        const { data: specs } = await adminClient
          .from("model_specs")
          .select("spec_key, spec_value")
          .eq("model_id", model.id);
        for (const s of specs || []) {
          const key = String(s.spec_key || "").toLowerCase();
          const num = parseFloat(String(s.spec_value || "").replace(/[^\d.,]/g, "").replace(",", "."));
          if (!isFinite(num) || num <= 0) continue;
          if (key.includes("yield toner b/n") || key.includes("yield toner bn")) yieldBw = num;
          else if (key.includes("yield toner colore") || key.includes("yield toner color")) yieldColor = num;
          else if (key.includes("coverage di riferimento") || key.includes("coverage reference")) coverageRef = num;
        }
      }
    }

    if (newCounterMono != null && prev.counter_mono != null && newTonerBlack != null && prev.toner_black != null) {
      const deltaPages = newCounterMono - prev.counter_mono;
      const deltaToner = prev.toner_black - newTonerBlack;
      if (deltaPages >= 50 && deltaToner > 0 && deltaToner <= 100) {
        const cov = (deltaToner / deltaPages) * (yieldBw / 100) * coverageRef;
        if (cov > 0 && cov < 100) {
          result.page_coverage = Math.round(cov * 100) / 100;
          result.estimated = true;
        }
      }
    }

    if (newCounterColor != null && prev.counter_color != null) {
      const deltaPagesColor = newCounterColor - prev.counter_color;
      const deltas: number[] = [];
      if (newTonerCyan != null && prev.toner_cyan != null) deltas.push(prev.toner_cyan - newTonerCyan);
      if (newTonerMagenta != null && prev.toner_magenta != null) deltas.push(prev.toner_magenta - newTonerMagenta);
      if (newTonerYellow != null && prev.toner_yellow != null) deltas.push(prev.toner_yellow - newTonerYellow);
      const positiveDeltas = deltas.filter((d) => d > 0 && d <= 100);
      if (deltaPagesColor >= 50 && positiveDeltas.length > 0) {
        const avgDelta = positiveDeltas.reduce((a, b) => a + b, 0) / positiveDeltas.length;
        const cov = (avgDelta / deltaPagesColor) * (yieldColor / 100) * coverageRef;
        if (cov > 0 && cov < 100) {
          result.color_coverage = Math.round(cov * 100) / 100;
          result.estimated = true;
        }
      }
    }
  } catch (e: any) {
    console.warn(`[coverage-estimate] error for ${mpsDeviceId}:`, e?.message);
  }
  return result;
}

/**
 * Sync a CN Agent reading into meter_readings + machines (mirror of useSyncMPSReadings logic).
 * - Skips when counters are unchanged or go backwards.
 * - Computes delta_bw / delta_color vs the previous chronological reading.
 * - Computes excess_bw / excess_color / excess_cost from active contract_machines.
 * - Updates machines.current_counter_bw/color, last_reading_date, mps_last_sync.
 */
async function syncMeterReadingFromAgent(
  adminClient: any,
  machineId: string,
  mpsDeviceId: string,
  counterMono: number | null | undefined,
  counterColor: number | null | undefined,
): Promise<void> {
  try {
    if ((counterMono == null) && (counterColor == null)) return;

    const newCounterBw = counterMono ?? 0;
    const newCounterColor = counterColor ?? 0;
    const readingAt = new Date().toISOString();
    const readingDate = readingAt.split("T")[0];

    const { data: prevReadings } = await adminClient
      .from("meter_readings")
      .select("counter_bw, counter_color, reading_at")
      .eq("machine_id", machineId)
      .lt("reading_at", readingAt)
      .order("reading_at", { ascending: false, nullsFirst: false })
      .limit(1);

    const prevReading = prevReadings?.[0];
    if (prevReading) {
      const prevBw = prevReading.counter_bw || 0;
      const prevColor = prevReading.counter_color || 0;
      // Skip unchanged
      if (newCounterBw === prevBw && newCounterColor === prevColor) return;
      // Skip backwards (avoid corrupting history)
      if (newCounterBw < prevBw || newCounterColor < prevColor) {
        console.warn(`[meter-sync] Skipping backward counters for machine ${machineId}: bw ${prevBw}->${newCounterBw}, color ${prevColor}->${newCounterColor}`);
        return;
      }
    }

    const delta_bw = prevReading ? newCounterBw - (prevReading.counter_bw || 0) : newCounterBw;
    const delta_color = prevReading ? newCounterColor - (prevReading.counter_color || 0) : newCounterColor;

    let excess_bw = 0, excess_color = 0, excess_cost = 0;
    let contractId: string | null = null;

    const { data: contractMachine } = await adminClient
      .from("contract_machines")
      .select("contract_id, included_copies_bw, included_copies_color, extra_copy_cost_bw, extra_copy_cost_color")
      .eq("machine_id", machineId)
      .is("end_date", null)
      .limit(1)
      .maybeSingle();

    if (contractMachine) {
      contractId = contractMachine.contract_id;
      excess_bw = Math.max(0, delta_bw - (contractMachine.included_copies_bw || 0));
      excess_color = Math.max(0, delta_color - (contractMachine.included_copies_color || 0));
      excess_cost = (excess_bw * (contractMachine.extra_copy_cost_bw || 0)) +
                    (excess_color * (contractMachine.extra_copy_cost_color || 0));
    }

    const { error: insertErr } = await adminClient.from("meter_readings").insert({
      machine_id: machineId,
      contract_id: contractId,
      reading_at: readingAt,
      reading_date: readingDate,
      counter_bw: newCounterBw,
      counter_color: newCounterColor,
      delta_bw,
      delta_color,
      excess_bw,
      excess_color,
      excess_cost,
      source: "cn_agent",
      notes: `Lettura automatica da CN Agent (Device ID: ${mpsDeviceId})`,
    });
    if (insertErr) {
      console.error(`[meter-sync] Insert meter_reading failed for machine ${machineId}:`, insertErr.message);
      return;
    }

    await adminClient.from("machines").update({
      current_counter_bw: newCounterBw,
      current_counter_color: newCounterColor,
      last_reading_date: readingDate,
      mps_last_sync: readingAt,
    }).eq("id", machineId);
  } catch (e) {
    console.error(`[meter-sync] Unexpected error for machine ${machineId}:`, (e as Error).message);
  }
}

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
    if (i === 3) code += '-';
  }
  return code;
}

function generateHmacSecret(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Verify HMAC-SHA256 signature on agent requests.
 * Returns true if valid, false if invalid.
 * Allows 5-minute timestamp window to prevent replay attacks.
 */
async function verifyAgentSignature(
  req: Request,
  payload: string,
  hmacSecret: string
): Promise<boolean> {
  const signature = req.headers.get('X-Agent-Signature');
  const timestamp = req.headers.get('X-Agent-Timestamp');
  
  if (!signature || !timestamp) return false;
  
  // Check timestamp is within 5 minutes
  const ts = parseInt(timestamp);
  if (isNaN(ts) || Math.abs(Date.now() - ts) > 5 * 60 * 1000) return false;
  
  // Compute expected HMAC
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(hmacSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${payload}:${timestamp}`)
  );
  const expected = Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, '0')).join('');
  
  // Constant-time comparison
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Validate agent identity and optionally verify HMAC signature.
 * Returns agent data or null.
 */
async function validateAgent(
  adminClient: any,
  agentId: string,
  req: Request,
  bodyStr?: string
): Promise<{ id: string; company_id: string; hmac_secret: string | null } | null> {
  if (!agentId) return null;
  
  const { data: agent } = await adminClient.from("agent_instances")
    .select("id, company_id, hmac_secret")
    .eq("id", agentId)
    .maybeSingle();
  
  if (!agent) return null;
  
  // If agent has HMAC secret configured, verify signature
  if (agent.hmac_secret) {
    const payload = bodyStr || agentId;
    const valid = await verifyAgentSignature(req, payload, agent.hmac_secret);
    if (!valid) {
      // Check if agent is trying to register a new HMAC secret (re-sync after restart)
      const newHmac = req.headers.get('X-Agent-Hmac-Register');
      if (newHmac && newHmac.length >= 32) {
        // Verify the signature with the NEW secret to prove agent owns it
        const validNew = await verifyAgentSignature(req, bodyStr || agentId, newHmac);
        if (validNew) {
          await adminClient.from("agent_instances").update({ hmac_secret: newHmac }).eq("id", agentId);
          console.log(`[Security] HMAC re-synced for agent ${agentId}`);
          agent.hmac_secret = newHmac;
          return agent;
        }
      }
      console.warn(`[Security] Invalid HMAC signature for agent ${agentId}`);
      return null;
    }
  } else {
    // No HMAC on server — accept and register if agent provides one
    const newHmac = req.headers.get('X-Agent-Hmac-Register');
    if (newHmac && newHmac.length >= 32) {
      const validNew = await verifyAgentSignature(req, bodyStr || agentId, newHmac);
      if (validNew) {
        await adminClient.from("agent_instances").update({ hmac_secret: newHmac }).eq("id", agentId);
        console.log(`[Security] HMAC registered for agent ${agentId}`);
        agent.hmac_secret = newHmac;
      }
    }
  }
  
  return agent;
}

function resolveDeviceId(agentId: string, serial: string | null, ip: string | null): string {
  if (serial && serial.length > 2) return `agent-serial-${serial}`;
  return `agent-${agentId}-${ip || 'unknown'}`;
}

/**
 * Server-side OID interpretation using oid_registry table.
 * Takes raw OID→value map from agent + brand/model, looks up field mappings,
 * and returns interpreted values that override agent-parsed data.
 */
async function interpretRawOids(
  adminClient: any,
  rawOids: Record<string, string>,
  brand: string | null,
  model: string | null
): Promise<Record<string, any>> {
  if (!rawOids || Object.keys(rawOids).length === 0) return {};

  const oidKeys = Object.keys(rawOids);
  
  // Fetch matching OID registry entries
  // We need entries where oid matches AND (brand matches or brand is '*')
  const { data: registryEntries } = await adminClient
    .from("oid_registry")
    .select("oid, brand, model_pattern, field_name, value_type, transform_rule, priority, category")
    .eq("is_active", true)
    .in("oid", oidKeys)
    .order("priority", { ascending: false });

  if (!registryEntries || registryEntries.length === 0) return {};

  const brandLower = (brand || '').toLowerCase();
  const modelLower = (model || '').toLowerCase();

  // Group entries by field_name, pick highest priority match per field
  const fieldValues: Record<string, { value: any; priority: number }> = {};

  for (const entry of registryEntries) {
    const entryBrand = entry.brand.toLowerCase();
    const entryModel = (entry.model_pattern || '*').toLowerCase();

    // Check brand match
    if (entryBrand !== '*' && entryBrand !== brandLower) continue;

    // Check model match (supports wildcard)
    if (entryModel !== '*') {
      if (entryModel.includes('*')) {
        const pattern = entryModel.replace(/\*/g, '.*');
        if (!new RegExp(`^${pattern}$`).test(modelLower)) continue;
      } else if (entryModel !== modelLower) continue;
    }

    const rawValue = rawOids[entry.oid];
    if (rawValue === undefined || rawValue === '') continue;

    let parsedValue: any = rawValue;

    // Parse based on value_type
    if (entry.value_type === 'integer') {
      const num = parseInt(rawValue, 10);
      if (isNaN(num) || num < 0) continue;
      parsedValue = num;
    } else if (entry.value_type === 'percentage') {
      const num = parseInt(rawValue, 10);
      if (isNaN(num)) continue;
      parsedValue = Math.max(0, Math.min(100, num));
    }

    // Apply transform rule if present
    if (entry.transform_rule && parsedValue != null) {
      try {
        // Simple transform rules: "subtract:OID" means value = this - value_at_other_oid
        if (entry.transform_rule.startsWith('subtract:')) {
          const otherOid = entry.transform_rule.substring(9);
          const otherVal = parseInt(rawOids[otherOid] || '0', 10);
          if (!isNaN(otherVal)) parsedValue = parsedValue - otherVal;
        }
      } catch { /* ignore transform errors */ }
    }

    // Brand-specific entry gets higher effective priority than wildcard
    const effectivePriority = (entry.priority || 0) + (entryBrand !== '*' ? 1000 : 0) + (entryModel !== '*' ? 500 : 0);

    const existing = fieldValues[entry.field_name];
    if (!existing || effectivePriority > existing.priority) {
      fieldValues[entry.field_name] = { value: parsedValue, priority: effectivePriority };
    }
  }

  // Convert to simple field→value map
  const result: Record<string, any> = {};
  for (const [field, { value }] of Object.entries(fieldValues)) {
    result[field] = value;
  }

  return result;
}

function extractSupplyFields(r: any): Record<string, number | null> {
  const supplies: any[] = r.all_supplies || [];
  const result: Record<string, number | null> = {
    waste_toner: r.waste_toner ?? null, fuser_unit: null, transfer_belt: null,
    transfer_roller: null, maintenance_kit_level: null,
  };

  for (const s of supplies) {
    if (s.pct == null) continue;
    const desc = (s.description || '').toLowerCase();
    const cls = s.supplyClass || 0;

    const isWaste = cls === 8 || cls === 20 || desc.includes('waste') || desc.includes('residuo') ||
      desc.includes('maintenance box') || desc.includes('maint') || desc.includes('ink collector') ||
      desc.includes('used ink') || desc.includes('raccolta');
    if (isWaste && result.waste_toner == null) { result.waste_toner = s.pct; continue; }

    const isFuser = cls === 15 || desc.includes('fuser') || desc.includes('fusore');
    if (isFuser && result.fuser_unit == null) { result.fuser_unit = s.pct; continue; }

    if ((desc.includes('transfer') && desc.includes('belt')) || desc.includes('cinghia')) {
      if (result.transfer_belt == null) result.transfer_belt = s.pct; continue;
    }
    if ((desc.includes('transfer') && desc.includes('roller')) || (desc.includes('rullo') && desc.includes('transfer'))) {
      if (result.transfer_roller == null) result.transfer_roller = s.pct; continue;
    }
    if (desc.includes('maintenance kit') || desc.includes('kit manutenzione') || desc.includes('maint kit')) {
      if (result.maintenance_kit_level == null) result.maintenance_kit_level = s.pct; continue;
    }
  }

  if (r.extended_telemetry?.periodic_parts) {
    const pp = r.extended_telemetry.periodic_parts;
    if (pp.fuser != null && result.fuser_unit == null) result.fuser_unit = pp.fuser;
    if (pp.transfer_belt != null && result.transfer_belt == null) result.transfer_belt = pp.transfer_belt;
    if (pp.maintenance_unit != null && result.maintenance_kit_level == null) result.maintenance_kit_level = pp.maintenance_unit;
    if (pp.waste_ink_pad != null && result.waste_toner == null) result.waste_toner = pp.waste_ink_pad;
  }

  return result;
}

async function cleanupDuplicateDevices(adminClient: any, companyId: string, serial: string, canonicalDeviceId: string) {
  if (!serial || serial.length <= 2) return;
  const { data: oldDevices } = await adminClient.from("mps_device_cache").select("mps_device_id")
    .eq("company_id", companyId).eq("serial_number", serial).neq("mps_device_id", canonicalDeviceId);
  if (oldDevices && oldDevices.length > 0) {
    const oldIds = oldDevices.map((d: any) => d.mps_device_id);
    for (const oldId of oldIds) {
      await adminClient.from("machines").update({ mps_device_id: canonicalDeviceId, mps_last_sync: new Date().toISOString() }).eq("mps_device_id", oldId).eq("company_id", companyId);
      await adminClient.from("agent_alerts").update({ mps_device_id: canonicalDeviceId }).eq("mps_device_id", oldId);
      await adminClient.from("agent_readings_history").update({ mps_device_id: canonicalDeviceId }).eq("mps_device_id", oldId);
    }
    await adminClient.from("mps_device_cache").delete().eq("company_id", companyId).eq("serial_number", serial).neq("mps_device_id", canonicalDeviceId);
  }
}

async function processAlerts(adminClient: any, companyId: string, agentId: string, deviceId: string, reading: any, localAlerts: any[]) {
  const { data: rules } = await adminClient.from("agent_alert_rules")
    .select("*").or(`company_id.is.null,company_id.eq.${companyId}`).eq("is_active", true);

  const activeRules = rules || [];
  const generatedAlerts: any[] = [];

  for (const alert of localAlerts) {
    const rule = activeRules.find((r: any) => r.alert_type === alert.alert_type);
    
    const { data: existing } = await adminClient.from("agent_alerts").select("id, occurrences_count, muted_until, mute_below_percent")
      .eq("mps_device_id", deviceId).eq("alert_type", alert.alert_type)
      .is("resolved_at", null).maybeSingle();

    if (existing) {
      // Estrai livello attuale dai details (se presente)
      const d = alert.details || {};
      const currentLevel: number | null = [d.toner_level, d.drum_level, d.waste_level, d.level, d.percent, d.current_level]
        .find((x: any) => typeof x === "number") ?? null;

      const isMutedByTime = existing.muted_until && new Date(existing.muted_until) > new Date();
      const shouldWakeByPercent =
        existing.mute_below_percent !== null &&
        existing.mute_below_percent !== undefined &&
        currentLevel !== null &&
        currentLevel <= existing.mute_below_percent;

      if (isMutedByTime && !shouldWakeByPercent) continue;

      // Riattivazione (per scadenza tempo o per soglia raggiunta): clear mute fields
      const updatePayload: any = {
        occurrences_count: (existing.occurrences_count || 1) + 1,
        last_occurrence_at: new Date().toISOString(),
        severity: alert.severity,
        message: alert.message,
        details: alert.details,
        data_source: alert.data_source || 'snmp_rfc',
        confidence_score: alert.confidence_score,
      };
      if (shouldWakeByPercent || (existing.muted_until && new Date(existing.muted_until) <= new Date())) {
        updatePayload.muted_until = null;
        updatePayload.mute_below_percent = null;
      }
      await adminClient.from("agent_alerts").update(updatePayload).eq("id", existing.id);
      continue;
    }

    const alertData: any = {
      company_id: companyId, agent_instance_id: agentId, mps_device_id: deviceId,
      serial_number: alert.serial_number, alert_type: alert.alert_type,
      severity: alert.severity, title: alert.title, message: alert.message,
      details: alert.details, data_source: alert.data_source || 'snmp_rfc',
      confidence_score: alert.confidence_score,
    };

    const { data: newAlert } = await adminClient.from("agent_alerts").insert(alertData).select("id").single();
    generatedAlerts.push(newAlert);

    if (rule?.auto_create_ticket && newAlert) {
      await createTicketFromAlert(adminClient, companyId, deviceId, alert, rule, newAlert.id);
    }
  }

  return generatedAlerts;
}

async function createTicketFromAlert(adminClient: any, companyId: string, deviceId: string, alert: any, rule: any, alertId: string) {
  const { data: existingTicket } = await adminClient.from("tickets").select("id")
    .eq("company_id", companyId).eq("status", "aperto")
    .ilike("title", `%${alert.alert_type}%`)
    .maybeSingle();

  if (existingTicket) return;

  const { data: device } = await adminClient.from("mps_device_cache").select("machine_id, serial_number, product_model")
    .eq("mps_device_id", deviceId).eq("company_id", companyId).maybeSingle();

  let clientId = null;
  let machineId = device?.machine_id || null;

  if (machineId) {
    const { data: machine } = await adminClient.from("machines").select("client_id").eq("id", machineId).maybeSingle();
    clientId = machine?.client_id;
  }

  const year = new Date().getFullYear();
  const { data: lastTicket } = await adminClient.from("tickets").select("ticket_number")
    .eq("company_id", companyId).ilike("ticket_number", `L%/${year}`)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();

  let nextNum = 1;
  if (lastTicket?.ticket_number) {
    const match = lastTicket.ticket_number.match(/L(\d+)\//);
    if (match) nextNum = parseInt(match[1]) + 1;
  }
  const ticketNumber = `L${String(nextNum).padStart(5, '0')}/${year}`;

  const ticketType = rule.ticket_type || 'assistenza';
  const ticketPriority = rule.ticket_priority || 'media';

  const { data: newTicket } = await adminClient.from("tickets").insert({
    company_id: companyId,
    ticket_number: ticketNumber,
    title: `[Auto] ${alert.title}`,
    description: `Alert automatico: ${alert.message}\n\nDispositivo: ${device?.product_model || 'N/A'} (${alert.serial_number || deviceId})`,
    status: 'aperto',
    priority: ticketPriority,
    type: ticketType,
    client_id: clientId,
    machine_id: machineId,
    source: 'monitoring',
  }).select("id").single();

  if (newTicket) {
    await adminClient.from("agent_alerts").update({ auto_ticket_id: newTicket.id }).eq("id", alertId);
    console.log(`[Alert→Ticket] Created ${ticketNumber} for alert ${alert.alert_type} on ${deviceId}`);
  }
}

/**
 * Detect toner/cartridge installations by comparing current supply levels
 * with previous readings. Two detection methods:
 * 1. Level jump: supply goes from ≤15% to ≥90% between two consecutive readings
 * 2. Cartridge change count: enterprise OID counter incremented
 */
async function detectSupplyInstallations(
  adminClient: any, companyId: string, deviceId: string, agentId: string,
  reading: any, enterpriseExtras: Record<string, any>
) {
  const supplies = reading.all_supplies || [];
  if (supplies.length === 0) return;

  // Get previous supply levels for this device
  const { data: prevSupplies } = await adminClient
    .from("mps_device_supplies_history")
    .select("supply_index, supply_description, supply_color, level_pct, created_at")
    .eq("mps_device_id", deviceId)
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(50); // last batch of supplies

  if (!prevSupplies || prevSupplies.length === 0) return;

  // Group previous supplies by index (take most recent per index)
  const prevByIndex: Record<number, any> = {};
  for (const ps of prevSupplies) {
    if (ps.supply_index != null && !prevByIndex[ps.supply_index]) {
      prevByIndex[ps.supply_index] = ps;
    }
  }

  const installations: any[] = [];

  // Method 1: Level jump detection
  for (const s of supplies) {
    if (s.pct == null || s.index == null) continue;
    const prev = prevByIndex[s.index];
    if (!prev || prev.level_pct == null) continue;

    // Detect: was ≤40% now ≥85% → new supply installed
    // Soglia ampliata per catturare anche sostituzioni preventive
    if (prev.level_pct <= 40 && s.pct >= 85) {
      installations.push({
        company_id: companyId,
        mps_device_id: deviceId,
        agent_instance_id: agentId,
        serial_number: reading.serial_number || null,
        supply_description: s.description || '',
        supply_color: s.colorant || null,
        supply_type: classifySupplyType(s.supplyClass, s.description),
        supply_index: s.index,
        installed_at: new Date().toISOString(),
        detection_method: 'level_jump',
        level_before: prev.level_pct,
        level_after: s.pct,
      });
    }
  }

  // Method 2: Cartridge change count detection
  const cartridgeChanges = enterpriseExtras.cartridge_changes;
  if (cartridgeChanges) {
    // Get previous cartridge change counts from last device cache
    const { data: prevCache } = await adminClient
      .from("mps_device_cache")
      .select("extended_telemetry")
      .eq("mps_device_id", deviceId)
      .eq("company_id", companyId)
      .maybeSingle();

    const prevChanges = prevCache?.extended_telemetry?.cartridge_changes;
    if (prevChanges) {
      for (const [slot, count] of Object.entries(cartridgeChanges)) {
        const prevCount = (prevChanges as any)[slot];
        if (prevCount != null && (count as number) > prevCount) {
          const colorMap: Record<string, string> = {
            slot1_black: 'black', slot2_cyan: 'cyan',
            slot3_magenta: 'magenta', slot4_yellow: 'yellow',
          };
          installations.push({
            company_id: companyId,
            mps_device_id: deviceId,
            agent_instance_id: agentId,
            serial_number: reading.serial_number || null,
            supply_description: `Cartridge ${slot}`,
            supply_color: colorMap[slot] || null,
            supply_type: 'toner',
            installed_at: new Date().toISOString(),
            detection_method: 'cartridge_change_count',
            cartridge_change_count: count as number,
          });
        }
      }
    }
  }

  if (installations.length > 0) {
    // Auto-match with consumable_specifications via snmp_codes
    for (const inst of installations) {
      if (inst.supply_description) {
        const { data: spec } = await adminClient
          .from("consumable_specifications")
          .select("id")
          .eq("company_id", companyId)
          .contains("snmp_codes", [inst.supply_description])
          .maybeSingle();
        if (spec) inst.matched_consumable_spec_id = spec.id;
      }
    }

    const { error } = await adminClient.from("device_supply_installations").insert(installations);
    if (error) {
      console.error(`[SupplyInstall] Insert error:`, error.message);
    } else {
      console.log(`[SupplyInstall] Detected ${installations.length} new installations for ${deviceId}`);
    }
  }
}

function classifySupplyType(supplyClass: number, description: string): string {
  const desc = (description || '').toLowerCase();
  if (supplyClass === 3 || desc.includes('toner') || desc.includes('ink') || desc.includes('cartridge')) return 'toner';
  if (supplyClass === 4 || desc.includes('drum') || desc.includes('tamburo') || desc.includes('photoconductor')) return 'drum';
  if (supplyClass === 8 || supplyClass === 20 || desc.includes('waste') || desc.includes('maintenance')) return 'waste';
  if (supplyClass === 15 || desc.includes('fuser')) return 'fuser';
  if (desc.includes('transfer')) return 'transfer';
  return 'other';
}

async function saveSupplyHistory(adminClient: any, companyId: string, deviceId: string, agentId: string, reading: any) {
  const supplies = reading.all_supplies || [];
  if (supplies.length === 0) return;

  const records = supplies.filter((s: any) => s.pct != null).map((s: any) => ({
    company_id: companyId,
    mps_device_id: deviceId,
    agent_instance_id: agentId,
    supply_index: s.index,
    supply_description: s.description || '',
    supply_class: s.supplyClass || 0,
    supply_type: s.supplyType || 0,
    supply_color: s.colorant || null,
    colorant: s.colorant || '',
    level_pct: s.pct,
    raw_level: s.rawLevel ?? null,
    raw_max_level: s.rawMaxLevel ?? null,
    source: s.source || reading.data_source || 'snmp_rfc',
    confidence: s.source === 'epson_enterprise' ? 90 : (reading.confidence_score || 50),
  }));

  if (records.length > 0) {
    await adminClient.from("mps_device_supplies_history").insert(records);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const path = url.pathname.split("/").pop() || "";

  try {
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // POST /activate — generates and returns HMAC secret
    if (req.method === "POST" && path === "activate") {
      const { code, hostname, os_info, agent_version } = await req.json();
      if (!code) return json({ error: "Codice di attivazione richiesto" }, 400);
      const normalizedCode = code.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
      const { data: agent, error } = await adminClient.from("agent_instances").select("*")
        .eq("activation_code", normalizedCode).eq("status", "pending").maybeSingle();
      if (error || !agent) return json({ error: "Codice non valido o scaduto" }, 404);
      if (agent.activation_expires_at && new Date(agent.activation_expires_at) < new Date())
        return json({ error: "Codice scaduto. Generane uno nuovo dal CRM." }, 410);

      let targetAgentId = agent.id;
      if (hostname && agent.company_id) {
        const { data: existingAgent } = await adminClient.from("agent_instances")
          .select("id").eq("company_id", agent.company_id).eq("hostname", hostname)
          .neq("id", agent.id).neq("status", "pending")
          .order("last_heartbeat", { ascending: false }).limit(1).maybeSingle();

        if (existingAgent) {
          targetAgentId = existingAgent.id;
          await adminClient.from("agent_instances").delete().eq("id", agent.id);
          console.log(`[Activate] Reusing existing agent ${targetAgentId} for hostname ${hostname}, deleted pending ${agent.id}`);
        }
      }

      // Generate HMAC secret for this agent
      const hmacSecret = generateHmacSecret();

      await adminClient.from("agent_instances").update({
        status: "online", last_heartbeat: new Date().toISOString(),
        hostname: hostname || null, os_info: os_info || null,
        agent_version: agent_version || null, activation_code: null,
        hmac_secret: hmacSecret,
      }).eq("id", targetAgentId);

      await adminClient.from("agent_activation_audit").insert({
        agent_instance_id: targetAgentId, company_id: agent.company_id,
        action: "activated", details: { hostname, os_info, agent_version, reused: targetAgentId !== agent.id, hmac_configured: true },
      });

      return json({
        success: true, agent_id: targetAgentId, company_id: agent.company_id,
        scan_interval_minutes: agent.scan_interval_minutes || 15, manual_ips: agent.manual_ips || [],
        hmac_secret: hmacSecret,
      });
    }

    // POST /generate-code
    if (req.method === "POST" && path === "generate-code") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
      const supabase = createClient(supabaseUrl, supabaseAnonKey, { global: { headers: { Authorization: authHeader } } });
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) return json({ error: "Token non valido" }, 401);

      const { data: emp } = await adminClient.from("employees").select("company_id").eq("user_id", user.id).maybeSingle();
      const code = generateCode();
      const expiresAt = new Date(); expiresAt.setHours(expiresAt.getHours() + 24);

      await adminClient.from("agent_instances").delete()
        .eq("user_id", user.id).eq("status", "pending");

      const { data: newAgent, error: insertError } = await adminClient.from("agent_instances").insert({
        user_id: user.id, company_id: emp?.company_id || null, status: "pending",
        activation_code: code, activation_expires_at: expiresAt.toISOString(),
      }).select("id, activation_code").single();
      if (insertError) return json({ error: insertError.message }, 500);
      return json({ success: true, code: newAgent.activation_code, expires_at: expiresAt.toISOString(), agent_id: newAgent.id });
    }

    // POST /auth (legacy)
    if (req.method === "POST" && path === "auth") {
      const { email, password } = await req.json();
      if (!email || !password) return json({ error: "Email e password richiesti" }, 400);
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return json({ error: error.message }, 401);
      const { data: emp } = await adminClient.from("employees").select("company_id").eq("user_id", data.user.id).maybeSingle();
      return json({ success: true, access_token: data.session.access_token, refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at, user_id: data.user.id, company_id: emp?.company_id || null });
    }

    // === PUBLIC AGENT ROUTES (HMAC-verified) ===

    // POST /heartbeat-agent
    if (req.method === "POST" && path === "heartbeat-agent") {
      const bodyStr = await req.text();
      const body = JSON.parse(bodyStr);
      const { agent_id, hostname, os_info, agent_version, discovered_printers } = body;
      
      const agentCheck = await validateAgent(adminClient, agent_id, req, bodyStr);
      if (!agentCheck) return json({ error: "Agent non trovato o firma non valida" }, 403);

      await adminClient.from("agent_instances").update({
        last_heartbeat: new Date().toISOString(), status: "online",
        hostname: hostname || undefined, os_info: os_info || undefined,
        agent_version: agent_version || undefined, discovered_printers: discovered_printers || undefined,
      }).eq("id", agent_id);

      await adminClient.from("agent_heartbeats_history").insert({
        agent_instance_id: agent_id, company_id: agentCheck.company_id,
        hostname, os_info, agent_version, status: 'online',
      });

      return json({ success: true, agent_id });
    }

    // GET /config-agent
    if (req.method === "GET" && path === "config-agent") {
      const agentId = url.searchParams.get("agent_id");
      if (!agentId) return json({ error: "agent_id richiesto" }, 400);
      
      // For GET requests, validate with agent_id as payload
      const agentCheck = await validateAgent(adminClient, agentId, req, agentId);
      if (!agentCheck) return json({ error: "Agent non trovato o firma non valida" }, 403);
      
      const { data: agentData, error } = await adminClient.from("agent_instances")
        .select("scan_interval_minutes, manual_ips, config").eq("id", agentId).maybeSingle();
      if (!agentData) return json({ error: "Agent non trovato" }, 404);
      if (error) return json({ error: error.message }, 500);
      return json({ scan_interval_minutes: agentData.scan_interval_minutes, manual_ips: agentData.manual_ips || [], config: agentData.config || {} });
    }

    // POST /readings-agent
    if (req.method === "POST" && path === "readings-agent") {
      const bodyStr = await req.text();
      const body = JSON.parse(bodyStr);
      const { agent_id, readings: readingsData } = body;
      if (!agent_id || !Array.isArray(readingsData)) return json({ error: "agent_id e readings[] richiesti" }, 400);

      const agentCheck = await validateAgent(adminClient, agent_id, req, bodyStr);
      if (!agentCheck) return json({ error: "Agent non trovato o firma non valida" }, 403);

      const companyId = agentCheck.company_id;
      let upserted = 0;
      let alertsGenerated = 0;
      let ticketsCreated = 0;

      for (const r of readingsData) {
        const deviceId = resolveDeviceId(agent_id, r.serial_number, r.ip_address);
        if (r.serial_number && r.serial_number.length > 2) {
          await cleanupDuplicateDevices(adminClient, companyId, r.serial_number, deviceId);
        }
        const supplyFields = extractSupplyFields(r);

        // ===== SERVER-SIDE OID INTERPRETATION =====
        // If agent sent raw OIDs, interpret them using the OID registry
        // and override agent-parsed values with higher-confidence server interpretations
        const rawOids = r.raw_oids || {};
        const enterpriseExtras: Record<string, any> = {};
        let serverCounterMono = r.counter_mono ?? null;
        let serverCounterColor = r.counter_color ?? null;
        let serverCounterTotal = r.counter_total ?? null;

        if (Object.keys(rawOids).length > 0) {
          const interpreted = await interpretRawOids(adminClient, rawOids, r.brand, r.model);
          
          // Override counters if server interpretation found values
          if (interpreted.counter_mono != null) serverCounterMono = interpreted.counter_mono;
          if (interpreted.counter_color != null) serverCounterColor = interpreted.counter_color;
          if (interpreted.counter_total != null) serverCounterTotal = interpreted.counter_total;
          // Enterprise counters from .27 subtree (WF-C business series) — higher priority
          if (interpreted.counter_mono_enterprise != null) serverCounterMono = interpreted.counter_mono_enterprise;
          if (interpreted.counter_color_enterprise != null) serverCounterColor = interpreted.counter_color_enterprise;
          if (interpreted.counter_total_enterprise != null) serverCounterTotal = interpreted.counter_total_enterprise;

          // If we have total but not mono, and color exists, derive mono
          if (serverCounterTotal != null && serverCounterMono == null && serverCounterColor != null) {
            serverCounterMono = serverCounterTotal - serverCounterColor;
          }

          // Maintenance box percentage from OID registry (Epson WF-C/WF-M/EM-C .27.1.1.16.1.1)
          if (interpreted.maintenance_box_pct != null && supplyFields.waste_toner == null) {
            const pct = Math.max(0, Math.min(100, interpreted.maintenance_box_pct));
            supplyFields.waste_toner = pct;
            console.log(`[OID-Registry] Maintenance box from registry: ${pct}%`);
          }

          // Duplex and scan counters from enterprise subtree .27
          if (interpreted.counter_duplex_enterprise != null) {
            enterpriseExtras.counter_duplex = interpreted.counter_duplex_enterprise;
          }
          if (interpreted.counter_scan_enterprise != null) {
            enterpriseExtras.counter_scan = interpreted.counter_scan_enterprise;
          }

          // === New fields from Epson DC Agent v4.3.0 reverse engineering ===
          
          // Copy/Fax counters (legacy .44 subtree)
          if (interpreted.counter_copy_mono != null) enterpriseExtras.counter_copy_mono = interpreted.counter_copy_mono;
          if (interpreted.counter_copy_color != null) enterpriseExtras.counter_copy_color = interpreted.counter_copy_color;
          if (interpreted.counter_fax != null) enterpriseExtras.counter_fax = interpreted.counter_fax;
          // Legacy scan/duplex (fallback if .27 subtree not available)
          if (interpreted.counter_scan_legacy != null && !enterpriseExtras.counter_scan) {
            enterpriseExtras.counter_scan = interpreted.counter_scan_legacy;
          }
          if (interpreted.counter_duplex_legacy != null && !enterpriseExtras.counter_duplex) {
            enterpriseExtras.counter_duplex = interpreted.counter_duplex_legacy;
          }

          // Cartridge change counts (how many times each slot was replaced)
          const cartridgeChanges: Record<string, number> = {};
          if (interpreted.cartridge_change_slot1 != null) cartridgeChanges.slot1_black = interpreted.cartridge_change_slot1;
          if (interpreted.cartridge_change_slot2 != null) cartridgeChanges.slot2_cyan = interpreted.cartridge_change_slot2;
          if (interpreted.cartridge_change_slot3 != null) cartridgeChanges.slot3_magenta = interpreted.cartridge_change_slot3;
          if (interpreted.cartridge_change_slot4 != null) cartridgeChanges.slot4_yellow = interpreted.cartridge_change_slot4;
          if (Object.keys(cartridgeChanges).length > 0) {
            enterpriseExtras.cartridge_changes = cartridgeChanges;
          }

          // Device status from Epson enterprise OID (hex-encoded)
          if (interpreted.device_status_hex != null) {
            enterpriseExtras.epson_device_status_hex = interpreted.device_status_hex;
          }

          // Epson printer name (enterprise, may differ from RFC sysDescr)
          if (interpreted.epson_printer_name != null) {
            enterpriseExtras.epson_printer_name = interpreted.epson_printer_name;
          }

          console.log(`[OID-Registry] ${r.serial_number || r.ip_address}: raw=${Object.keys(rawOids).length} OIDs, interpreted=${Object.keys(interpreted).length} fields, mono=${serverCounterMono}, color=${serverCounterColor}, total=${serverCounterTotal}`);

          // Save raw readings to agent_raw_readings for analysis
          const batchId = crypto.randomUUID();
          const rawEntries = Object.entries(rawOids).slice(0, 200).map(([oid, value]) => ({
            agent_instance_id: agent_id,
            company_id: companyId,
            serial_number: r.serial_number || null,
            ip_address: r.ip_address || null,
            oid,
            raw_value: String(value).replace(/\\u0000/g, '').replace(/\x00/g, '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''),
            snmp_type: typeof value === 'number' ? 'integer' : 'string',
            reading_batch_id: batchId,
          }));
          if (rawEntries.length > 0) {
            await adminClient.from("agent_raw_readings").insert(rawEntries).then(({ error: rawErr }: any) => {
              if (rawErr) console.error(`[OID-Registry] Raw readings insert error:`, rawErr.message);
            });
          }
        }

        // ===== FALLBACK: backfill counters from cache when current scan returned null =====
        // Epson WF-C devices often report counter_color only via enterprise interpreter on full scans.
        // Partial/quick scans leave it null which breaks history-based exhaustion forecast.
        if (serverCounterMono == null || serverCounterColor == null) {
          const { data: cachedRow } = await adminClient
            .from("mps_device_cache")
            .select("counter_mono, counter_color, extended_telemetry")
            .eq("mps_device_id", deviceId)
            .maybeSingle();
          if (cachedRow) {
            if (serverCounterMono == null && cachedRow.counter_mono != null) {
              serverCounterMono = cachedRow.counter_mono;
            }
            if (serverCounterColor == null && cachedRow.counter_color != null) {
              serverCounterColor = cachedRow.counter_color;
            }
            if (serverCounterColor == null) {
              const ep = (cachedRow.extended_telemetry as any)?.epson_data;
              if (ep?.colorPages > 0) serverCounterColor = ep.colorPages;
              if (serverCounterMono == null && ep?.monoPages > 0) serverCounterMono = ep.monoPages;
            }
          }
        }

        const epsonData = r.epson_data || null;
        const extTelemetry = r.extended_telemetry ? {
          ...r.extended_telemetry, all_supplies: r.all_supplies || [], all_counters: r.all_counters || [],
          counter_total: serverCounterTotal ?? null, epson_data: epsonData,
          raw_oid_count: Object.keys(rawOids).length,
          ...enterpriseExtras,
        } : (r.all_supplies?.length > 0 || r.all_counters?.length > 0 || epsonData || Object.keys(rawOids).length > 0 || Object.keys(enterpriseExtras).length > 0) ? {
          all_supplies: r.all_supplies || [], all_counters: r.all_counters || [],
          counter_total: serverCounterTotal ?? null, epson_data: epsonData,
          raw_oid_count: Object.keys(rawOids).length,
          ...enterpriseExtras,
        } : null;

        // Estimate page/color coverage from delta toner vs delta counters (CN Agent only).
        // Skipped for devices already populated by MPS Monitor (which provides real values).
        const { data: existingCache } = await adminClient
          .from("mps_device_cache")
          .select("page_coverage, color_coverage, coverage_source, data_source")
          .eq("company_id", companyId)
          .eq("mps_device_id", deviceId)
          .maybeSingle();

        const isMpsMonitorDevice = existingCache?.data_source === "mps_monitor" || existingCache?.coverage_source === "mps_monitor";
        let estimatedCoverage = { page_coverage: null as number | null, color_coverage: null as number | null, estimated: false };
        if (!isMpsMonitorDevice) {
          estimatedCoverage = await estimateCoverageFromHistory(
            adminClient, companyId, deviceId,
            serverCounterMono, serverCounterColor,
            r.toner_black ?? null, r.toner_cyan ?? null, r.toner_magenta ?? null, r.toner_yellow ?? null,
            r.brand || null, r.model || null,
          );
        }

        // Bootstrap coverage from MPS Monitor: if this CN-Agent device exists in the MPS Monitor
        // cache (matched by serial_number) and we don't have a coverage value yet, inherit it
        // from there until the agent can compute its own delta-based estimate.
        let bootstrappedFromMps = { page_coverage: null as number | null, color_coverage: null as number | null };
        const needsBootstrap =
          !isMpsMonitorDevice &&
          estimatedCoverage.page_coverage == null &&
          estimatedCoverage.color_coverage == null &&
          existingCache?.page_coverage == null &&
          existingCache?.color_coverage == null &&
          !!r.serial_number;
        if (needsBootstrap) {
          const { data: mpsTwin } = await adminClient
            .from("mps_device_cache")
            .select("page_coverage, color_coverage")
            .eq("company_id", companyId)
            .eq("serial_number", r.serial_number)
            .eq("data_source", "mps_monitor")
            .neq("mps_device_id", deviceId)
            .not("page_coverage", "is", null)
            .order("last_update", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (mpsTwin) {
            bootstrappedFromMps.page_coverage = mpsTwin.page_coverage ?? null;
            bootstrappedFromMps.color_coverage = mpsTwin.color_coverage ?? null;
            console.log(`[coverage-bootstrap] ${deviceId} (${r.serial_number}) inherited coverage from MPS Monitor: page=${mpsTwin.page_coverage}, color=${mpsTwin.color_coverage}`);
          }
        }

        // Preserve previous coverage when current estimation is unreliable (avoid overwriting with null)
        const finalPageCoverage =
          estimatedCoverage.page_coverage ?? existingCache?.page_coverage ?? bootstrappedFromMps.page_coverage ?? null;
        const finalColorCoverage =
          estimatedCoverage.color_coverage ?? existingCache?.color_coverage ?? bootstrappedFromMps.color_coverage ?? null;
        const finalCoverageSource = estimatedCoverage.estimated
          ? "cn_agent_estimated"
          : (existingCache?.coverage_source
             ?? (bootstrappedFromMps.page_coverage != null || bootstrappedFromMps.color_coverage != null
                  ? "mps_monitor_bootstrap"
                  : (finalPageCoverage != null || finalColorCoverage != null ? "cn_agent_estimated" : null)));

        const { error } = await adminClient.from("mps_device_cache").upsert(sanitizeForPg({
          mps_device_id: deviceId, company_id: companyId,
          serial_number: r.serial_number || null, ip_address: r.ip_address || null,
          product_brand: r.brand || null, product_model: r.model || null,
          host_name: r.hostname || null,
          counter_mono: serverCounterMono, counter_color: serverCounterColor,
          toner_black: r.toner_black ?? null, toner_black_2: r.toner_black_2 ?? null,
          toner_cyan: r.toner_cyan ?? null,
          toner_magenta: r.toner_magenta ?? null, toner_yellow: r.toner_yellow ?? null,
          drum_black: r.drum_black ?? null, drum_cyan: r.drum_cyan ?? null,
          drum_magenta: r.drum_magenta ?? null, drum_yellow: r.drum_yellow ?? null,
          waste_toner: supplyFields.waste_toner, fuser_unit: supplyFields.fuser_unit,
          transfer_belt: supplyFields.transfer_belt, transfer_roller: supplyFields.transfer_roller,
          maintenance_kit_level: supplyFields.maintenance_kit_level,
          mac_address: r.mac_address || null, panel_message: r.panel_message || null,
          console_display: r.console_display || null,
          rfc_alerts: r.rfc_alerts || null,
          printer_status: r.printer_status ?? null,
          printer_error_state: r.printer_error_state || null,
          device_status: r.status || "online", is_offline: r.status === "offline",
          last_update: new Date().toISOString(), cached_at: new Date().toISOString(),
          extended_telemetry: extTelemetry,
          data_source: r.data_source || 'cn_agent',
          confidence_score: Object.keys(rawOids).length > 0 ? 90 : (r.confidence_score || 50),
          page_coverage: finalPageCoverage,
          color_coverage: finalColorCoverage,
          coverage_source: finalCoverageSource,
        }), { onConflict: "company_id,mps_device_id" });
        if (error) {
          console.error(`[readings-agent] Upsert error for ${deviceId}:`, error.message, error.details, error.hint);
        } else {
          upserted++;
        }

        const { error: readingError } = await adminClient.from("agent_readings_history").insert(sanitizeForPg({
          company_id: companyId, agent_instance_id: agent_id, mps_device_id: deviceId,
          serial_number: r.serial_number || null, ip_address: r.ip_address || null,
          counter_mono: serverCounterMono, counter_color: serverCounterColor,
          toner_black: r.toner_black ?? null, toner_black_2: r.toner_black_2 ?? null,
          toner_cyan: r.toner_cyan ?? null,
          toner_magenta: r.toner_magenta ?? null, toner_yellow: r.toner_yellow ?? null,
          drum_black: r.drum_black ?? null, drum_cyan: r.drum_cyan ?? null,
          drum_magenta: r.drum_magenta ?? null, drum_yellow: r.drum_yellow ?? null,
          waste_toner: supplyFields.waste_toner ?? null,
          device_status: r.status || "online",
          reading_at: new Date().toISOString(),
        }));
        if (readingError) console.error(`[readings-agent] History insert error for ${deviceId}:`, readingError.message);

        // Detect supply installations BEFORE saving new history (needs previous data)
        await detectSupplyInstallations(adminClient, companyId, deviceId, agent_id, r, enterpriseExtras);

        await saveSupplyHistory(adminClient, companyId, deviceId, agent_id, r);

        const localAlerts = r.local_alerts || [];
        if (localAlerts.length > 0) {
          const created = await processAlerts(adminClient, companyId, agent_id, deviceId, r, localAlerts);
          alertsGenerated += localAlerts.length;
          ticketsCreated += created.length;
        }

        const cleanSerial = r.serial_number ? r.serial_number.trim() : null;
        if (cleanSerial) {
          const { data: machine } = await adminClient.from("machines")
            .select("id, mps_device_id").ilike("serial_number", cleanSerial)
            .eq("company_id", companyId).maybeSingle();
          if (machine && !machine.mps_device_id) {
            await adminClient.from("machines").update({ mps_device_id: deviceId, mps_last_sync: new Date().toISOString() }).eq("id", machine.id);
          }
          if (machine) {
            await adminClient.from("mps_device_cache").update({ machine_id: machine.id })
              .eq("mps_device_id", deviceId).eq("company_id", companyId).is("machine_id", null);
            // Mirror reading into meter_readings (same logic as MPS Monitor sync)
            await syncMeterReadingFromAgent(adminClient, machine.id, deviceId, serverCounterMono, serverCounterColor);
          }
        }
      }

      // Extract known IPs from readings and update agent_instances
      const knownIpsFromReadings = [...new Set(readingsData.map((r: any) => r.ip_address).filter(Boolean))];
      const updatePayload: any = { last_heartbeat: new Date().toISOString(), status: "online" };
      if (knownIpsFromReadings.length > 0) {
        // Merge with existing known_ips
        const { data: currentAgent } = await adminClient.from("agent_instances").select("known_ips").eq("id", agent_id).maybeSingle();
        const existingIps = (currentAgent?.known_ips as string[]) || [];
        updatePayload.known_ips = [...new Set([...existingIps, ...knownIpsFromReadings])];
        updatePayload.discovered_printers = readingsData.map((r: any) => ({
          ip: r.ip_address, serial: r.serial_number, brand: r.brand, model: r.model,
        })).filter((p: any) => p.ip);
      }
      await adminClient.from("agent_instances").update(updatePayload).eq("id", agent_id);
      return json({ success: true, upserted, total: readingsData.length, alerts_generated: alertsGenerated, tickets_created: ticketsCreated });
    }

    // GET /proxy-requests
    if (req.method === "GET" && path === "proxy-requests") {
      const agentId = url.searchParams.get("agent_id");
      if (!agentId) return json({ error: "agent_id richiesto" }, 400);

      const agentCheck = await validateAgent(adminClient, agentId, req, agentId);
      if (!agentCheck) return json({ error: "Agent non trovato o firma non valida" }, 403);

      await adminClient.from("agent_proxy_requests").update({ status: "expired", error_message: "TTL exceeded" })
        .eq("agent_instance_id", agentId).eq("status", "pending")
        .lt("created_at", new Date(Date.now() - 300000).toISOString());

      const { data, error } = await adminClient.from("agent_proxy_requests")
        .select("id, target_ip, target_path, created_at, requested_by")
        .eq("agent_instance_id", agentId).eq("status", "pending")
        .order("created_at", { ascending: true }).limit(5);
      if (error) return json({ error: error.message }, 500);
      const issuedAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      return json({
        requests: (data || []).map((request) => ({
          ...request,
          created_at: issuedAt,
        })),
      });
    }

    // POST /proxy-response
    if (req.method === "POST" && path === "proxy-response") {
      const bodyStr = await req.text();
      const body = JSON.parse(bodyStr);
      const { request_id, response_html, error: proxyError } = body;
      if (!request_id) return json({ error: "request_id richiesto" }, 400);

      // Look up agent from proxy request to verify HMAC
      const { data: proxyReqData } = await adminClient.from("agent_proxy_requests")
        .select("agent_instance_id").eq("id", request_id).maybeSingle();
      if (proxyReqData) {
        const agentCheck = await validateAgent(adminClient, proxyReqData.agent_instance_id, req, bodyStr);
        if (!agentCheck) return json({ error: "Firma non valida" }, 403);
      }

      let html = response_html || "";
      if (html.length > 512000) html = html.substring(0, 512000) + "\n<!-- TRUNCATED -->";

      const update: any = { updated_at: new Date().toISOString(), completed_at: new Date().toISOString() };
      if (proxyError) { update.status = "error"; update.error_message = proxyError; }
      else { update.status = "completed"; update.response_html = html; }

      await adminClient.from("agent_proxy_requests").update(update).eq("id", request_id);

      const { data: proxyReq } = await adminClient.from("agent_proxy_requests")
        .select("agent_instance_id, company_id, target_ip, target_path, requested_by, created_at")
        .eq("id", request_id).maybeSingle();

      if (proxyReq) {
        const durationMs = proxyReq.created_at ? Date.now() - new Date(proxyReq.created_at).getTime() : null;
        await adminClient.from("agent_proxy_audit_log").insert({
          company_id: proxyReq.company_id, agent_instance_id: proxyReq.agent_instance_id,
          proxy_request_id: request_id, requested_by: proxyReq.requested_by,
          target_ip: proxyReq.target_ip, target_path: proxyReq.target_path,
          response_size_bytes: html.length, duration_ms: durationMs,
          status: proxyError ? 'error' : 'completed',
        });
      }

      return json({ success: true });
    }

    // POST /scan-session
    if (req.method === "POST" && path === "scan-session") {
      const bodyStr = await req.text();
      const body = JSON.parse(bodyStr);
      const { agent_id, ...sessionData } = body;
      
      const agentCheck = await validateAgent(adminClient, agent_id, req, bodyStr);
      if (!agentCheck) return json({ error: "Agent non trovato o firma non valida" }, 403);
      
      await adminClient.from("agent_scan_sessions").insert({
        agent_instance_id: agent_id, company_id: agentCheck.company_id,
        scan_mode: sessionData.scan_mode || 'full', started_at: sessionData.started_at,
        ended_at: sessionData.ended_at, subnets_scanned: sessionData.subnets_scanned || [],
        ips_attempted: sessionData.ips_attempted || 0, ips_responded: sessionData.ips_responded || 0,
        printers_found: sessionData.printers_found || 0, snmp_timeouts: sessionData.snmp_timeouts || 0,
        http_errors: sessionData.http_errors || 0, duration_ms: sessionData.duration_ms,
        status: sessionData.status || 'completed', error_message: sessionData.error_message,
        config_version: sessionData.config_version,
      });
      return json({ success: true });
    }

    // POST /update-agent-meta
    if (req.method === "POST" && path === "update-agent-meta") {
      const bodyStr = await req.text();
      const body = JSON.parse(bodyStr);
      const { agent_id, known_ips, scan_mode, last_full_scan_at } = body;
      
      const agentCheck = await validateAgent(adminClient, agent_id, req, bodyStr);
      if (!agentCheck) return json({ error: "Agent non trovato o firma non valida" }, 403);
      
      const updateData: any = {};
      if (known_ips) updateData.known_ips = known_ips;
      if (scan_mode) updateData.scan_mode = scan_mode;
      if (last_full_scan_at) updateData.last_full_scan_at = last_full_scan_at;
      await adminClient.from("agent_instances").update(updateData).eq("id", agent_id);
      return json({ success: true });
    }

    // POST /resolve-alert
    if (req.method === "POST" && path === "resolve-alert") {
      const { alert_id } = await req.json();
      if (!alert_id) return json({ error: "alert_id richiesto" }, 400);
      await adminClient.from("agent_alerts").update({ resolved_at: new Date().toISOString() }).eq("id", alert_id);
      return json({ success: true });
    }

    // POST /acknowledge-alert
    if (req.method === "POST" && path === "acknowledge-alert") {
      const { alert_id, agent_id } = await req.json();
      if (!alert_id) return json({ error: "alert_id richiesto" }, 400);
      await adminClient.from("agent_alerts").update({ acknowledged_at: new Date().toISOString(), acknowledged_by: agent_id || null }).eq("id", alert_id);
      return json({ success: true });
    }

    // POST /mute-alert
    if (req.method === "POST" && path === "mute-alert") {
      const { alert_id, mute_hours, muted_until, below_percent, reason } = await req.json();
      if (!alert_id) return json({ error: "alert_id richiesto" }, 400);

      // Calcolo muted_until: priorità a muted_until esplicito, poi mute_hours, default 24h se nessun parametro
      let muteUntilIso: string | null = null;
      if (muted_until !== undefined) {
        muteUntilIso = muted_until; // può essere null per non-time-based
      } else if (mute_hours !== undefined) {
        muteUntilIso = mute_hours
          ? new Date(Date.now() + mute_hours * 60 * 60 * 1000).toISOString()
          : null;
      } else if (below_percent === undefined) {
        // backward compat: nessun parametro → 24h
        muteUntilIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      }

      const updatePayload: any = { muted_until: muteUntilIso };
      if (below_percent !== undefined) updatePayload.mute_below_percent = below_percent;
      if (reason !== undefined) updatePayload.mute_reason = reason;

      await adminClient.from("agent_alerts").update(updatePayload).eq("id", alert_id);
      return json({ success: true });
    }

    // === AUTHENTICATED ROUTES (JWT required) ===
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const supabase = createClient(supabaseUrl, supabaseAnonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return json({ error: "Token non valido" }, 401);

    // POST /heartbeat (authenticated)
    if (req.method === "POST" && path === "heartbeat") {
      const body = await req.json();
      const { agent_id, hostname, os_info, agent_version, discovered_printers } = body;
      if (agent_id) {
        await adminClient.from("agent_instances").update({
          last_heartbeat: new Date().toISOString(), status: "online",
          hostname: hostname || undefined, os_info: os_info || undefined,
          agent_version: agent_version || undefined, discovered_printers: discovered_printers || undefined,
        }).eq("id", agent_id);
        return json({ success: true, agent_id });
      } else {
        const { data: emp } = await adminClient.from("employees").select("company_id").eq("user_id", user.id).maybeSingle();
        const { data: newAgent, error } = await adminClient.from("agent_instances").insert({
          user_id: user.id, company_id: emp?.company_id || null, hostname, os_info, agent_version,
          status: "online", last_heartbeat: new Date().toISOString(), discovered_printers: discovered_printers || [],
        }).select("id").single();
        if (error) return json({ error: error.message }, 500);
        return json({ success: true, agent_id: newAgent.id });
      }
    }

    // POST /readings (authenticated)
    if (req.method === "POST" && path === "readings") {
      const { agent_id, readings } = await req.json();
      if (!agent_id || !Array.isArray(readings)) return json({ error: "agent_id e readings[] richiesti" }, 400);
      const { data: agent } = await adminClient.from("agent_instances").select("company_id").eq("id", agent_id).single();
      const companyId = agent?.company_id;
      let upserted = 0;

      for (const r of readings) {
        const deviceId = resolveDeviceId(agent_id, r.serial_number, r.ip_address);
        if (r.serial_number && r.serial_number.length > 2) await cleanupDuplicateDevices(adminClient, companyId, r.serial_number, deviceId);
        const supplyFields = extractSupplyFields(r);
        const epsonData = r.epson_data || null;
        const extTelemetry = r.extended_telemetry ? {
          ...r.extended_telemetry, all_supplies: r.all_supplies || [], all_counters: r.all_counters || [],
          counter_total: r.counter_total ?? null, epson_data: epsonData,
        } : (r.all_supplies?.length > 0 || r.all_counters?.length > 0 || epsonData) ? {
          all_supplies: r.all_supplies || [], all_counters: r.all_counters || [],
          counter_total: r.counter_total ?? null, epson_data: epsonData,
        } : null;

        // Estimate coverage from delta toner/pages (legacy path)
        const { data: existingCacheLegacy } = await adminClient
          .from("mps_device_cache")
          .select("page_coverage, color_coverage, coverage_source, data_source")
          .eq("company_id", companyId)
          .eq("mps_device_id", deviceId)
          .maybeSingle();
        const isMpsLegacy = existingCacheLegacy?.data_source === "mps_monitor" || existingCacheLegacy?.coverage_source === "mps_monitor";
        let estCovLegacy = { page_coverage: null as number | null, color_coverage: null as number | null, estimated: false };
        if (!isMpsLegacy) {
          estCovLegacy = await estimateCoverageFromHistory(
            adminClient, companyId, deviceId,
            r.counter_mono ?? null, r.counter_color ?? null,
            r.toner_black ?? null, r.toner_cyan ?? null, r.toner_magenta ?? null, r.toner_yellow ?? null,
            r.brand || null, r.model || null,
          );
        }
        // Bootstrap coverage from MPS Monitor twin (legacy path)
        let bootCovLegacy = { page_coverage: null as number | null, color_coverage: null as number | null };
        const needsBootLegacy =
          !isMpsLegacy &&
          estCovLegacy.page_coverage == null &&
          estCovLegacy.color_coverage == null &&
          existingCacheLegacy?.page_coverage == null &&
          existingCacheLegacy?.color_coverage == null &&
          !!r.serial_number;
        if (needsBootLegacy) {
          const { data: mpsTwin } = await adminClient
            .from("mps_device_cache")
            .select("page_coverage, color_coverage")
            .eq("company_id", companyId)
            .eq("serial_number", r.serial_number)
            .eq("data_source", "mps_monitor")
            .neq("mps_device_id", deviceId)
            .not("page_coverage", "is", null)
            .order("last_update", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (mpsTwin) {
            bootCovLegacy.page_coverage = mpsTwin.page_coverage ?? null;
            bootCovLegacy.color_coverage = mpsTwin.color_coverage ?? null;
            console.log(`[coverage-bootstrap-legacy] ${deviceId} (${r.serial_number}) inherited from MPS Monitor`);
          }
        }
        const finalPageCovL = estCovLegacy.page_coverage ?? existingCacheLegacy?.page_coverage ?? bootCovLegacy.page_coverage ?? null;
        const finalColorCovL = estCovLegacy.color_coverage ?? existingCacheLegacy?.color_coverage ?? bootCovLegacy.color_coverage ?? null;
        const finalCovSrcL = estCovLegacy.estimated
          ? "cn_agent_estimated"
          : (existingCacheLegacy?.coverage_source
             ?? (bootCovLegacy.page_coverage != null || bootCovLegacy.color_coverage != null
                  ? "mps_monitor_bootstrap"
                  : (finalPageCovL != null || finalColorCovL != null ? "cn_agent_estimated" : null)));

        const { error } = await adminClient.from("mps_device_cache").upsert({
          mps_device_id: deviceId, company_id: companyId,
          serial_number: r.serial_number || null, ip_address: r.ip_address || null,
          product_brand: r.brand || null, product_model: r.model || null, host_name: r.hostname || null,
          counter_mono: r.counter_mono ?? null, counter_color: r.counter_color ?? null,
          toner_black: r.toner_black ?? null, toner_black_2: r.toner_black_2 ?? null,
          toner_cyan: r.toner_cyan ?? null,
          toner_magenta: r.toner_magenta ?? null, toner_yellow: r.toner_yellow ?? null,
          drum_black: r.drum_black ?? null, drum_cyan: r.drum_cyan ?? null,
          drum_magenta: r.drum_magenta ?? null, drum_yellow: r.drum_yellow ?? null,
          waste_toner: supplyFields.waste_toner, fuser_unit: supplyFields.fuser_unit,
          transfer_belt: supplyFields.transfer_belt, transfer_roller: supplyFields.transfer_roller,
          maintenance_kit_level: supplyFields.maintenance_kit_level,
          device_status: r.status || "online", is_offline: r.status === "offline",
          last_update: new Date().toISOString(), cached_at: new Date().toISOString(),
          extended_telemetry: extTelemetry,
          data_source: r.data_source || 'cn_agent', confidence_score: r.confidence_score || 50,
          page_coverage: finalPageCovL,
          color_coverage: finalColorCovL,
          coverage_source: finalCovSrcL,
        }, { onConflict: "company_id,mps_device_id" });
        if (!error) upserted++;

        await adminClient.from("agent_readings_history").insert({
          company_id: companyId, agent_instance_id: agent_id, mps_device_id: deviceId,
          serial_number: r.serial_number || null, ip_address: r.ip_address || null,
          counter_mono: r.counter_mono ?? null, counter_color: r.counter_color ?? null,
          toner_black: r.toner_black ?? null, toner_black_2: r.toner_black_2 ?? null,
          toner_cyan: r.toner_cyan ?? null,
          toner_magenta: r.toner_magenta ?? null, toner_yellow: r.toner_yellow ?? null,
          drum_black: r.drum_black ?? null, drum_cyan: r.drum_cyan ?? null,
          drum_magenta: r.drum_magenta ?? null, drum_yellow: r.drum_yellow ?? null,
          waste_toner: r.waste_toner ?? null,
          device_status: r.status || "online",
          reading_at: new Date().toISOString(),
        });

        // Mirror reading into meter_readings (legacy path)
        const cleanSerialL = r.serial_number ? r.serial_number.trim() : null;
        if (cleanSerialL) {
          const { data: machineL } = await adminClient.from("machines")
            .select("id").ilike("serial_number", cleanSerialL)
            .eq("company_id", companyId).maybeSingle();
          if (machineL) {
            await syncMeterReadingFromAgent(adminClient, machineL.id, deviceId, r.counter_mono, r.counter_color);
          }
        }
      }

      await adminClient.from("agent_instances").update({ last_heartbeat: new Date().toISOString(), status: "online" }).eq("id", agent_id);
      return json({ success: true, upserted, total: readings.length });
    }

    // POST /refresh
    if (req.method === "POST" && path === "refresh") {
      const { refresh_token } = await req.json();
      if (!refresh_token) return json({ error: "refresh_token richiesto" }, 400);
      const supabaseRefresh = createClient(supabaseUrl, supabaseAnonKey);
      const { data, error } = await supabaseRefresh.auth.refreshSession({ refresh_token });
      if (error) return json({ error: error.message }, 401);
      return json({ success: true, access_token: data.session!.access_token, refresh_token: data.session!.refresh_token, expires_at: data.session!.expires_at });
    }

    return json({ error: "Endpoint non trovato" }, 404);
  } catch (err) {
    console.error("agent-data-ingest error:", err);
    return json({ error: "Errore interno del server" }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
