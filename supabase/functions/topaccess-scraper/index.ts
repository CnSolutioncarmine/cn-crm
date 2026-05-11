/**
 * topaccess-scraper — Scraping pagina di status web delle stampanti
 *
 * Estrae i campi della tabella "Informazioni sul dispositivo"
 * (Stato, Messaggio, Avvisi, Firmware, Location, Contact, ecc.) e
 * aggiorna mps_device_cache con:
 *   - panel_message            (testo a video)
 *   - last_error_message       (avvisi/allerte attive)
 *   - device_status_description
 *   - firmware_version         (versione firmware)
 *   - device_info_extended     (location/contact/asset/install_date/...)
 *
 * v2: Multi-brand. Per ogni dispositivo prova endpoint specifici per
 * brand (Toshiba TopAccess, Epson WebConfig, HP EWS, Kyocera Command
 * Center, Brother Web Based Mgmt, Ricoh Web Image Monitor, Canon
 * Remote UI) tramite il sistema agent_proxy_requests già esistente.
 *
 * Modalità:
 *  - POST {serial_number}              → scrape singolo device
 *  - POST {batch:true}                 → scrape tutti i device online
 *                                        (chiamato dal cron schedulato)
 *  - POST {agent_instance_id, ip_address}      → scrape ad-hoc
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const POLL_INTERVAL_MS = 1000;
const MAX_WAIT_MS = 30000;
const PROXY_TTL_MS = 60_000;

interface ScrapeTarget {
  serial_number?: string | null;
  ip_address: string;
  agent_instance_id: string;
  company_id: string | null;
  mps_device_id?: string | null;
  brand?: string | null;
  model?: string | null;
}

interface TopAccessParsed {
  status_label: string | null;
  panel_message: string | null;
  alerts_text: string | null;
  has_alert_indicator: boolean;
  device_name: string | null;
  serial_number: string | null;
  toner_levels: Record<string, number>;
  raw_table: Record<string, string>;
  firmware_version?: string | null;
  device_info_extended?: Record<string, string> | null;
  source_path?: string | null;
  source_brand?: string | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  try {
    const body = await req.json().catch(() => ({}));
    const isBatch = body?.batch === true;

    let targets: ScrapeTarget[] = [];

    if (isBatch) {
      // Cron: prendi i device online, con IP e agent associato (via company)
      const { data: cacheRows, error } = await supabase
        .from("mps_device_cache")
        .select(
          "serial_number, ip_address, company_id, mps_device_id, is_offline, last_update, product_brand, product_model",
        )
        .not("ip_address", "is", null)
        .neq("ip_address", "")
        .eq("is_offline", false)
        .gte(
          "last_update",
          new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        );
      if (error) throw error;

      // Per ogni device, trova un agent online della stessa company
      const targetList: ScrapeTarget[] = [];
      const seenAgents = new Map<string, string>(); // company_id -> agent_id
      for (const row of cacheRows ?? []) {
        if (!row.company_id || !row.ip_address) continue;
        let agentId = seenAgents.get(row.company_id);
        if (!agentId) {
          const { data: agents } = await supabase
            .from("agent_instances")
            .select("id")
            .eq("company_id", row.company_id)
            .eq("status", "online")
            .gte(
              "last_heartbeat",
              new Date(Date.now() - 10 * 60 * 1000).toISOString(),
            )
            .limit(1);
          if (!agents || agents.length === 0) continue;
          agentId = agents[0].id;
          seenAgents.set(row.company_id, agentId);
        }
        targetList.push({
          serial_number: row.serial_number,
          ip_address: row.ip_address,
          agent_instance_id: agentId,
          company_id: row.company_id,
          mps_device_id: row.mps_device_id,
          brand: (row as any).product_brand ?? null,
          model: (row as any).product_model ?? null,
        });
      }
      targets = targetList;
    } else if (body?.serial_number) {
      const { data: row, error } = await supabase
        .from("mps_device_cache")
        .select("serial_number, ip_address, company_id, mps_device_id, product_brand, product_model")
        .eq("serial_number", body.serial_number)
        .maybeSingle();
      if (error) throw error;
      if (!row || !row.ip_address || !row.company_id) {
        return json({ error: "Device not found or missing IP/company" }, 404);
      }
      const { data: agents } = await supabase
        .from("agent_instances")
        .select("id")
        .eq("company_id", row.company_id)
        .eq("status", "online")
        .order("last_heartbeat", { ascending: false })
        .limit(1);
      if (!agents || agents.length === 0) {
        return json({ error: "No online agent for this company" }, 503);
      }
      targets = [{
        serial_number: row.serial_number,
        ip_address: row.ip_address,
        agent_instance_id: agents[0].id,
        company_id: row.company_id,
        mps_device_id: row.mps_device_id,
        brand: (row as any).product_brand ?? null,
        model: (row as any).product_model ?? null,
      }];
    } else if (body?.agent_instance_id && body?.ip_address) {
      const { data: agent } = await supabase
        .from("agent_instances")
        .select("id, company_id")
        .eq("id", body.agent_instance_id)
        .single();
      if (!agent) return json({ error: "Agent not found" }, 404);
      targets = [{
        ip_address: body.ip_address,
        agent_instance_id: agent.id,
        company_id: agent.company_id,
        serial_number: body.serial_number ?? null,
        brand: body.brand ?? null,
        model: body.model ?? null,
      }];
    } else {
      return json(
        {
          error:
            "Provide one of: {batch:true} | {serial_number} | {agent_instance_id, ip_address}",
        },
        400,
      );
    }

    if (targets.length === 0) {
      return json({ ok: true, scanned: 0, results: [], note: "no targets" });
    }

    const results: Array<Record<string, unknown>> = [];
    for (const t of targets) {
      try {
        const parsed = await scrapeOne(supabase, t);
        results.push({
          serial_number: t.serial_number,
          ip: t.ip_address,
          ok: true,
          status_label: parsed?.status_label ?? null,
          panel_message: parsed?.panel_message ?? null,
          alerts_text: parsed?.alerts_text ?? null,
          firmware_version: parsed?.firmware_version ?? null,
          source_path: parsed?.source_path ?? null,
          source_brand: parsed?.source_brand ?? null,
        });
      } catch (e) {
        results.push({
          serial_number: t.serial_number,
          ip: t.ip_address,
          ok: false,
          error: (e as Error).message,
        });
      }
    }

    return json({ ok: true, scanned: results.length, results });
  } catch (e) {
    console.error("[topaccess-scraper]", e);
    return json({ ok: false, error: (e as Error).message }, 500);
  }
});

async function scrapeOne(
  supabase: ReturnType<typeof createClient>,
  target: ScrapeTarget,
): Promise<TopAccessParsed | null> {
  // Costruisce la lista dei path da probare in base al brand del device.
  const paths = buildPathsForBrand(target.brand);

  let bestParsed: TopAccessParsed | null = null;
  let bestScore = 0;

  for (const p of paths) {
    let html: string | null = null;
    try {
      html = await fetchViaAgentProxy(supabase, target, p.path);
    } catch (_) {
      continue; // prova il prossimo path
    }
    if (!html || html.length < 80) continue;

    const parsed = parseTopAccessHtml(html);
    parsed.source_path = p.path;
    parsed.source_brand = p.brand;

    // Score parsed: privilegia pagine che contengono almeno panel/firmware/alerts.
    const score =
      (parsed.panel_message ? 2 : 0) +
      (parsed.status_label ? 1 : 0) +
      (parsed.alerts_text ? 2 : 0) +
      (parsed.firmware_version ? 2 : 0) +
      (parsed.device_info_extended ? 1 : 0) +
      Object.keys(parsed.raw_table).length * 0.05;

    if (score > bestScore) {
      bestParsed = parsed;
      bestScore = score;
      // Se abbiamo già panel + firmware + alerts, basta.
      if (parsed.panel_message && parsed.firmware_version) break;
    }
  }

  if (!bestParsed) {
    throw new Error("no path returned usable HTML");
  }

  // Update cache
  if (target.serial_number || target.mps_device_id) {
    const update: Record<string, unknown> = {
      panel_message: bestParsed.panel_message,
      last_error_message: bestParsed.alerts_text,
      device_status_description: bestParsed.status_label,
      firmware_version: bestParsed.firmware_version ?? null,
      device_info_extended: bestParsed.device_info_extended ?? null,
      updated_at: new Date().toISOString(),
    };
    const filter = target.mps_device_id
      ? { col: "mps_device_id", val: target.mps_device_id }
      : { col: "serial_number", val: target.serial_number! };
    await supabase
      .from("mps_device_cache")
      .update(update)
      .eq(filter.col, filter.val);
  }

  return bestParsed;
}

/**
 * Path da tentare per estrarre status/firmware/avvisi a seconda del brand.
 * Ordinati per probabilità di successo (specifici prima, generici dopo).
 */
