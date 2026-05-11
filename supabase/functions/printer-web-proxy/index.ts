/**
 * printer-web-proxy — Sprint 2 v4.5.0
 * 
 * Endpoint REST richiamato dal CRM per:
 *  - POST /create  → crea sessione web-proxy, enqueue comando `web_proxy_session` per l'agent
 *                    e ritorna { session_token, ws_url } al browser
 *  - GET /session?token=xxx → metadati sessione (scadenza, target)
 *  - POST /close → chiude sessione (enqueue web_proxy_close + update DB)
 * 
 * La connessione effettiva avviene poi via WebSocket su `agent-ws-bridge`.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

  // Shell HTML pubblica (no auth) — caricata in iframe, apre WS bridge col token
  if (req.method === "GET" && action === "shell") {
    const sessionToken = url.searchParams.get("token") || "";
    const target = url.searchParams.get("target") || "";
    return new Response(renderShell(sessionToken, target), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" },
    });
  }

  // Auth utente CRM (per tutte le altre azioni)
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Unauthorized" }, 401);
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData?.user) return json({ error: "Invalid auth" }, 401);
  const userId = userData.user.id;

  try {

    if (req.method === "POST" && action === "create") {
      const body = await req.json().catch(() => ({}));
      const { agent_instance_id, target_ip, target_port = 80, target_protocol = "http", ttl_minutes = 60 } = body;
      if (!agent_instance_id || !target_ip) {
        return json({ error: "agent_instance_id and target_ip required" }, 400);
      }

      // Recupera company_id e verifica permessi
      const { data: agent } = await supabase
        .from("agent_instances")
        .select("company_id")
        .eq("id", agent_instance_id)
        .single();
      if (!agent) return json({ error: "Agent not found" }, 404);

      // Genera session_token
      const sessionToken = crypto.randomUUID().replace(/-/g, "");
      const expiresAt = new Date(Date.now() + ttl_minutes * 60 * 1000).toISOString();

      // Salva in DB
      const { data: session, error: sessErr } = await supabase
        .from("agent_web_proxy_sessions")
        .insert({
          agent_instance_id,
          company_id: agent.company_id,
          session_token: sessionToken,
          target_ip,
          target_port,
          target_protocol,
          expires_at: expiresAt,
          requested_by: userId,
          status: "pending",
        })
        .select()
        .single();
      if (sessErr) throw sessErr;

      // Enqueue comando per l'agent
      const cmdExpiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
      const { data: cmdRow, error: cmdErr } = await supabase.from("agent_remote_commands").insert({
        agent_instance_id,
        company_id: agent.company_id,
        command_type: "web_proxy_session",
        payload: {
          session_token: sessionToken,
          target_ip,
          target_port,
          target_protocol,
          ttl_minutes,
        },
        requested_by: userId,
        expires_at: cmdExpiresAt,
      }).select("id").single();
      if (cmdErr || !cmdRow) {
        console.warn("[printer-web-proxy] enqueue command failed:", cmdErr?.message);
      }

      // v5.4.1 — Attendi che l'agent abbia consumato il comando e aperto la WS
      // verso agent-ws-bridge. Senza questa attesa, il browser apre il tunnel
      // PRIMA che l'agent sia in pairing → "bridge socket error" sulla prima
      // richiesta. Polling ogni 500ms per max 15s.
      let agentReady = false;
      let waitedMs = 0;
      if (cmdRow?.id) {
        const POLL_INTERVAL_MS = 500;
        const MAX_WAIT_MS = 15000;
        while (waitedMs < MAX_WAIT_MS) {
          await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
          waitedMs += POLL_INTERVAL_MS;
          const { data: cmdStatus } = await supabase
            .from("agent_remote_commands")
            .select("status")
            .eq("id", cmdRow.id)
            .maybeSingle();
          const s = (cmdStatus?.status || "").toLowerCase();
          if (s === "completed" || s === "succeeded" || s === "done") {
            agentReady = true;
            break;
          }
          if (s === "failed" || s === "error") break;
        }
      }
      // Aggiungi 600ms di grazia per dare al WebSocket bridge tempo di stabilirsi
      // sull'isolate Deno corretto dopo che l'agent ha confermato.
      if (agentReady) await new Promise((r) => setTimeout(r, 600));

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const wsUrl = `${supabaseUrl.replace(/^https?:/, "wss:")}/functions/v1/agent-ws-bridge?token=${sessionToken}&role=client&mode=http`;

      return json({
        ok: true,
        session_id: session.id,
        session_token: sessionToken,
        ws_url: wsUrl,
        expires_at: expiresAt,
        target: `${target_protocol}://${target_ip}:${target_port}`,
        diagnostics: {
          stage: "session_created",
          agent_instance_id,
          agent_ready: agentReady,
          wait_ms: waitedMs,
        },
      });
    }

    if (req.method === "GET" && action === "session") {
      const sessionToken = url.searchParams.get("token");
      if (!sessionToken) return json({ error: "token required" }, 400);
      const { data, error } = await supabase
        .from("agent_web_proxy_sessions")
        .select("*")
        .eq("session_token", sessionToken)
        .single();
      if (error) return json({ error: "Session not found" }, 404);
      return json({ session: data });
    }

    if (req.method === "POST" && action === "close") {
      const body = await req.json().catch(() => ({}));
      const { session_token } = body;
      if (!session_token) return json({ error: "session_token required" }, 400);

      const { data: session } = await supabase
        .from("agent_web_proxy_sessions")
        .select("agent_instance_id, company_id")
        .eq("session_token", session_token)
        .single();

      await supabase
        .from("agent_web_proxy_sessions")
        .update({ status: "closed", closed_at: new Date().toISOString() })
        .eq("session_token", session_token);

      if (session) {
        await supabase.from("agent_remote_commands").insert({
          agent_instance_id: session.agent_instance_id,
          company_id: session.company_id,
          command_type: "web_proxy_close",
          payload: { session_token },
          requested_by: userId,
          expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        });
      }
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 404);
  } catch (e) {
    console.error("[printer-web-proxy] error:", e);
    return json({
      ok: false,
      error: (e as Error).message,
      diagnostics: { stage: "exception" },
    }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/**
 * Shell HTML servita in iframe: apre il WS bridge col session_token,
 * invia richieste {type:"http_request"} e renderizza la response del device.
 * L'agent CN deve gestire i messaggi `http_request`/`http_response` (già supportato).
 */
