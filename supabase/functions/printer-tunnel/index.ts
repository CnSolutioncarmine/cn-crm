/**
 * printer-tunnel — v5.3.0
 *
 * Reverse proxy HTTP path-through verso una stampante remota tramite l'agent
 * CN, usando il bridge WebSocket esistente (`agent-ws-bridge`).
 *
 * Modello di accesso ispirato a MPS Monitor (`remote.mpsmonitor.com`):
 * il browser vede TUTTE le risorse della stampante (HTML iniziale, JS, CSS,
 * immagini, XHR/fetch della SPA TopAccess/EWS) servite dallo stesso dominio
 * Lovable. Niente riscrittura HTML, niente intercettazione XHR lato client:
 * il browser parla nativamente con il tunnel.
 *
 * Routing:
 *   GET /printer-tunnel/{session_token}/...path...
 *   GET /printer-tunnel/{session_token}/        → serve la home del device
 *
 * Flusso interno per ogni richiesta:
 *   1. Apre un WS effimero verso `agent-ws-bridge` (role=client)
 *   2. Aspetta `peer_connected` (l'agent è già connesso col tunnel persistente)
 *   3. Invia `{type:"http_request", request_id, method, path, headers, body_base64}`
 *   4. Riceve `{type:"http_response", status, headers, body_base64}`
 *   5. Risponde al browser con il body raw + content-type originale
 *
 * v5.3.0:
 *   - Riscrittura statica degli attributi src/href/action nell'HTML (incluso
 *     <frame src=> usato da TopAccess Toshiba che è un FRAMESET legacy e NON
 *     rispetta <base href> in molti motori).
 *   - Riscrittura sia di path assoluti (`/js/Foo.js`) sia di URL contro
 *     l'origin del tunnel.
 *   - Force charset UTF-8 per HTML, evitando interpretazioni errate.
 *
 * NB: la sessione `agent_web_proxy_sessions` deve essere già stata creata via
 * `printer-web-proxy/create` (l'agent in quel momento ha aperto il tunnel WS
 * persistente verso il device e mantiene la cookie jar).
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, cookie, csrfpid, csrfpId, x-csrf-token, x-xsrf-token, soapaction, x-requested-with",
  "Access-Control-Expose-Headers": "set-cookie, content-type, location",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/**
 * Inietta un <base href="..."> nell'HTML del device così tutti gli asset
 * assoluti ("/js/Cookies.js", "/localization/...") vengono risolti rispetto
 * al prefisso del tunnel. Anche la SPA TopAccess (che calcola
 * `gblTAUrl = window.location.protocol + window.location.host`) finisce per
 * navigare su path corretti, perché tutti i link relativi al base passano dal
 * tunnel. Per le richieste XHR che usano `gblTAUrl + path`, riscriviamo
 * runtime tramite un piccolo script di intercettazione di fetch/XHR/Image.
 */