function buildPathsForBrand(
  brand: string | null | undefined,
): Array<{ brand: string; path: string }> {
  const b = (brand || "").toLowerCase();
  const generic: Array<{ brand: string; path: string }> = [
    { brand: "generic", path: "/" },
    { brand: "generic", path: "/status.html" },
    { brand: "generic", path: "/index.html" },
  ];

  if (b.includes("toshiba") || b.includes("e-studio")) {
    return [
      { brand: "toshiba", path: "/?MAIN=TOPACCESS" },
      { brand: "toshiba", path: "/TopAccess/Device/DeviceInformation/DeviceInformation.htm" },
      { brand: "toshiba", path: "/TopAccess/Device/DeviceStatus/DeviceStatus.htm" },
      ...generic,
    ];
  }
  if (b.includes("epson")) {
    return [
      { brand: "epson", path: "/PRESENTATION/HTML/TOP/INDEX.HTML" },
      { brand: "epson", path: "/PRESENTATION/HTML/TOP/PRTINFO/COUNTER/" },
      { brand: "epson", path: "/PRESENTATION/HTML/TOP/PRTINFO/SUPPLY/" },
      { brand: "epson", path: "/cgi-bin/home" },
      ...generic,
    ];
  }
  if (b.includes("hp") || b.includes("hewlett")) {
    return [
      { brand: "hp", path: "/hp/device/InformationAboutPrinter/Index" },
      { brand: "hp", path: "/hp/device/DeviceStatus/Index" },
      { brand: "hp", path: "/DevMgmt/ProductConfigDyn.xml" },
      { brand: "hp", path: "/DevMgmt/ProductStatusDyn.xml" },
      ...generic,
    ];
  }
  if (b.includes("kyocera")) {
    return [
      { brand: "kyocera", path: "/startwlm/start_wlm.htm" },
      { brand: "kyocera", path: "/startwlm/Status.htm" },
      ...generic,
    ];
  }
  if (b.includes("ricoh") || b.includes("lanier") || b.includes("savin")) {
    return [
      { brand: "ricoh", path: "/web/guest/en/websys/webArch/topPage.cgi" },
      { brand: "ricoh", path: "/web/entry/en/websys/webArch/topPage.cgi" },
      ...generic,
    ];
  }
  if (b.includes("brother")) {
    return [
      { brand: "brother", path: "/general/status.html" },
      { brand: "brother", path: "/general/information.html?kind=item" },
      ...generic,
    ];
  }
  if (b.includes("canon")) {
    return [
      { brand: "canon", path: "/portal_top.html" },
      { brand: "canon", path: "/rps/dev_status.html" },
      ...generic,
    ];
  }
  if (b.includes("konica") || b.includes("minolta") || b.includes("develop")) {
    return [
      { brand: "konica", path: "/wcd/system_device.xml" },
      { brand: "konica", path: "/wcd/system.html" },
      ...generic,
    ];
  }
  if (b.includes("xerox")) {
    return [
      { brand: "xerox", path: "/properties/general.dhtml" },
      { brand: "xerox", path: "/home/index.dhtml" },
      ...generic,
    ];
  }
  if (b.includes("lexmark")) {
    return [
      { brand: "lexmark", path: "/cgi-bin/dynamic/printer/PrinterStatus.html" },
      { brand: "lexmark", path: "/cgi-bin/dynamic/topbar.html" },
      ...generic,
    ];
  }
  return generic;
}

