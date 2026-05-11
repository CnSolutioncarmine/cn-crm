const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM = `Sei un esperto OCR per moduli "Verbale di Installazione" CN Solution (handwriting in italiano su modulo prestampato blu).

OBIETTIVO: estrarre DUE liste separate dalle scansioni allegate.

LISTA 1 - "POSTAZIONI / PC COLLEGATI" (di solito pag.1):
  Per ogni riga: pc_name, pc_username (utente o S.O.), pc_ip, driver_installed (es. PCL6, PS, Universal, "Monocromatico", "Colore").

LISTA 2 - "CONFIGURAZIONE SCANSIONE" o "CARTELLA CONDIVISA" (di solito pag.2):
  Per ogni riga: pc_name (riferimento al PC), scan_protocol (SMB|FTP|EMAIL), shared_folder_name, shared_folder_path.

REGOLE OCR:
- Riconosci handwriting italiano corsivo/stampatello.
- IP normalizzati con punti (es. 192.168.0.224).
- Se una cella contiene "//" o "''" = "stesso valore della riga sopra" → propaga.
- Ignora righe completamente vuote o barrate.
- NON inventare: se illeggibile lascia stringa vuota.
- Per ogni RIGA fornisci confidence: "high" (perfettamente leggibile), "medium" (qualche dubbio), "low" (handwriting difficile).

ESEMPI corretti:
  pc_name: "PC-RECEPTION01", pc_ip: "192.168.1.45", driver_installed: "PCL6"
  pc_name: "AMMINISTRAZIONE", pc_ip: "10.0.0.12", driver_installed: "Universal"
  scan: pc_name "RECEPTION01", scan_protocol "SMB", shared_folder_name "scan", shared_folder_path "\\\\192.168.1.45\\scan"

NON fondere le due tabelle: restituisci pc_list e scan_list distinte. Il match lo facciamo noi.`;

const tools = [{
  type: "function",
  function: {
    name: "extract_verbale",
    description: "Restituisce pc_list e scan_list separate dal verbale.",
    parameters: {
      type: "object",
      properties: {
        pc_list: {
          type: "array",
          items: {
            type: "object",
            properties: {
              pc_name: { type: "string" },
              pc_username: { type: "string" },
              pc_ip: { type: "string" },
              driver_installed: { type: "string" },
              confidence: { type: "string", enum: ["high", "medium", "low"] },
            },
            required: ["pc_name", "pc_username", "pc_ip", "driver_installed", "confidence"],
            additionalProperties: false,
          },
        },
        scan_list: {
          type: "array",
          items: {
            type: "object",
            properties: {
              pc_name: { type: "string" },
              scan_protocol: { type: "string", enum: ["SMB", "FTP", "EMAIL", ""] },
              shared_folder_name: { type: "string" },
              shared_folder_path: { type: "string" },
              confidence: { type: "string", enum: ["high", "medium", "low"] },
            },
            required: ["pc_name", "scan_protocol", "shared_folder_name", "shared_folder_path", "confidence"],
            additionalProperties: false,
          },
        },
      },
      required: ["pc_list", "scan_list"],
      additionalProperties: false,
    },
  },
}];

// ---- Matching helpers ----
const IP_RE = /^(\d{1,3}\.){3}\d{1,3}$/;

function normalizeName(s: string): string {
  return (s || "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^0+/, "");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const m: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) m[i][0] = i;
  for (let j = 0; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + cost);
    }
  }
  return m[a.length][b.length];
}

function extractIpFromPath(p: string): string | null {
  const m = (p || "").match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/);
  return m ? m[1] : null;
}

