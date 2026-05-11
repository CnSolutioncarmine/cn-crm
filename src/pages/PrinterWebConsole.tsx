/**
 * PrinterWebConsole — pagina shell per la console web della stampante.
 * 
 * Caricata dentro l'iframe del `PrinterWebConsoleDialog`. Apre il WebSocket
 * verso `agent-ws-bridge` col `session_token`, invia richieste
 * `{type:"http_request"}` all'agent CN e renderizza la risposta del device
 * dentro un iframe interno.
 * 
 * NB: deve stare nell'app React (non in edge function) perché Supabase Edge
 * Runtime forza `Content-Type: text/plain` + CSP `sandbox` su tutte le response,
 * impedendo il rendering HTML diretto.
 */

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

type PendingMap = Map<string, (msg: any) => void>;
type ProxySessionMeta = { agent_instance_id: string; target_ip: string; company_id: string | null };

export default function PrinterWebConsole() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const target = params.get("target") || "";
  const initialPath = params.get("path") || "/";
  const embed = params.get("embed") === "1";

  const [status, setStatus] = useState<{ text: string; cls: "" | "ok" | "err" }>({
    text: "connecting…",
    cls: "",
  });
  const [path, setPath] = useState(initialPath);
  const [showLog, setShowLog] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const pendingRef = useRef<PendingMap>(new Map());
  const connectedRef = useRef(false);
  const pairedRef = useRef(false);
  const bootstrappedRef = useRef(false);
  const modeRef = useRef<"ws" | "poll">("ws");
  const pollSessionRef = useRef<ProxySessionMeta | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const historyRef = useRef<string[]>([]);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const finalPathRef = useRef<string>(initialPath);

  /** Build internal proxy URL for nested frame/iframe sources. */
  function buildInternalProxyUrl(devicePath: string): string {
    const qs = new URLSearchParams({
      token,
      target,
      path: devicePath,
      embed: "1",
    });
    return `/printer-console?${qs.toString()}`;
  }

  function log(msg: string) {
    const d = new Date().toISOString().slice(11, 19);
    setLogs((prev) => [...prev.slice(-50), `[${d}] ${msg}`]);
  }

  function uuid() {
    return "r" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  function bootstrapNavigation() {
    if (bootstrappedRef.current) return;
    bootstrappedRef.current = true;
    setStatus({ text: modeRef.current === "ws" ? "paired" : "proxy fallback", cls: "ok" });
    log(modeRef.current === "ws" ? "agent paired" : "backend proxy ready");
    void navigate(path || "/");
  }

  async function getPollSession(): Promise<ProxySessionMeta> {
    if (pollSessionRef.current) return pollSessionRef.current;
    const { data, error } = await supabase
      .from("agent_web_proxy_sessions" as any)
      .select("agent_instance_id,target_ip,company_id")
      .eq("session_token", token)
      .single();
    const sessionData = data as unknown as ProxySessionMeta | null;

    if (error || !sessionData?.agent_instance_id || !sessionData?.target_ip) {
      throw new Error("session lookup failed");
    }

    pollSessionRef.current = sessionData;
    return pollSessionRef.current;
  }

  async function requestViaPoll(p: string): Promise<any> {
    const session = await getPollSession();
    const { data: proxyReq, error: insertError } = await supabase
      .from("agent_proxy_requests" as any)
      .insert({
        agent_instance_id: session.agent_instance_id,
        company_id: session.company_id,
        target_ip: session.target_ip,
        target_path: p,
        status: "pending",
      } as any)
      .select("id")
      .single();

    if (insertError || !(proxyReq as any)?.id) {
      throw new Error(insertError?.message || "proxy enqueue failed");
    }

    const requestId = (proxyReq as any).id as string;
    for (let attempt = 0; attempt < 35; attempt++) {
      const { data: result, error } = await supabase
        .from("agent_proxy_requests" as any)
        .select("status,response_html,error_message")
        .eq("id", requestId)
        .single();

      if (error) throw new Error(error.message);

      const row = result as any;
      if (row?.status === "completed") {
        return {
          status: 200,
          headers: { "content-type": "text/html" },
          body: row.response_html || "",
        };
      }

      if (row?.status === "error" || row?.status === "expired") {
        throw new Error(row.error_message || "proxy request failed");
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    throw new Error("timeout");
  }

  function requestViaWs(p: string): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!connectedRef.current || !wsRef.current) {
        return reject(new Error("not connected"));
      }
      if (!pairedRef.current) {
        return reject(new Error("waiting for agent"));
      }
      const id = uuid();
      pendingRef.current.set(id, resolve);
      wsRef.current.send(
        JSON.stringify({ type: "http_request", request_id: id, method: "GET", path: p, headers: {} }),
      );
      log("GET " + p);
      setTimeout(() => {
        if (pendingRef.current.has(id)) {
          pendingRef.current.delete(id);
          reject(new Error("timeout"));
        }
      }, 30000);
    });
  }

  function request(p: string): Promise<any> {
    return modeRef.current === "poll" ? requestViaPoll(p) : requestViaWs(p);
  }

  /**
   * Resolve a relative URL against a base path (device-side).
   */
  function resolveUrl(url: string, basePath: string): string {
    if (!url || url.startsWith("data:") || url.startsWith("javascript:") || url.startsWith("mailto:") || url.startsWith("#")) return url;
    if (url.startsWith("http://") || url.startsWith("https://")) {
      try { return new URL(url).pathname + new URL(url).search; } catch { return url; }
    }
    if (url.startsWith("/")) return url;
    // relative URL — resolve against basePath's directory
    const dir = basePath.replace(/\/[^/]*$/, "/");
    const parts = (dir + url).split("/");
    const resolved: string[] = [];
    for (const part of parts) {
      if (part === "..") resolved.pop();
      else if (part !== "." && part !== "") resolved.push(part);
    }
    return "/" + resolved.join("/");
  }

  /**
   * Fetch a sub-resource (CSS/JS/image) through the proxy and return its content.
   */
  async function fetchResource(resourcePath: string): Promise<{ body: string; bodyBase64?: string; ct: string } | null> {
    try {
      const res: any = await request(resourcePath);
      if (res.error) return null;
      const ct = res.headers?.["content-type"] || res.content_type || "application/octet-stream";
      let body = res.body || "";
      const b64: string | undefined = res.body_base64 || res.bodyBase64;
      if (b64) {
        return { body: "", bodyBase64: b64, ct };
      }
      return { body, ct };
    } catch {
      return null;
    }
  }

  /**
   * Pre-fetch and inline all CSS <link>, <script src>, and <img src> in the HTML
   * so the page renders correctly through the proxy tunnel.
   */
  async function inlineResources(html: string, basePath: string): Promise<string> {
    // 1. Inline CSS: <link rel="stylesheet" href="..."> → <style>...</style>
    const cssPattern = /<link\s[^>]*rel=["']?stylesheet["']?[^>]*>/gi;
    const cssLinks = [...html.matchAll(cssPattern)];
    for (const match of cssLinks) {
      const hrefMatch = match[0].match(/href=["']([^"']+)["']/i);
      if (!hrefMatch) continue;
      const cssUrl = resolveUrl(hrefMatch[1], basePath);
      log("CSS " + cssUrl);
      const res = await fetchResource(cssUrl);
      if (res?.body) {
        // Resolve url() references inside CSS to data URIs
        let cssContent = res.body;
        const urlPattern = /url\(["']?([^)"']+)["']?\)/gi;
        const urlMatches = [...cssContent.matchAll(urlPattern)];
        for (const um of urlMatches) {
          const imgUrl = resolveUrl(um[1], cssUrl);
          if (imgUrl.startsWith("data:") || imgUrl.startsWith("#")) continue;
          const imgRes = await fetchResource(imgUrl);
          if (imgRes?.bodyBase64) {
            const mime = imgRes.ct.split(";")[0].trim();
            cssContent = cssContent.replace(um[0], `url(data:${mime};base64,${imgRes.bodyBase64})`);
          }
        }
        html = html.replace(match[0], `<style>/* ${hrefMatch[1]} */\n${cssContent}</style>`);
      }
    }

    // 2. Inline JS: <script src="..."> → <script>...</script>
    const jsPattern = /<script\s[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi;
    const jsMatches = [...html.matchAll(jsPattern)];
    for (const match of jsMatches) {
      const jsUrl = resolveUrl(match[1], basePath);
      log("JS " + jsUrl);
      const res = await fetchResource(jsUrl);
      if (res?.body) {
        html = html.replace(match[0], `<script>/* ${match[1]} */\n${res.body}<\/script>`);
      }
    }

    // 3. Inline images: <img src="..."> → <img src="data:...">
    const imgPattern = /<img\s[^>]*src=["']([^"']+)["'][^>]*/gi;
    const imgMatches = [...html.matchAll(imgPattern)];
    for (const match of imgMatches) {
      const imgUrl = resolveUrl(match[1], basePath);
      if (imgUrl.startsWith("data:")) continue;
      log("IMG " + imgUrl);
      const res = await fetchResource(imgUrl);
      if (res?.bodyBase64) {
        const mime = res.ct.split(";")[0].trim();
        html = html.replace(match[1], `data:${mime};base64,${res.bodyBase64}`);
      }
    }

    return html;
  }

  async function navigate(p: string) {
    if (!p.startsWith("/")) p = "/" + p;
    setPath(p);
    setStatus({ text: pairedRef.current || modeRef.current === "poll" ? "loading…" : "waiting for agent…", cls: "" });
    try {
      const res: any = await request(p);
      historyRef.current.push(p);
      const httpStatus = res.status || 0;
      const headers = res.headers || {};
      const ctRaw = headers["content-type"] || headers["Content-Type"] || res.content_type || "text/html";
      const ct = String(ctRaw).toLowerCase();
      if (res.error) throw new Error(`HTTP ${httpStatus}: ${res.error}`);
      // v4.9.4: track final path after redirects (used to resolve relative URLs)
      const finalPath: string = res.final_path || p;
      finalPathRef.current = finalPath;
      // v4.9.4: UTF-8 safe decode from base64 (also for poll-mode payloads)
      let body: string = res.body || "";
      const b64: string | undefined = res.body_base64 || res.bodyBase64;
      if (b64) {
        try {
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          body = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
        } catch { body = b64; }
      }
      const frame = frameRef.current;
      if (!frame || !frame.contentDocument) return;
      if (ct.includes("text/html")) {
        // v5.1.1: Toshiba TopAccess fallback chain.
        // Different e-Studio firmware versions expose different entry points;
        // try them in order until one returns a non-404 page.
        const toshibaCandidates = [
          "/?MAIN=TOPACCESS",
          "/TopAccess/",
          "/TopAccessW/",
          "/topaccess/",
          "/cgi-bin/dynamic/topbar.html",
          "/MAIN=TOPACCESS",
          "/HOME/",
        ];
        const looksLikeError =
          httpStatus === 404 ||
          /(oops! page not found|url\/operation was not supported|http error|<title>\s*404|>\s*404\s*<)/i.test(body);
        const isToshibaPath =
          /topaccess/i.test(p) || p === "/" || /MAIN=TOPACCESS/i.test(p);

        if (looksLikeError && isToshibaPath) {
          const triedKey = `__pwp_tried_${token}`;
          const tried: string[] = JSON.parse(sessionStorage.getItem(triedKey) || "[]");
          tried.push(p);
          sessionStorage.setItem(triedKey, JSON.stringify(tried));
          const next = toshibaCandidates.find((c) => !tried.includes(c));
          if (next) {
            log(`fallback ${p} (HTTP ${httpStatus}) → ${next}`);
            setPath(next);
            return navigate(next);
          }
        }

        // v4.9.4: strip <base>, frame-blocking meta + CSP meta; inject base aligned to final_path
        body = body
          .replace(/<base\s[^>]*>/gi, "")
          .replace(/<meta[^>]+http-equiv=["']?(X-Frame-Options|Content-Security-Policy)["']?[^>]*>/gi, "");

        // v5.0.1: pre-fetch and inline CSS, JS, images so they render correctly through proxy
        setStatus({ text: "loading resources…", cls: "" });
        body = await inlineResources(body, finalPath);

        // v5.1.0: rewrite nested <frame>/<iframe> sources to internal proxy URLs
        // (TopAccess uses framesets — frames must keep flowing through the tunnel)
        body = body.replace(/<(frame|iframe)\b([^>]*?)\ssrc=["']([^"']+)["']([^>]*)>/gi,
          (_m, tag: string, pre: string, src: string, post: string) => {
            if (!src || src.startsWith("data:") || src.startsWith("about:") || src.startsWith("javascript:")) {
              return `<${tag}${pre} src="${src}"${post}>`;
            }
            const devicePath = resolveUrl(src, finalPath);
            const proxied = buildInternalProxyUrl(devicePath);
            return `<${tag}${pre} src="${proxied}"${post}>`;
          },
        );

        // v4.9.4: synthetic <base> so relative URLs resolve to the device path (not iframe origin)
        const baseHref = `<base href="${(finalPath || "/").replace(/"/g, "&quot;")}">`;

        const inject = `<script>(function(){
  function abs(u){try{return new URL(u,location.href).pathname+new URL(u,location.href).search;}catch(e){return u;}}
  function isProxyable(u){ if(!u) return false; if(u.startsWith("javascript:")||u.startsWith("data:")||u.startsWith("mailto:")||u.startsWith("tel:")||u.startsWith("#")) return false; return true; }
  function go(p){ try{ parent.postMessage({__pwp:"nav",path:p},"*"); }catch(e){} }
  // 1) Click on <a href> (also intercepts target=_blank/_top by neutralizing target)
  document.addEventListener("click",function(e){
    var a=e.target.closest&&e.target.closest("a"); if(!a) return;
    var href=a.getAttribute("href"); if(!isProxyable(href)) return;
    e.preventDefault(); e.stopPropagation();
    go(abs(href));
  },true);
  // 2) Form submit (GET only — POST is downgraded to GET via query string)
  document.addEventListener("submit",function(e){
    var f=e.target; if(!f||f.tagName!=="FORM") return;
    e.preventDefault(); e.stopPropagation();
    var action=f.getAttribute("action")||location.pathname;
    var params=new URLSearchParams(new FormData(f)).toString();
    var sep=action.indexOf("?")>=0?"&":"?";
    go(abs(action)+(params?sep+params:""));
  },true);
  // 3) window.location = "..." / location.href = "..." / location.assign / location.replace
  try{
    var navigateTo=function(u){ if(isProxyable(String(u))) go(abs(String(u))); };
    var locProto=Object.getPrototypeOf(window.location)||Location.prototype;
    try{
      var hrefDesc=Object.getOwnPropertyDescriptor(locProto,"href");
      if(hrefDesc&&hrefDesc.configurable){
        Object.defineProperty(window.location,"href",{
          configurable:true,
          get:function(){ return hrefDesc.get.call(window.location); },
          set:function(v){ navigateTo(v); }
        });
      }
    }catch(e){}
    var origAssign=window.location.assign && window.location.assign.bind(window.location);
    var origReplace=window.location.replace && window.location.replace.bind(window.location);
    try{ window.location.assign=function(u){ navigateTo(u); }; }catch(e){}
    try{ window.location.replace=function(u){ navigateTo(u); }; }catch(e){}
    window.location.__origAssign=origAssign;
    window.location.__origReplace=origReplace;
  }catch(e){}
  // 4) window.open → navigate in same iframe instead of opening popup
  try{ window.open=function(u){ if(u){ navigateTo(u); } return null; }; }catch(e){}
  // 5) history.pushState / replaceState (SPA-style menus)
  try{
    var _ps=history.pushState; history.pushState=function(s,t,u){ if(u){ navigateTo(u); return; } return _ps.apply(history,arguments); };
    var _rs=history.replaceState; history.replaceState=function(s,t,u){ if(u){ navigateTo(u); return; } return _rs.apply(history,arguments); };
  }catch(e){}
  // 6) Neutralize target="_blank|_top|_parent" on links so clicks are caught above
  try{
    document.querySelectorAll("a[target]").forEach(function(a){ a.removeAttribute("target"); });
    new MutationObserver(function(muts){
      muts.forEach(function(m){
        m.addedNodes&&m.addedNodes.forEach(function(n){
          if(n.nodeType===1){
            if(n.tagName==="A"&&n.hasAttribute("target")) n.removeAttribute("target");
            n.querySelectorAll&&n.querySelectorAll("a[target]").forEach(function(a){ a.removeAttribute("target"); });
          }
        });
      });
    }).observe(document.documentElement,{childList:true,subtree:true});
  }catch(e){}
  // v4.9.4: route fetch + XHR through parent so they hit the proxy tunnel
  var _f=window.fetch; window.fetch=function(input,init){
    try{
      var u=typeof input==="string"?input:(input&&input.url)||"";
      if(isProxyable(u)){
        return new Promise(function(resolve){
          var rid="x"+Math.random().toString(36).slice(2);
          function onMsg(ev){ if(ev.data&&ev.data.__pwp==="xhr"&&ev.data.rid===rid){ window.removeEventListener("message",onMsg); resolve(new Response(ev.data.body||"",{status:ev.data.status||200,headers:ev.data.headers||{}})); } }
          window.addEventListener("message",onMsg);
          parent.postMessage({__pwp:"xhr",rid:rid,path:abs(u),method:(init&&init.method)||"GET"},"*");
        });
      }
    }catch(e){}
    return _f.apply(this,arguments);
  };
})();</script>`;
        if (/<head[^>]*>/i.test(body)) {
          body = body.replace(/<head[^>]*>/i, (m) => m + baseHref + inject);
        } else if (/<html[^>]*>/i.test(body)) {
          body = body.replace(/<html[^>]*>/i, (m) => m + "<head>" + baseHref + inject + "</head>");
        } else {
          body = baseHref + inject + body;
        }
        const doc = frame.contentDocument;
        doc.open(); doc.write(body); doc.close();
        setStatus({ text: "HTTP " + httpStatus, cls: "ok" });
      } else {
        const safe = String(body)
          .replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string))
          .slice(0, 5000);
        const doc = frame.contentDocument;
        doc.open();
        doc.write(
          `<pre style="margin:0;padding:12px;font:12px ui-monospace,monospace;white-space:pre-wrap">${safe}</pre>`,
        );
        doc.close();
        setStatus({ text: `HTTP ${httpStatus} ${ct}`, cls: "ok" });
      }
    } catch (e: any) {
      const msg = e?.message || String(e);
      setStatus({ text: `error ${p}: ${msg}`, cls: "err" });
      log(`ERR ${p} → ${msg}`);
      const frame = frameRef.current;
      if (frame?.contentDocument) {
        const safeMsg = msg.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
        const safePath = p.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
        frame.contentDocument.open();
        frame.contentDocument.write(
          `<div style="font:13px system-ui;padding:24px;color:#7f1d1d;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;margin:20px">
            <strong>Errore proxy</strong><br>
            <code style="font:12px ui-monospace,monospace">${safePath}</code><br>
            ${safeMsg}
          </div>`,
        );
        frame.contentDocument.close();
      }
    }
  }

  useEffect(() => {
    if (!token) {
      setStatus({ text: "missing token", cls: "err" });
      return;
    }
    // v5.1.0: embed mode — child frame delegates all requests to parent via postMessage
    // (the WS token is already in use by the parent; only one client per token allowed)
    if (embed) {
      bootstrappedRef.current = true;
      modeRef.current = "ws";
      pairedRef.current = true;
      setStatus({ text: "embedded", cls: "ok" });

      // Override request() to bounce through parent
      const requestViaParent = (p: string) => new Promise<any>((resolve, reject) => {
        const rid = uuid();
        const onResp = (ev: MessageEvent) => {
          const d: any = ev.data;
          if (d && d.__pwp === "embed_resp" && d.rid === rid) {
            window.removeEventListener("message", onResp);
            if (d.error) reject(new Error(d.error));
            else resolve(d.payload);
          }
        };
        window.addEventListener("message", onResp);
        window.parent.postMessage({ __pwp: "embed_req", rid, path: p }, "*");
        setTimeout(() => {
          window.removeEventListener("message", onResp);
          reject(new Error("embed timeout"));
        }, 30000);
      });
      // Monkey-patch the module-level requests to use parent
      pendingRef.current = new Map();
      (window as any).__pwpEmbedRequest = requestViaParent;

      // Re-define request behavior by replacing requestViaWs reference is tricky in closure;
      // simpler: directly trigger navigate using requestViaParent through a side-channel.
      const navEmbed = async (p: string) => {
        if (!p.startsWith("/")) p = "/" + p;
        setPath(p);
        try {
          const res = await requestViaParent(p);
          finalPathRef.current = res?.final_path || p;
          // Reuse the same render pipeline via fake event
          const frame = frameRef.current;
          if (!frame?.contentDocument) return;
          let body: string = res.body || "";
          const b64: string | undefined = res.body_base64 || res.bodyBase64;
          if (b64) {
            try {
              const bin = atob(b64);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              body = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
            } catch { body = b64; }
          }
          const ct = String(res?.headers?.["content-type"] || "text/html").toLowerCase();
          if (ct.includes("text/html")) {
            body = body
              .replace(/<base\s[^>]*>/gi, "")
              .replace(/<meta[^>]+http-equiv=["']?(X-Frame-Options|Content-Security-Policy)["']?[^>]*>/gi, "");
            const finalPath = finalPathRef.current;
            body = await inlineResources(body, finalPath);
            body = body.replace(/<(frame|iframe)\b([^>]*?)\ssrc=["']([^"']+)["']([^>]*)>/gi,
              (_m, tag: string, pre: string, src: string, post: string) => {
                if (!src || src.startsWith("data:") || src.startsWith("about:") || src.startsWith("javascript:")) {
                  return `<${tag}${pre} src="${src}"${post}>`;
                }
                const devicePath = resolveUrl(src, finalPath);
                return `<${tag}${pre} src="${buildInternalProxyUrl(devicePath)}"${post}>`;
              },
            );
            const baseHref = `<base href="${(finalPath || "/").replace(/"/g, "&quot;")}">`;
            const doc = frame.contentDocument;
            doc.open(); doc.write(baseHref + body); doc.close();
            setStatus({ text: "HTTP " + (res.status || 200), cls: "ok" });
          }
        } catch (e: any) {
          setStatus({ text: "embed error: " + e.message, cls: "err" });
        }
      };
      void navEmbed(initialPath);
      return;
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
    const wsUrl = `${supabaseUrl.replace(/^https?:/, "wss:")}/functions/v1/agent-ws-bridge?token=${token}&role=client&mode=http`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    pairedRef.current = false;
    bootstrappedRef.current = false;
    modeRef.current = "ws";
    pollSessionRef.current = null;

    ws.onopen = () => {
      connectedRef.current = true;
      setStatus({ text: "waiting for agent…", cls: "" });
      log("WS open");
      fallbackTimerRef.current = window.setTimeout(() => {
        if (!pairedRef.current) {
          modeRef.current = "poll";
          log("fallback to backend proxy");
          try { ws.close(); } catch {}
          bootstrapNavigation();
        }
      }, 12000);
    };
    ws.onclose = () => {
      connectedRef.current = false;
      pairedRef.current = false;
      // v5.1.0: don't downgrade to "disconnected" during normal frame loads
      // (frames open siblings; the parent WS may briefly close on tab focus changes)
      if (modeRef.current !== "poll" && !bootstrappedRef.current) {
        setStatus({ text: "disconnected", cls: "err" });
      } else if (modeRef.current !== "poll") {
        setStatus({ text: "reconnecting…", cls: "" });
      }
      log("WS close");
    };
    ws.onerror = () => log("WS error");
    ws.onmessage = (ev) => {
      let msg: any;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.type === "peer_connected") {
        if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
        modeRef.current = "ws";
        pairedRef.current = true;
        bootstrapNavigation();
        return;
      }
      if (msg.type === "peer_disconnected") {
        pairedRef.current = false;
        bootstrappedRef.current = false;
        log("agent left");
        setStatus({ text: "agent offline", cls: "err" });
        return;
      }
      const rid = msg.request_id || msg.req_id;
      if (msg.type === "http_response" && rid && pendingRef.current.has(rid)) {
        const cb = pendingRef.current.get(rid)!;
        pendingRef.current.delete(rid);
        cb(msg);
      }
    };

    const onMsg = async (e: MessageEvent) => {
      if (e.data && (e.data as any).__pwp === "nav") void navigate((e.data as any).path);
      // v5.1.0: nested frame in embed mode requested an HTTP fetch — proxy it
      if (e.data && (e.data as any).__pwp === "embed_req") {
        const { rid, path: subPath } = e.data as any;
        try {
          const res: any = await request(subPath);
          (e.source as Window | null)?.postMessage(
            { __pwp: "embed_resp", rid, payload: res },
            "*",
          );
        } catch (err: any) {
          (e.source as Window | null)?.postMessage(
            { __pwp: "embed_resp", rid, error: err?.message || String(err) },
            "*",
          );
        }
      }
      // v5.0.1: handle XHR/fetch proxying from injected script
      if (e.data && (e.data as any).__pwp === "xhr") {
        const { rid, path: xhrPath, method } = e.data as any;
        try {
          const res: any = await request(xhrPath);
          const frame = frameRef.current;
          frame?.contentWindow?.postMessage({
            __pwp: "xhr", rid,
            status: res.status || 200,
            body: res.body || "",
            headers: res.headers || {},
          }, "*");
        } catch (err: any) {
          const frame = frameRef.current;
          frame?.contentWindow?.postMessage({
            __pwp: "xhr", rid, status: 500, body: err.message, headers: {},
          }, "*");
        }
      }
    };
    window.addEventListener("message", onMsg);
    return () => {
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
      window.removeEventListener("message", onMsg);
      pendingRef.current.clear();
      try { ws.close(); } catch {}
    };
  }, [token]);

  return (
    <div className="fixed inset-0 flex flex-col bg-background text-foreground">
      {!embed && (
      <div className="flex items-center gap-2 px-3 py-2 border-b bg-card text-sm">
        <span
          className={`text-[11px] px-2 py-0.5 rounded ${
            status.cls === "ok"
              ? "bg-green-700 text-white"
              : status.cls === "err"
              ? "bg-red-800 text-white"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {status.text}
        </span>
        <input
          className="flex-1 px-2 py-1 rounded border bg-background font-mono text-xs"
          value={path}
          onChange={(e) => setPath(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void navigate(path); }}
          spellCheck={false}
        />
        <button className="px-3 py-1 rounded bg-primary text-primary-foreground text-xs" onClick={() => void navigate(path)}>
          Vai
        </button>
        <button
          className="px-2 py-1 rounded bg-muted text-xs"
          onClick={() => {
            historyRef.current.pop();
            const prev = historyRef.current.pop() || "/";
            void navigate(prev);
          }}
          title="Indietro"
        >
          ←
        </button>
        <button className="px-2 py-1 rounded bg-muted text-xs" onClick={() => setShowLog((s) => !s)} title="Toggle log">
          ⓵
        </button>
        <span className="text-[11px] text-muted-foreground font-mono truncate max-w-[260px]">{target}</span>
      </div>
      )}
      <div className="flex-1 relative bg-white">
        <iframe
          ref={frameRef}
          title="Printer device"
          className="absolute inset-0 w-full h-full border-0 bg-white"
          sandbox="allow-same-origin allow-scripts allow-forms"
        />
      </div>
      {showLog && (
        <div className="fixed bottom-0 right-0 max-w-sm max-h-32 overflow-auto text-[11px] font-mono text-muted-foreground bg-black/70 p-2 rounded-tl">
          {logs.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      )}
    </div>
  );
}