/**
 * Esegue una richiesta HTTP via agent_proxy_requests (l'agent locale fa il
 * GET dentro la rete privata e salva la risposta) e restituisce l'HTML.
 */
async function fetchViaAgentProxy(
  supabase: ReturnType<typeof createClient>,
  target: ScrapeTarget,
  path: string,
): Promise<string | null> {
  const expiresAt = new Date(Date.now() + PROXY_TTL_MS).toISOString();
  const { data: req, error: reqErr } = await supabase
    .from("agent_proxy_requests")
    .insert({
      agent_instance_id: target.agent_instance_id,
      company_id: target.company_id,
      target_ip: target.ip_address,
      target_path: path,
      status: "pending",
      expires_at: expiresAt,
      whitelisted: true,
      max_response_size: 1_048_576,
    })
    .select("id")
    .single();
  if (reqErr || !req) {
    throw new Error(`enqueue failed: ${reqErr?.message ?? "no row"}`);
  }

  const start = Date.now();
  while (Date.now() - start < MAX_WAIT_MS) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const { data: row } = await supabase
      .from("agent_proxy_requests")
      .select("status, response_html, error_message")
      .eq("id", req.id)
      .maybeSingle();
    if (!row) continue;
    if (row.status === "completed") return row.response_html ?? "";
    if (row.status === "error" || row.status === "expired") return null;
  }
  return null;
}

/**
 * Parser HTML TopAccess (Toshiba e-STUDIO).
 * Estrae le righe della tabella "Informazioni sul dispositivo" e i livelli toner.
 */