function scoreMatch(pc: any, scan: any): { score: number; reason: string } {
  const a = (pc.pc_name || "").trim().toLowerCase();
  const b = (scan.pc_name || "").trim().toLowerCase();
  if (a && b && a === b) return { score: 1.0, reason: "exact" };
  const na = normalizeName(pc.pc_name);
  const nb = normalizeName(scan.pc_name);
  if (na && nb && na === nb) return { score: 0.9, reason: "normalized" };
  const ip = extractIpFromPath(scan.shared_folder_path);
  if (ip && pc.pc_ip && ip === pc.pc_ip) return { score: 0.8, reason: "ip" };
  // Match against shared folder name / path segments (folders are often named after the PC)
  const folderTokens = new Set<string>();
  const fname = normalizeName(scan.shared_folder_name);
  if (fname) folderTokens.add(fname);
  const path = (scan.shared_folder_path || "").toString();
  for (const seg of path.split(/[\\\/]+/)) {
    const ns = normalizeName(seg);
    if (ns && ns.length >= 3) folderTokens.add(ns);
  }
  if (na) {
    for (const tok of folderTokens) {
      if (tok === na) return { score: 0.85, reason: "folder_exact" };
    }
    for (const tok of folderTokens) {
      if (tok.length >= 4 && na.length >= 4 && (tok.includes(na) || na.includes(tok))) {
        return { score: 0.75, reason: "folder_substring" };
      }
      if (tok.length >= 4 && na.length >= 4 && levenshtein(tok, na) <= 2) {
        return { score: 0.7, reason: "folder_fuzzy" };
      }
    }
  }
  if (na && nb && Math.max(na.length, nb.length) >= 4) {
    const d = levenshtein(na, nb);
    if (d <= 2) return { score: 0.7, reason: "fuzzy" };
    if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) {
      return { score: 0.6, reason: "substring" };
    }
  }
  return { score: 0, reason: "none" };
}

function computeMatches(pc_list: any[], scan_list: any[]) {
  const matches: any[] = [];
  const usedPc = new Set<number>();
  // Sort scan rows by best possible score first to prioritize strong matches
  const scored = scan_list.map((s, si) => {
    const candidates = pc_list.map((p, pi) => ({ pi, ...scoreMatch(p, s) }))
      .sort((a, b) => b.score - a.score);
    return { si, candidates };
  });
  scored.sort((a, b) => (b.candidates[0]?.score || 0) - (a.candidates[0]?.score || 0));
  for (const { si, candidates } of scored) {
    let chosen = null as null | { pi: number; score: number; reason: string };
    for (const c of candidates) {
      if (c.score === 0) break;
      // exact (1.0) can be reused only if same; but we keep 1:1
      if (!usedPc.has(c.pi)) { chosen = c; break; }
    }
    if (chosen) {
      usedPc.add(chosen.pi);
      matches.push({ pc_index: chosen.pi, scan_index: si, score: chosen.score, reason: chosen.reason });
    } else {
      matches.push({ pc_index: -1, scan_index: si, score: 0, reason: "unmatched" });
    }
  }
  return matches;
}

function buildComputers(pc_list: any[], scan_list: any[], matches: any[]) {
  const out: any[] = [];
  const scanByPc = new Map<number, number>();
  for (const m of matches) if (m.pc_index >= 0) scanByPc.set(m.pc_index, m.scan_index);

  pc_list.forEach((p, pi) => {
    const si = scanByPc.get(pi);
    const s = si !== undefined ? scan_list[si] : null;
    out.push({
      pc_name: (p.pc_name || s?.pc_name || "").trim(),
      pc_username: (p.pc_username || "").trim(),
      pc_ip: (p.pc_ip || "").trim(),
      driver_installed: (p.driver_installed || "").trim(),
      scan_protocol: (s?.scan_protocol || "").trim().toUpperCase(),
      shared_folder_name: (s?.shared_folder_name || "").trim(),
      shared_folder_path: (s?.shared_folder_path || "").trim(),
      confidence: minConfidence(p.confidence, s?.confidence),
      _source: "pc",
      _pc_index: pi,
      _scan_index: si ?? -1,
    });
  });
  // Add scan rows without pc match
  matches.filter((m) => m.pc_index === -1).forEach((m) => {
    const s = scan_list[m.scan_index];
    out.push({
      pc_name: (s.pc_name || "").trim(),
      pc_username: "",
      pc_ip: "",
      driver_installed: "",
      scan_protocol: (s.scan_protocol || "").trim().toUpperCase(),
      shared_folder_name: (s.shared_folder_name || "").trim(),
      shared_folder_path: (s.shared_folder_path || "").trim(),
      confidence: s.confidence || "low",
      _source: "scan",
      _pc_index: -1,
      _scan_index: m.scan_index,
    });
  });

  // Validation flags
  return out.map((c) => ({
    ...c,
    _ip_valid: !c.pc_ip || IP_RE.test(c.pc_ip),
  }));
}