function injectTunnelBase(html: string, tunnelPrefix: string, csrfSession?: string, deviceIp?: string): string {
  const baseTag = `<base href="${tunnelPrefix}">`;
  // Prefisso solo-path (senza scheme/host), es. "/functions/v1/printer-tunnel/{token}"
  const prefixPath = tunnelPrefix
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/\/$/, "");
  const tunnelOrigin = (() => {
    const m = tunnelPrefix.match(/^(https?:\/\/[^/]+)/);
    return m ? m[1] : "";
  })();

  // --- 1) Riscrittura STATICA degli attributi src/href/action nell'HTML ---
  // Necessaria perché:
  //  - <frame src=...> (frameset legacy come Toshiba TopAccess) NON usa
  //    sempre <base href> per risolvere il src del frame in tutti i browser.
  //  - <script src="/js/Foo.js"> viene scaricato dal parser PRIMA che il
  //    nostro shim fetch/XHR sia attivo, quindi /js/Foo.js andrebbe alla
  //    root del dominio Supabase (404).
  function rewriteAttr(_match: string, attr: string, quote: string, value: string): string {
    let v = value.trim();
    if (!v) return _match;
    // Skip data:, javascript:, mailto:, about:, blob:, #...
    if (/^(?:data|javascript|mailto|about|blob|tel):/i.test(v) || v.startsWith("#")) return _match;
    // Già passa dal tunnel?
    if (v.startsWith(prefixPath + "/") || v.startsWith(prefixPath + "?") || v === prefixPath) return _match;
    // URL assoluto contro origin del tunnel (es. https://xxx.supabase.co/js/Foo.js)
    if (tunnelOrigin && v.startsWith(tunnelOrigin + "/")) {
      const rest = v.slice(tunnelOrigin.length);
      if (!rest.startsWith(prefixPath + "/")) v = tunnelOrigin + prefixPath + rest;
      return `${attr}=${quote}${v}${quote}`;
    }
    // URL assoluto verso ALTRI host: lascia stare (CDN esterni, ecc.)
    if (/^https?:\/\//i.test(v) || v.startsWith("//")) return _match;
    // Path assoluto: prependi prefisso tunnel
    if (v.startsWith("/")) {
      return `${attr}=${quote}${prefixPath}${v}${quote}`;
    }
    // Path relativo: il <base href> lo risolverà correttamente.
    return _match;
  }
  // Match: src="..." | src='...' | href="..." | action="..." su tag rilevanti
  const attrRegex = /\b(src|href|action)\s*=\s*(["'])([^"']*)\2/gi;
  html = html.replace(attrRegex, rewriteAttr);

  // Script che intercetta richieste assolute al dominio Supabase e le riscrive
  // sul prefisso del tunnel, così la SPA continua a credere di parlare col device.
  const sessionCookieScript = csrfSession
    ? `try{document.cookie="Session=${csrfSession.replace(/"/g, "")}; path=/; SameSite=Lax; Secure";}catch(e){}`
    : "";
  // v5.3.5 — Generiamo un IP "client" plausibile sulla stessa subnet del device.
  // Toshiba TopAccess SPA, durante il login admin, chiama una funzione che
  // recupera l'IP del client. Tramite tunnel il peer TCP del device è l'agent
  // (LAN), ma in alcuni firmware la risposta SOAP arriva vuota → la SPA mostra
  // "Could not retrieve client IP address". Iniettiamo uno shim che intercetta
  // le risposte XHR/fetch del CGI (`/contentwebserver`) e, se trova nodi IP
  // vuoti (es. `<ipAddress/>`, `<clientIp></clientIp>`) o codici di errore
  // tipici, li popola con un IP plausibile.
  const fakeClientIp = (() => {
    if (!deviceIp || !/^\d+\.\d+\.\d+\.\d+$/.test(deviceIp)) return "192.168.1.250";
    const parts = deviceIp.split(".");
    // Stessa subnet /24, host .250 (alto, per evitare collisioni con DHCP)
    parts[3] = "250";
    return parts.join(".");
  })();
  const interceptScript = `<script>(function(){
    try {
      ${sessionCookieScript}
      var TUNNEL_PREFIX = ${JSON.stringify(tunnelPrefix)};
      var FAKE_CLIENT_IP = ${JSON.stringify(fakeClientIp)};
      var DEVICE_ROOT = window.location.origin; // es. https://xxx.supabase.co
      var PREFIX_PATH = TUNNEL_PREFIX.replace(/^https?:\\/\\/[^/]+/, '').replace(/\\/$/, '');
      function rewrite(url){
        if (typeof url !== 'string') return url;
        if (!url) return url;
        if (/^(?:data|javascript|mailto|about|blob|tel):/i.test(url) || url.charAt(0) === '#') return url;
        // Se l'URL parte con DEVICE_ROOT/qualcosa-di-non-tunnel, riscrivi sul tunnel.
        if (url.indexOf(DEVICE_ROOT) === 0) {
          var rest = url.slice(DEVICE_ROOT.length);
          if (rest.indexOf(PREFIX_PATH + '/') !== 0 && rest !== PREFIX_PATH) {
            return DEVICE_ROOT + PREFIX_PATH + rest;
          }
        }
        // URL assoluti senza schema (es. "/js/Foo.js"): anche questi vanno riscritti.
        if (url.charAt(0) === '/' && url.indexOf('//') !== 0) {
          if (url.indexOf(PREFIX_PATH + '/') !== 0) return PREFIX_PATH + url;
        }
        return url;
      }
      // Patch testo di risposte SOAP/JSON che contengono IP client vuoti.
      function patchClientIpInBody(text){
        if (typeof text !== 'string' || !text) return text;
        try {
          var patched = text;
          // Tag XML/SOAP vuoti: <ipAddress/>, <ipAddress></ipAddress>, <clientIpAddress/>, <RemoteAddress/>
          patched = patched.replace(/<((?:[a-zA-Z0-9_]+:)?(?:client|remote)?[Ii]p(?:Address)?)\\s*\\/>/g,
            '<$1>' + FAKE_CLIENT_IP + '</$1>');
          patched = patched.replace(/<((?:[a-zA-Z0-9_]+:)?(?:client|remote)?[Ii]p(?:Address)?)>\\s*<\\/\\1>/g,
            '<$1>' + FAKE_CLIENT_IP + '</$1>');
          // JSON: "ipAddress":"" / "clientIp":null / "remoteAddress":""
          patched = patched.replace(/"((?:client|remote)?[Ii]p(?:Address)?)"\\s*:\\s*(?:""|null)/g,
            '"$1":"' + FAKE_CLIENT_IP + '"');
          return patched;
        } catch(e) { return text; }
      }
      var origFetch = window.fetch;
      window.fetch = function(input, init){
        if (typeof input === 'string') input = rewrite(input);
        else if (input && input.url) {
          try { input = new Request(rewrite(input.url), input); } catch(e){}
        }
        return origFetch.call(this, input, init).then(function(resp){
          try {
            var ct = (resp.headers.get('content-type') || '').toLowerCase();
            if (ct.indexOf('xml') < 0 && ct.indexOf('json') < 0 && ct.indexOf('text') < 0) return resp;
            return resp.clone().text().then(function(txt){
              var newTxt = patchClientIpInBody(txt);
              if (newTxt === txt) return resp;
              return new Response(newTxt, { status: resp.status, statusText: resp.statusText, headers: resp.headers });
            }).catch(function(){ return resp; });
          } catch(e) { return resp; }
        });
      };
      var origOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function(method, url){
        arguments[1] = rewrite(url);
        return origOpen.apply(this, arguments);
      };
      // Intercetta responseText/responseXML per patchare IP vuoti (TopAccess usa XHR sync).
      var origSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.send = function(){
        var xhr = this;
        var origOnReady = xhr.onreadystatechange;
        xhr.addEventListener('readystatechange', function(){
          if (xhr.readyState !== 4) return;
          try {
            var ct = (xhr.getResponseHeader && xhr.getResponseHeader('content-type') || '').toLowerCase();
            if (ct.indexOf('xml') < 0 && ct.indexOf('json') < 0 && ct.indexOf('text') < 0) return;
            var txt = null;
            try { txt = xhr.responseText; } catch(e){}
            if (!txt) return;
            var newTxt = patchClientIpInBody(txt);
            if (newTxt === txt) return;
            // Override read-only properties
            Object.defineProperty(xhr, 'responseText', { configurable: true, get: function(){ return newTxt; } });
            Object.defineProperty(xhr, 'response', { configurable: true, get: function(){ return newTxt; } });
            try {
              var parser = new DOMParser();
              var doc = parser.parseFromString(newTxt, ct.indexOf('xml') >= 0 ? 'text/xml' : 'text/html');
              Object.defineProperty(xhr, 'responseXML', { configurable: true, get: function(){ return doc; } });
            } catch(e){}
          } catch(e){}
        }, false);
        return origSend.apply(this, arguments);
      };
      // Intercetta document.write — TopAccess scrive <script src="..."> dinamicamente
      try {
        var origWrite = document.write.bind(document);
        document.write = function(str){
          if (typeof str === 'string') {
            str = str.replace(/(\\b(?:src|href|action)\\s*=\\s*)(["'])([^"']*)\\2/gi, function(m, a, q, v){
              var nv = rewrite(v);
              return a + q + nv + q;
            });
          }
          return origWrite(str);
        };
      } catch(e){}
    } catch(e) { /* noop */ }
  })();</script>`;

  // Inserisci subito dopo <head> (case-insensitive). Se non c'è <head>, prepend.
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => m + baseTag + interceptScript);
  }
  return baseTag + interceptScript + html;
}