export function parseTopAccessHtml(html: string): TopAccessParsed {
  const result: TopAccessParsed = {
    status_label: null,
    panel_message: null,
    alerts_text: null,
    has_alert_indicator: false,
    device_name: null,
    serial_number: null,
    toner_levels: {},
    raw_table: {},
  };

  // Normalizza whitespace
  const cleanHtml = html.replace(/\s+/g, " ");

  // Estrae coppie key/value dalle righe <tr><td>label</td><td>value</td></tr>
  const rowRegex = /<tr[^>]*>\s*<td[^>]*>([^<]+?)<\/td>\s*<td[^>]*>(.*?)<\/td>\s*<\/tr>/gi;
  let m: RegExpExecArray | null;
  while ((m = rowRegex.exec(cleanHtml)) !== null) {
    const key = stripTags(m[1]).trim();
    const valueHtml = m[2];
    const value = stripTags(valueHtml).trim();
    if (key) result.raw_table[key.toLowerCase()] = value;
  }

  // Mappa label IT/EN comuni
  const t = result.raw_table;
  result.status_label =
    t["stato"] ?? t["status"] ?? t["device status"] ?? t["printer status"] ?? null;
  result.panel_message =
    (t["messaggio"] ?? t["message"] ?? t["display message"] ??
      t["panel message"] ?? t["lcd"] ?? "") || null;
  result.device_name =
    t["nome"] ?? t["name"] ?? t["device name"] ?? t["host name"] ?? null;
  result.serial_number =
    t["numero di serie"] ?? t["serial number"] ?? t["serial"] ?? null;

  // Firmware: prova varie label note ai diversi brand
  const fwCandidate =
    t["firmware"] ?? t["firmware version"] ?? t["versione firmware"] ??
    t["system firmware"] ?? t["main firmware"] ?? t["controller firmware"] ??
    t["rom version"] ?? t["versione rom"] ?? t["fw version"] ?? null;
  if (fwCandidate) {
    result.firmware_version = fwCandidate;
  } else {
    // Fallback regex sull'HTML grezzo per stampanti che non usano la tabella standard.
    const fwRegex =
      /(?:firmware|fw\s*version|rom\s*version|system\s*firmware)[^<\n]{0,40}?[:\s]+([A-Za-z0-9][A-Za-z0-9._\-]{1,30})/i;
    const fm = fwRegex.exec(html);
    if (fm) result.firmware_version = fm[1];
  }

  // Info estese device: location, contact, asset, install date, IP, MAC, ecc.
  const infoKeysMap: Record<string, string[]> = {
    location: ["location", "posizione", "ubicazione"],
    contact: ["contact", "contatto", "responsabile"],
    asset_number: ["asset number", "asset", "numero asset", "numero inventario"],
    install_date: ["install date", "data installazione", "installation date"],
    ip_address: ["ip address", "indirizzo ip", "ipv4 address"],
    mac_address: ["mac address", "indirizzo mac", "ethernet address"],
    model: ["model", "modello", "model name"],
    department: ["department", "reparto", "ufficio"],
    admin_email: ["admin email", "email amministratore", "administrator email"],
    total_pages: ["total pages", "pagine totali", "total impressions"],
  };
  const info: Record<string, string> = {};
  for (const [outKey, candidates] of Object.entries(infoKeysMap)) {
    for (const c of candidates) {
      const v = t[c];
      if (v && v.length > 0 && v.length < 200) {
        info[outKey] = v;
        break;
      }
    }
  }
  if (Object.keys(info).length > 0) {
    result.device_info_extended = info;
  }

  // Avvisi: cerca la riga "Avvisi" / "Alerts". Se contiene un bullet (•) o
  // testo non-vuoto diverso da "Nessuno"/"None", marca come alert attivo.
  const avvisiRaw = t["avvisi"] ?? t["alerts"] ?? "";
  if (avvisiRaw) {
    const stripped = avvisiRaw.replace(/[•·\s\u00a0]+/g, "").trim();
    if (stripped && !/^(nessuno|none|-)$/i.test(stripped)) {
      result.has_alert_indicator = true;
      result.alerts_text = avvisiRaw;
    } else if (avvisiRaw.includes("•") || avvisiRaw.includes("·")) {
      // Pallino senza testo descrittivo
      result.has_alert_indicator = true;
      result.alerts_text = "Avviso attivo sul dispositivo";
    }
  }

  // Toner levels (es. "Giallo(Y)" "91%")
  const tonerRegex = /(Giallo|Magenta|Ciano|Nero|Yellow|Magenta|Cyan|Black)\s*\([YMCK]\)[^%]*?(\d{1,3})\s*%/gi;
  let tm: RegExpExecArray | null;
  while ((tm = tonerRegex.exec(html)) !== null) {
    const colorMap: Record<string, string> = {
      giallo: "yellow",
      yellow: "yellow",
      magenta: "magenta",
      ciano: "cyan",
      cyan: "cyan",
      nero: "black",
      black: "black",
    };
    const k = colorMap[tm[1].toLowerCase()];
    if (k) result.toner_levels[k] = parseInt(tm[2], 10);
  }

  return result;
}

function stripTags(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ");
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}