function minConfidence(a?: string, b?: string): string {
  const order = { low: 0, medium: 1, high: 2 } as Record<string, number>;
  const arr = [a, b].filter(Boolean) as string[];
  if (!arr.length) return "medium";
  return arr.sort((x, y) => order[x] - order[y])[0];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { images } = await req.json();
    if (!Array.isArray(images) || images.length === 0) {
      return new Response(JSON.stringify({ error: "Nessuna immagine fornita" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (images.length > 6) {
      return new Response(JSON.stringify({ error: "Massimo 6 pagine per chiamata" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY mancante");

    const userContent: any[] = [
      { type: "text", text: "Estrai pc_list e scan_list dalle pagine del verbale allegate." },
      ...images.map((url: string) => ({ type: "image_url", image_url: { url } })),
    ];

    const callModel = async (model: string) => fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userContent },
        ],
        tools,
        tool_choice: { type: "function", function: { name: "extract_verbale" } },
      }),
    });

    console.log(`[extract-pc-from-pdf] received ${images.length} images`);
    let resp = await callModel("google/gemini-2.5-pro");
    if (resp.status === 429) {
      console.log("[extract-pc-from-pdf] 429 on pro, fallback to flash");
      resp = await callModel("google/gemini-2.5-flash");
    }

    if (resp.status === 429) {
      return new Response(JSON.stringify({ error: "Limite richieste AI raggiunto, riprova tra poco." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (resp.status === 402) {
      return new Response(JSON.stringify({ error: "Crediti Lovable AI esauriti." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!resp.ok) {
      const t = await resp.text();
      console.error("AI gateway error", resp.status, t);
      return new Response(JSON.stringify({ error: "Errore AI gateway" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await resp.json();
    const msg = data.choices?.[0]?.message;
    const toolCall = msg?.tool_calls?.[0];
    console.log(`[extract-pc-from-pdf] tool_call present=${!!toolCall} content_len=${(msg?.content || "").length}`);
    let pc_list: any[] = [];
    let scan_list: any[] = [];
    if (toolCall?.function?.arguments) {
      try {
        const parsed = JSON.parse(toolCall.function.arguments);
        pc_list = parsed.pc_list || [];
        scan_list = parsed.scan_list || [];
      } catch (e) {
        console.error("parse tool args failed", e);
      }
    } else if (msg?.content) {
      // Fallback: model returned plain JSON in content
      try {
        const m = msg.content.match(/\{[\s\S]*\}/);
        if (m) {
          const parsed = JSON.parse(m[0]);
          pc_list = parsed.pc_list || [];
          scan_list = parsed.scan_list || [];
        }
      } catch (e) {
        console.error("fallback content parse failed", e);
      }
    }
    console.log(`[extract-pc-from-pdf] parsed pc=${pc_list.length} scan=${scan_list.length}`);

    // Clean
    pc_list = pc_list
      .map((p) => ({
        pc_name: (p.pc_name || "").trim(),
        pc_username: (p.pc_username || "").trim(),
        pc_ip: (p.pc_ip || "").trim(),
        driver_installed: (p.driver_installed || "").trim(),
        confidence: p.confidence || "medium",
      }))
      .filter((p) => p.pc_name || p.pc_ip || p.pc_username);

    scan_list = scan_list
      .map((s) => ({
        pc_name: (s.pc_name || "").trim(),
        scan_protocol: (s.scan_protocol || "").trim().toUpperCase(),
        shared_folder_name: (s.shared_folder_name || "").trim(),
        shared_folder_path: (s.shared_folder_path || "").trim(),
        confidence: s.confidence || "medium",
      }))
      .filter((s) => s.pc_name || s.shared_folder_path || s.shared_folder_name);

    // Internal dedup on pc_list by normalized name (merge non-empty fields)
    const map = new Map<string, any>();
    for (const p of pc_list) {
      const k = normalizeName(p.pc_name) || `__${map.size}`;
      if (map.has(k)) {
        const e = map.get(k);
        for (const f of ["pc_username", "pc_ip", "driver_installed"]) {
          if (!e[f] && p[f]) e[f] = p[f];
        }
      } else {
        map.set(k, { ...p });
      }
    }
    pc_list = Array.from(map.values());

    const matches = computeMatches(pc_list, scan_list);
    const computers = buildComputers(pc_list, scan_list, matches);

    return new Response(JSON.stringify({ pc_list, scan_list, matches, computers, count: computers.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("extract-pc-from-pdf error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Errore sconosciuto" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
