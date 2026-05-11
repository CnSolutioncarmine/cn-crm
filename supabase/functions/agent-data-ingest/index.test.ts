import "https://deno.land/std@0.224.0/dotenv/load.ts";
import { assertEquals, assertExists } from "https://deno.land/std@0.224.0/assert/mod.ts";

const SUPABASE_URL = Deno.env.get("VITE_SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;
const BASE_URL = `${SUPABASE_URL}/functions/v1/agent-data-ingest`;

const AGENT_ID = "f9e687d2-3e68-4e31-b6d3-7007e0f55d47";
const HMAC_SECRET = "a9cb4c0dfbfd6c0fe9cee295cf1e27a08e9b059c249e7723250119fa7abf3c84";

async function hmacSign(payload: string, timestamp: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(HMAC_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${payload}:${timestamp}`)
  );
  return Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function signedPost(endpoint: string, body: Record<string, unknown>) {
  const bodyStr = JSON.stringify(body);
  const timestamp = Date.now().toString();
  const signature = await hmacSign(bodyStr, timestamp);

  const res = await fetch(`${BASE_URL}/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": SUPABASE_ANON_KEY,
      "X-Agent-Signature": signature,
      "X-Agent-Timestamp": timestamp,
      "X-Agent-Hmac-Register": HMAC_SECRET,
    },
    body: bodyStr,
  });
  const data = await res.json();
  return { status: res.status, data };
}

Deno.test("readings-agent: should accept valid readings and save history", async () => {
  const testSerial = `TEST-${Date.now()}`;
  const { status, data } = await signedPost("readings-agent", {
    agent_id: AGENT_ID,
    readings: [
      {
        serial_number: testSerial,
        ip_address: "192.168.99.99",
        brand: "TestBrand",
        model: "TestModel",
        toner_black: 75,
        toner_cyan: 60,
        toner_magenta: 50,
        toner_yellow: 40,
        counter_mono: 5000,
        counter_color: 1200,
        status: "online",
        data_source: "cn_agent",
      },
    ],
  });

  console.log("readings-agent response:", JSON.stringify(data));
  assertEquals(status, 200);
  assertEquals(data.success, true);
  assertEquals(data.upserted, 1);
});

Deno.test("readings-agent: should reject without HMAC", async () => {
  const body = JSON.stringify({ agent_id: AGENT_ID, readings: [] });
  const res = await fetch(`${BASE_URL}/readings-agent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "apikey": SUPABASE_ANON_KEY },
    body,
  });
  const data = await res.json();
  assertEquals(res.status, 403);
  console.log("No HMAC response:", JSON.stringify(data));
});

Deno.test("readings-agent: should reject invalid agent_id", async () => {
  const body = { agent_id: "00000000-0000-0000-0000-000000000000", readings: [] };
  const bodyStr = JSON.stringify(body);
  const timestamp = Date.now().toString();
  const signature = await hmacSign(bodyStr, timestamp);

  const res = await fetch(`${BASE_URL}/readings-agent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": SUPABASE_ANON_KEY,
      "X-Agent-Signature": signature,
      "X-Agent-Timestamp": timestamp,
    },
    body: bodyStr,
  });
  const data = await res.json();
  assertEquals(res.status, 403);
  console.log("Invalid agent response:", JSON.stringify(data));
});

Deno.test("scan-session: should save scan session", async () => {
  const sessionId = crypto.randomUUID();
  const { status, data } = await signedPost("scan-session", {
    agent_id: AGENT_ID,
    id: sessionId,
    scan_mode: "full",
    started_at: new Date(Date.now() - 60000).toISOString(),
    ended_at: new Date().toISOString(),
    subnets_scanned: ["192.168.1.0/24"],
    ips_attempted: 254,
    ips_responded: 3,
    printers_found: 3,
    snmp_timeouts: 10,
    http_errors: 0,
    duration_ms: 55000,
    status: "completed",
    config_version: "1.0",
  });

  console.log("scan-session response:", JSON.stringify(data));
  assertEquals(status, 200);
  assertEquals(data.success, true);
});

Deno.test("heartbeat-agent: should update heartbeat", async () => {
  const { status, data } = await signedPost("heartbeat-agent", {
    agent_id: AGENT_ID,
    hostname: "TEST-PC",
    os_info: "win32 10.0",
    agent_version: "4.1.0-test",
  });

  console.log("heartbeat response:", JSON.stringify(data));
  assertEquals(status, 200);
  assertEquals(data.success, true);
});