/** Apre un WS verso agent-ws-bridge come client e attende il pairing. */
function openBridgeClient(token: string, timeoutMs = 30000): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const wsUrl = `${SUPABASE_URL.replace(/^https?:/, "wss:")}/functions/v1/agent-ws-bridge?token=${encodeURIComponent(token)}&role=client&mode=http`;
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => {
      try { ws.close(); } catch {}
      reject(new Error("bridge handshake timeout"));
    }, timeoutMs);
    let opened = false;
    // Retry presence_ping ogni 2s finché non arriva peer_connected.
    // Necessario perché l'agent potrebbe connettersi DOPO il client.
    let pingInterval: number | undefined;
    ws.onopen = () => { opened = true; };
    const onMsg = (ev: MessageEvent) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "peer_connected") {
          clearTimeout(timer);
          if (pingInterval) clearInterval(pingInterval);
          ws.removeEventListener("message", onMsg);
          resolve(ws);
        }
      } catch { /* ignore */ }
    };
    ws.addEventListener("message", onMsg);
    ws.onerror = () => {
      clearTimeout(timer);
      if (pingInterval) clearInterval(pingInterval);
      reject(new Error(opened ? "bridge socket error" : "bridge connect failed"));
    };
    ws.onclose = () => {
      clearTimeout(timer);
      if (pingInterval) clearInterval(pingInterval);
      if (!opened) reject(new Error("bridge closed before open"));
    };
  });
}

