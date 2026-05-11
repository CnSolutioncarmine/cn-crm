import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { agent_id, broker_url, broker_port, username, password, use_tls } = await req.json();

    if (!broker_url) {
      return new Response(
        JSON.stringify({ success: false, error: "broker_url is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // TCP connection test to the broker
    const port = broker_port || (use_tls !== false ? 8883 : 1883);
    const start = Date.now();
    const protocol = use_tls !== false ? "https" : "http";

    // Deno doesn't have a native MQTT client, so we do a TCP connect test
    // and validate the broker is reachable
    try {
      const conn = await Deno.connect({
        hostname: broker_url,
        port: port,
        transport: "tcp",
      });
      const latency = Date.now() - start;
      conn.close();

      return new Response(
        JSON.stringify({
          success: true,
          latency_ms: latency,
          url: `${use_tls !== false ? "mqtts" : "mqtt"}://${broker_url}:${port}`,
          message: `Broker raggiungibile in ${latency}ms`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } catch (connErr) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `Impossibile raggiungere ${broker_url}:${port} — ${connErr.message}`,
          url: `${use_tls !== false ? "mqtts" : "mqtt"}://${broker_url}:${port}`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
