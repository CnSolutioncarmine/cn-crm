/**
 * agent-ws-bridge — v4.8.1 (cross-isolate)
 *
 * WebSocket bridge tra browser CRM e CN Agent, con relay tramite Supabase
 * Realtime broadcast channel per superare la limitazione che ogni Deno isolate
 * vede solo le proprie connessioni in-memory.
 *
 * Flusso:
 *   browser ──ws──> [isolate A] ──realtime broadcast──> [isolate B] ──ws──> agent
 *
 * Channel name: `wsbridge:<session_token>`. Ogni lato fa subscribe e pubblica
 * i messaggi in arrivo dal proprio socket. L'altro lato li riceve e li scrive
 * sul socket peer locale.
 *
 * Pairing roles:
 *   - role=client  → invia evento "from_client", ascolta "from_agent"
 *   - role=agent   → invia evento "from_agent",  ascolta "from_client"
 *
 * Identità agente:
 *   - explicit `?role=agent` o presenza di `agent_id` (header X-Agent-Id o query)
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const upgrade = req.headers.get("upgrade")?.toLowerCase();
  if (upgrade !== "websocket") {
    return new Response(JSON.stringify({ error: "WebSocket upgrade required" }), {
      status: 426,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const token = url.searchParams.get("token");
  const explicitRole = url.searchParams.get("role");
  const agentId = url.searchParams.get("agent_id") || req.headers.get("x-agent-id");
  const role: "agent" | "client" = (explicitRole as any) || (agentId ? "agent" : "client");

  if (!token) {
    return new Response("Missing token", { status: 400 });
  }

  const channelName = `wsbridge:${token}`;
  const sendEvent = role === "agent" ? "from_agent" : "from_client";
  const recvEvent = role === "agent" ? "from_client" : "from_agent";

  const { socket, response } = Deno.upgradeWebSocket(req);

  // Realtime client per il relay cross-isolate.
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 50 } },
  });

  const channel = supabase.channel(channelName, {
    config: { broadcast: { self: false, ack: false } },
  });

  let peerSeen = false;
  let presenceTimer: number | undefined;

  const startPresenceLoop = () => {
    // Re-broadcast presence_ping ogni 2s finché il peer non si è annunciato,
    // per evitare race condition cross-isolate (il peer potrebbe connettersi
    // dopo di noi su un altro isolate Deno).
    if (presenceTimer) return;
    presenceTimer = setInterval(() => {
      if (peerSeen) {
        if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = undefined; }
        return;
      }
      void broadcast("presence_ping", { from: role });
    }, 2000) as unknown as number;
    // Safety stop dopo 60s per non spammare all'infinito.
    setTimeout(() => {
      if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = undefined; }
    }, 60000);
  };

  const safeSend = (data: string) => {
    try {
      if (socket.readyState === WebSocket.OPEN) socket.send(data);
    } catch (err) {
      console.warn(`[agent-ws-bridge] local send failed: ${(err as Error).message}`);
    }
  };

  const broadcast = async (event: string, payload: unknown) => {
    try {
      await channel.send({ type: "broadcast", event, payload });
    } catch (err) {
      console.warn(`[agent-ws-bridge] broadcast failed: ${(err as Error).message}`);
    }
  };

  channel
    .on("broadcast", { event: recvEvent }, ({ payload }: any) => {
      // Messaggio dal peer (altro isolate) → inoltralo al socket locale.
      if (payload?.data !== undefined) safeSend(payload.data);
    })
    .on("broadcast", { event: "presence_ping" }, ({ payload }: any) => {
      // Annuncio dal peer: avvisa il socket locale e rispondi una sola volta.
      if (payload?.from && payload.from !== role) {
        if (!peerSeen) {
          peerSeen = true;
          safeSend(JSON.stringify({ type: "peer_connected", role: payload.from }));
          if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = undefined; }
        }
        // Rispondi così anche il peer arrivato per primo riceve l'annuncio.
        void broadcast("presence_ack", { from: role });
      }
    })
    .on("broadcast", { event: "presence_ack" }, ({ payload }: any) => {
      if (payload?.from && payload.from !== role && !peerSeen) {
        peerSeen = true;
        safeSend(JSON.stringify({ type: "peer_connected", role: payload.from }));
        if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = undefined; }
      }
    })
    .on("broadcast", { event: "presence_bye" }, ({ payload }: any) => {
      if (payload?.from && payload.from !== role) {
        peerSeen = false;
        safeSend(JSON.stringify({ type: "peer_disconnected", role: payload.from }));
        startPresenceLoop();
      }
    });

  socket.onopen = () => {
    console.log(
      `[agent-ws-bridge] ${role} connected token=${token} agent=${agentId ?? "-"}`,
    );
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        // Annuncio di presenza: il peer (se già connesso in altro isolate) risponderà.
        void broadcast("presence_ping", { from: role });
        startPresenceLoop();
      }
    });
  };

  socket.onmessage = (event) => {
    const data = typeof event.data === "string" ? event.data : "";
    if (!data) return;
    void broadcast(sendEvent, { data });
  };

  socket.onclose = () => {
    console.log(`[agent-ws-bridge] ${role} disconnected token=${token}`);
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = undefined; }
    void broadcast("presence_bye", { from: role });
    try { supabase.removeChannel(channel); } catch {}
  };

  socket.onerror = (err) => {
    console.warn(`[agent-ws-bridge] socket error ${role}:`, err);
  };

  return response;
});