/** Invia http_request via WS e attende la prima http_response per quel request_id. */
function tunnelFetch(
  ws: WebSocket,
  payload: { method: string; path: string; headers: Record<string, string>; body_base64?: string },
  timeoutMs = 45000,
): Promise<{ status: number; headers: Record<string, string>; body_base64?: string; body?: string; final_path?: string; error?: string }> {
  return new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID();
    // Buffer per chunk di response (l'agent può spezzare body grandi per
    // restare sotto il limite Realtime di ~256 KB per messaggio).
    const chunks: string[] = [];
    let chunkMeta: { status?: number; headers?: Record<string, string>; final_path?: string } = {};
    const onMsg = (ev: MessageEvent) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "http_response_chunk" && msg.request_id === requestId) {
          if (msg.body_base64) chunks.push(msg.body_base64);
          if (msg.status !== undefined) chunkMeta.status = msg.status;
          if (msg.headers) chunkMeta.headers = msg.headers;
          if (msg.final_path) chunkMeta.final_path = msg.final_path;
          if (msg.final === true) {
            ws.removeEventListener("message", onMsg);
            clearTimeout(timer);
            resolve({
              status: chunkMeta.status ?? 200,
              headers: chunkMeta.headers ?? {},
              body_base64: chunks.join(""),
              final_path: chunkMeta.final_path,
            });
          }
          return;
        }
        if (msg.type === "http_response" && msg.request_id === requestId) {
          ws.removeEventListener("message", onMsg);
          clearTimeout(timer);
          resolve(msg);
        }
      } catch { /* ignore */ }
    };
    const timer = setTimeout(() => {
      ws.removeEventListener("message", onMsg);
      reject(new Error("tunnel fetch timeout"));
    }, timeoutMs);
    ws.addEventListener("message", onMsg);
    ws.send(JSON.stringify({ type: "http_request", request_id: requestId, ...payload }));
  });
}