function renderShell(sessionToken: string, target: string): string {
  const safeToken = sessionToken.replace(/[^a-zA-Z0-9]/g, "");
  const wsBase = (Deno.env.get("SUPABASE_URL") || "").replace(/^https?:/, "wss:");
  const wsUrl = `${wsBase}/functions/v1/agent-ws-bridge?token=${safeToken}&role=client&mode=http`;
  return `<!DOCTYPE html>
<html lang="it"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Console Stampante – ${escapeHtml(target)}</title>
<style>
  *,*:before,*:after{box-sizing:border-box}
  html,body{margin:0;padding:0;height:100%;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b0f17;color:#e5e7eb}
  #bar{display:flex;gap:8px;align-items:center;padding:8px 12px;background:#111827;border-bottom:1px solid #1f2937;font-size:13px}
  #bar input{flex:1;padding:6px 10px;background:#0b0f17;border:1px solid #1f2937;border-radius:6px;color:#e5e7eb;font-family:ui-monospace,monospace;font-size:12px}
  #bar button{padding:6px 12px;background:#2563eb;border:0;border-radius:6px;color:#fff;cursor:pointer;font-size:12px}
  #bar button:hover{background:#1d4ed8}
  #status{font-size:11px;padding:2px 8px;border-radius:4px;background:#374151}
  #status.ok{background:#065f46}
  #status.err{background:#7f1d1d}
  #content{position:absolute;top:42px;left:0;right:0;bottom:0;background:#fff;color:#000;overflow:auto}
  #content iframe{width:100%;height:100%;border:0;background:#fff}
  #log{position:fixed;bottom:0;right:0;max-width:360px;max-height:120px;overflow:auto;font:11px ui-monospace,monospace;color:#9ca3af;background:rgba(0,0,0,.6);padding:6px;border-top-left-radius:6px;display:none}
  #log.show{display:block}
</style>
</head><body>
<div id="bar">
  <span id="status">connecting…</span>
  <input id="path" value="/" spellcheck="false">
  <button id="go">Vai</button>
  <button id="back">←</button>
  <button id="dbg" title="Toggle log">⓵</button>
</div>
<div id="content"><iframe id="frame" sandbox="allow-same-origin allow-scripts allow-forms"></iframe></div>
<div id="log"></div>
<script>
(function(){
  const WS_URL = ${JSON.stringify(wsUrl)};
  const TARGET = ${JSON.stringify(target)};
  const elStatus = document.getElementById('status');
  const elPath = document.getElementById('path');
  const elGo = document.getElementById('go');
  const elBack = document.getElementById('back');
  const elFrame = document.getElementById('frame');
  const elLog = document.getElementById('log');
  const elDbg = document.getElementById('dbg');
  const history = [];
  let ws = null;
  let pending = new Map(); // reqId -> {resolve}
  let connected = false;

  function log(msg){ const d=new Date().toISOString().slice(11,19); elLog.innerHTML += '['+d+'] '+msg+'<br>'; elLog.scrollTop=elLog.scrollHeight; }
  elDbg.onclick=()=>elLog.classList.toggle('show');

  function setStatus(text, cls){
    elStatus.textContent = text;
    elStatus.className = cls || '';
  }

  function connect(){
    setStatus('connecting…','');
    ws = new WebSocket(WS_URL);
    ws.onopen = () => { connected = true; setStatus('connected','ok'); log('WS open'); navigate(elPath.value || '/'); };
    ws.onclose = () => { connected = false; setStatus('disconnected','err'); log('WS close'); };
    ws.onerror = (e) => { log('WS error'); };
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.type === 'peer_connected') { log('agent paired'); return; }
      if (msg.type === 'peer_disconnected') { log('agent left'); setStatus('agent offline','err'); return; }
      if (msg.type === 'http_response' && msg.req_id && pending.has(msg.req_id)) {
        const cb = pending.get(msg.req_id); pending.delete(msg.req_id);
        cb(msg);
      }
    };
  }

  function uuid(){ return 'r'+Math.random().toString(36).slice(2,10)+Date.now().toString(36); }

  function request(path){
    return new Promise((resolve, reject) => {
      if (!connected) return reject(new Error('not connected'));
      const id = uuid();
      pending.set(id, resolve);
      const payload = { type: 'http_request', req_id: id, method: 'GET', path: path, headers: {} };
      ws.send(JSON.stringify(payload));
      log('GET '+path);
      setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('timeout')); } }, 30000);
    });
  }

  async function navigate(path){
    if (!path.startsWith('/')) path = '/' + path;
    elPath.value = path;
    setStatus('loading…','');
    try {
      const res = await request(path);
      history.push(path);
      const status = res.status || 0;
      const ct = (res.content_type || 'text/html').toLowerCase();
      let body = res.body || '';
      if (res.body_base64) {
        try { body = atob(res.body_base64); } catch { body = res.body_base64; }
      }
      if (ct.includes('text/html')) {
        // Inietta <base> per asset relativi e intercetta link/form
        const baseHref = TARGET.replace(/\\/$/, '') + '/';
        const inject = '<base href="'+baseHref+'"><script>(function(){document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a");if(!a)return;var href=a.getAttribute("href");if(!href||href.startsWith("javascript:"))return;e.preventDefault();parent.postMessage({__pwp:"nav",path:href},"*");});})();<\\/script>';
        if (/<head[^>]*>/i.test(body)) body = body.replace(/<head[^>]*>/i, m => m + inject);
        else body = inject + body;
        const doc = elFrame.contentDocument;
        doc.open(); doc.write(body); doc.close();
        setStatus('HTTP '+status,'ok');
      } else {
        // Per asset binari/JSON, mostra raw
        elFrame.contentDocument.open();
        elFrame.contentDocument.write('<pre style="margin:0;padding:12px;font:12px ui-monospace,monospace;white-space:pre-wrap">'+escape(body).slice(0,5000)+'</pre>');
        elFrame.contentDocument.close();
        setStatus('HTTP '+status+' '+ct,'ok');
      }
    } catch (e) {
      setStatus('error: '+e.message,'err');
      log('ERR '+e.message);
    }
  }

  function escape(s){return String(s).replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]});}

  elGo.onclick = () => navigate(elPath.value);
  elPath.addEventListener('keydown', e => { if (e.key === 'Enter') navigate(elPath.value); });
  elBack.onclick = () => { history.pop(); const prev = history.pop() || '/'; navigate(prev); };
  window.addEventListener('message', e => { if (e.data && e.data.__pwp === 'nav') navigate(e.data.path); });

  connect();
})();
</script>
</body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
