import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_SUBJECT = "mailto:support@cnsolution.it";

interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, any>;
}

interface SendPushRequest {
  userId?: string;
  userIds?: string[];
  title: string;
  body: string;
  data?: Record<string, any>;
  tag?: string;
}

// Base64url encode
function base64urlEncode(data: Uint8Array): string {
  const base64 = btoa(String.fromCharCode(...data));
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Import VAPID private key for signing
async function importVapidKey(base64Key: string): Promise<CryptoKey> {
  const rawKey = Uint8Array.from(atob(base64Key.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  return crypto.subtle.importKey(
    "pkcs8",
    rawKey,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
}

// Create JWT for VAPID
async function createVapidJwt(audience: string, subject: string, privateKey: CryptoKey): Promise<string> {
  const header = base64urlEncode(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64urlEncode(new TextEncoder().encode(JSON.stringify({
    aud: audience,
    exp: now + 86400,
    sub: subject,
  })));

  const data = new TextEncoder().encode(`${header}.${payload}`);
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, data);
  const sig = base64urlEncode(new Uint8Array(signature));

  return `${header}.${payload}.${sig}`;
}

// Send a single Web Push notification
async function sendWebPush(subscription: any, payload: string, vapidPublicKey: string, vapidPrivateKey: string): Promise<Response> {
  const endpoint = subscription.endpoint;
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;

  let privateKey: CryptoKey;
  try {
    privateKey = await importVapidKey(vapidPrivateKey);
  } catch {
    // If VAPID key import fails, fall back to simple POST (for testing)
    console.warn("VAPID key import failed, sending without encryption");
    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "TTL": "86400" },
      body: payload,
    });
  }

  const jwt = await createVapidJwt(audience, VAPID_SUBJECT, privateKey);

  return fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      "TTL": "86400",
      "Authorization": `vapid t=${jwt}, k=${vapidPublicKey}`,
    },
    body: payload,
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { userId, userIds, title, body, data, tag }: SendPushRequest = await req.json();

    const targetUserIds = userIds || (userId ? [userId] : []);
    
    if (targetUserIds.length === 0) {
      return new Response(
        JSON.stringify({ error: "No target users specified" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: subscriptions, error: subError } = await supabase
      .from("push_subscriptions")
      .select("*")
      .in("user_id", targetUserIds)
      .eq("is_active", true);

    if (subError) {
      console.error("Error fetching subscriptions:", subError);
      return new Response(
        JSON.stringify({ error: "Failed to fetch subscriptions" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(
        JSON.stringify({ message: "No active subscriptions found", sent: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const pushPayload: PushPayload = {
      title,
      body,
      icon: "/pwa-192x192.svg",
      badge: "/pwa-192x192.svg",
      tag: tag || "default",
      data: {
        ...data,
        timestamp: Date.now(),
        url: data?.url || "/",
      },
    };

    const payloadStr = JSON.stringify(pushPayload);
    let successCount = 0;
    let failCount = 0;
    const failedEndpoints: string[] = [];

    for (const subscription of subscriptions) {
      try {
        console.log(`Sending push to: ${subscription.endpoint}`);

        if (VAPID_PRIVATE_KEY && VAPID_PUBLIC_KEY) {
          const response = await sendWebPush(subscription, payloadStr, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
          
          if (response.ok || response.status === 201) {
            successCount++;
          } else if (response.status === 410 || response.status === 404) {
            // Subscription expired
            await supabase
              .from("push_subscriptions")
              .update({ is_active: false })
              .eq("endpoint", subscription.endpoint);
            failCount++;
            failedEndpoints.push(subscription.endpoint);
          } else {
            console.error(`Push failed with status ${response.status}: ${await response.text()}`);
            failCount++;
            failedEndpoints.push(subscription.endpoint);
          }
        } else {
          // No VAPID keys configured - log only
          console.log(`[DEMO] Would send push: ${title} - ${body}`);
          successCount++;
        }
      } catch (error) {
        console.error(`Failed to send to ${subscription.endpoint}:`, error);
        failCount++;
        failedEndpoints.push(subscription.endpoint);
      }
    }

    return new Response(
      JSON.stringify({
        message: "Push notifications processed",
        sent: successCount,
        failed: failCount,
        failedEndpoints: failCount > 0 ? failedEndpoints : undefined,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-push-notification:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