function jsonError(message: string, status = 500) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function looksLikeHtml(bodyBytes: Uint8Array): boolean {
  if (!bodyBytes.length) return false;
  const probe = new TextDecoder().decode(bodyBytes.slice(0, Math.min(bodyBytes.length, 2048))).trimStart().toLowerCase();
  return (
    probe.startsWith("<!doctype html") ||
    probe.startsWith("<html") ||
    probe.startsWith("<head") ||
    probe.includes("<frameset") ||
    probe.includes("<frame ")
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  // Log diagnostico: tracciamo gli header in ingresso per capire come
  // arriva la richiesta (diretta vs proxy remote.cnsolution.it).
  console.log("[printer-tunnel] req:", {
    method: req.method,
    url: req.url,
    host: url.host,
    path: url.pathname,
    xfwdHost: req.headers.get("x-forwarded-host"),
    xfwdProto: req.headers.get("x-forwarded-proto"),
    xtunnelHost: req.headers.get("x-tunnel-public-host"),
    origin: req.headers.get("origin"),
  });
  // Path: /functions/v1/printer-tunnel/{token}/{...rest}
  // Estrai token + remainder.
  const parts = url.pathname.split("/").filter(Boolean);
  // ['functions','v1','printer-tunnel', '<token>', ...rest]
  const tunnelIdx = parts.indexOf("printer-tunnel");
  if (tunnelIdx === -1 || tunnelIdx + 1 >= parts.length) {
    return jsonError("Missing token in path", 400);
  }
  const token = parts[tunnelIdx + 1];
  const rest = "/" + parts.slice(tunnelIdx + 2).join("/");
  const search = url.search ? url.search : "";
  const devicePath = (rest === "/" ? "/" : rest) + search;

  // Sanity check: la sessione deve esistere.
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data: session } = await supabase
    .from("agent_web_proxy_sessions")
    .select("status,expires_at,target_ip")
    .eq("session_token", token)
    .single();
  if (!session) return jsonError("Session not found", 404);
  if (session.status === "closed") return jsonError("Session closed", 410);
  if (session.expires_at && new Date(session.expires_at).getTime() < Date.now()) {
    return jsonError("Session expired", 410);
  }

  // Forward header rilevanti del browser. Whitelist ampia per non perdere
  // header SOAP/XHR delle SPA stampante (TopAccess, EWS, Web Image Monitor).
  // Strip solo hop-by-hop, host e header di sicurezza che l'agent gestirà.
  const fwdHeaders: Record<string, string> = {};
  const HEADER_WHITELIST = new Set([
    "cookie", "user-agent", "accept", "accept-language", "accept-charset",
    "origin", "referer",
    "content-type", "content-language", "soapaction", "x-requested-with",
    "x-csrf-token", "x-xsrf-token", "csrfpid", "csrfpId", "pragma", "cache-control", "if-none-match",
    "if-modified-since", "range", "authorization",
  ]);
  for (const [k, v] of req.headers.entries()) {
    const lk = k.toLowerCase();
    if (HEADER_WHITELIST.has(lk)) fwdHeaders[lk] = v;
  }

  // Body per POST/PUT/PATCH/DELETE (encoded base64)
  let bodyB64: string | undefined;
  let bodySize = 0;
  if (req.method !== "GET" && req.method !== "HEAD") {
    const buf = new Uint8Array(await req.arrayBuffer());
    bodySize = buf.length;
    if (buf.length > 0) {
      let s = "";
      for (let i = 0; i < buf.length; i++) s += String.fromCharCode(buf[i]);
      bodyB64 = btoa(s);
    }
  }

  let ws: WebSocket | null = null;
  const reqStart = Date.now();
  try {
    // v5.6.2 — Retry pairing fino a 3 tentativi con backoff. Risolve il
    // "bridge socket error" che capitava quando l'agent veniva killato
    // dall'idle isolate Deno tra una richiesta e l'altra: il prossimo
    // tentativo riapre la WS persistente lato agent e il pairing va a buon fine.
    let lastErr: Error | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        ws = await openBridgeClient(token, attempt === 0 ? 15000 : 20000);
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err as Error;
        console.warn(`[printer-tunnel] pairing attempt ${attempt + 1} failed: ${lastErr.message}`);
        try { ws?.close(); } catch {}
        ws = null;
        if (attempt < 2) await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
    if (!ws) {
      const msg = lastErr?.message || "agent unreachable";
      const friendly = /timeout|closed before open|connect failed/i.test(msg)
        ? "Agent CN non raggiungibile: il tunnel è scaduto o l'agent è offline. Riapri la sessione."
        : `Bridge non disponibile: ${msg}`;
      return jsonError(friendly, 504);
    }
    const res = await tunnelFetch(ws, {
      method: req.method,
      path: devicePath,
      headers: fwdHeaders,
      body_base64: bodyB64,
    });

    if (res.error) {
      console.warn("[printer-tunnel] device error:", {
        method: req.method,
        path: devicePath,
        body_size: bodySize,
        duration_ms: Date.now() - reqStart,
        error: res.error,
        status: res.status,
      });
      return new Response(
        JSON.stringify({
          ok: false,
          error: res.error,
          status: res.status ?? 502,
          diagnostics: { stage: "device_fetch", device_path: devicePath, body_size: bodySize },
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    console.log("[printer-tunnel] ok:", {
      method: req.method,
      path: devicePath,
      status: res.status,
      body_size: bodySize,
      resp_size: res.body_base64 ? Math.round(res.body_base64.length * 0.75) : 0,
      duration_ms: Date.now() - reqStart,
    });

    // v5.2.0 — Log diagnostico per response 4xx (in particolare 401/403/404
    // su /contentwebserver per device Toshiba: serve per identificare
    // session admin assente o device non in pre-auth).
    if (res.status >= 400 && res.status < 500) {
      const respCookies: string[] = [];
      for (const [k, v] of Object.entries(res.headers || {})) {
        if (k.toLowerCase() === "set-cookie") respCookies.push(String(v).slice(0, 60));
      }
      console.warn("[printer-tunnel] device 4xx:", {
        method: req.method,
        path: devicePath,
        status: res.status,
        body_size: bodySize,
        request_cookie: fwdHeaders["cookie"] ? `${fwdHeaders["cookie"].length}B` : "none",
        csrfpid_present: (fwdHeaders["csrfpid"] || fwdHeaders["csrfpId"]) ? "YES" : "NO",
        csrfpid_value: (fwdHeaders["csrfpid"] || fwdHeaders["csrfpId"]) ? String(fwdHeaders["csrfpid"] || fwdHeaders["csrfpId"]).slice(0, 50) : null,
        response_set_cookies: respCookies.length,
        content_type: (res.headers || {})["content-type"] || (res.headers || {})["Content-Type"] || "?",
        final_path: res.final_path || devicePath,
      });
    }

    const respHeaders = new Headers(corsHeaders);
    // Inoltra solo header utili — strip di quelli problematici già fatto dall'agent.
    const allow = new Set([
      "content-type", "content-language", "cache-control", "etag", "last-modified",
      "expires", "location", "set-cookie", "vary",
    ]);
    for (const [k, v] of Object.entries(res.headers || {})) {
      const lk = k.toLowerCase();
      if (!allow.has(lk)) continue;
      // set-cookie può essere multi-valore; gli altri header devono essere singoli
      // (altrimenti il browser concatena con virgola e rompe il parsing del MIME).
      if (lk === "set-cookie") respHeaders.append(lk, String(v));
      else respHeaders.set(lk, String(v));
    }
    if (!respHeaders.has("content-type")) respHeaders.set("content-type", "application/octet-stream");

    let bodyBytes = res.body_base64
      ? decodeBase64ToBytes(res.body_base64)
      : (res.body ? new TextEncoder().encode(res.body) : new Uint8Array());

    // Se è HTML, inietta <base> + interceptor XHR/fetch per far funzionare
    // le SPA con asset assoluti (TopAccess, EWS HP, Web Image Monitor, ...).
    const ct = (respHeaders.get("content-type") || "").toLowerCase();
    const shouldTreatAsHtml = ct.includes("text/html") || (ct.startsWith("text/plain") && looksLikeHtml(bodyBytes));
    if (shouldTreatAsHtml) {
      // Force https on origin (edge runtime sometimes reports http internally)
      const u = new URL(req.url);
      // v5.6.1 — Rilevamento robusto del proxy. NON usare il Referer del CRM
      // come fallback: quando il tunnel viene aperto dall'app Lovable, il
      // Referer punta a *.lovableproject.com e farebbe riscrivere gli asset su
      // quel dominio, causando redirect alla login. Usiamo solo header espliciti
      // dal proxy (`x-tunnel-public-host` / `x-forwarded-host`) oppure il path
      // interno della function.
      // L'edge function può essere
      // raggiunta direttamente (*.supabase.co) o tramite reverse proxy
      // (es. remote.cnsolution.it). Per generare URL assoluti coerenti col
      // dominio pubblico, controlliamo in ordine:
      //   1. Header esplicito `x-tunnel-public-host` (se il proxy lo invia)
      //   2. Header standard `x-forwarded-host` + `x-forwarded-proto`
      //   3. URL della richiesta (default host interno)
      const explicitHost = req.headers.get("x-tunnel-public-host");
      const fwdHost = req.headers.get("x-forwarded-host");
      const fwdProto = req.headers.get("x-forwarded-proto") || "https";
      let publicHost: string | null = null;
      let publicProto = "https";
      let usePathPrefix = true; // se true, usa /functions/v1/printer-tunnel/{token}/
      if (explicitHost) {
        publicHost = explicitHost;
        publicProto = fwdProto;
        usePathPrefix = false;
      } else if (fwdHost && fwdHost !== u.host) {
        publicHost = fwdHost;
        publicProto = fwdProto;
        usePathPrefix = false;
      }
      const tunnelOrigin = publicHost
        ? `${publicProto}://${publicHost}`
        : `https://${u.host}`;
      const tunnelPrefix = usePathPrefix
        ? `${tunnelOrigin}/functions/v1/printer-tunnel/${token}/`
        : `${tunnelOrigin}/${token}/`;
      const html = new TextDecoder().decode(bodyBytes);
      const setCookie = respHeaders.get("set-cookie");
      const responseSession = setCookie?.match(/(?:^|,\s*)Session=([^;,]+)/i)?.[1];
      const requestSession = req.headers.get("cookie")?.match(/(?:^|;\s*)Session=([^;]+)/i)?.[1];
      // Toshiba TopAccess usa document.cookie Session come valore CSRF: non generare token finti,
      // preserva solo il Session reale emesso dal device o già presente nel browser.
      const csrfSession = responseSession || requestSession || undefined;
      const patched = injectTunnelBase(html, tunnelPrefix, csrfSession, session.target_ip || undefined);
      const htmlHeaders = new Headers(corsHeaders);
      const passthrough = ["cache-control", "content-language", "etag", "last-modified", "expires", "vary"] as const;
      for (const key of passthrough) {
        const value = respHeaders.get(key);
        if (value) htmlHeaders.set(key, value);
      }
      if (setCookie) htmlHeaders.append("set-cookie", setCookie);
      htmlHeaders.set("content-type", "text/html; charset=utf-8");
      htmlHeaders.set("x-content-type-options", "nosniff");
      return new Response(patched, {
        status: res.status || 200,
        headers: htmlHeaders,
      });
    }

    return new Response(bodyBytes.slice().buffer, {
      status: res.status || 200,
      headers: respHeaders,
    });
  } catch (err) {
    console.error("[printer-tunnel] error:", (err as Error).message);
    return jsonError((err as Error).message, 504);
  } finally {
    try { ws?.close(); } catch { /* noop */ }
  }
});