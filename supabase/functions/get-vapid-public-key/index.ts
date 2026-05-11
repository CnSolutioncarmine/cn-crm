// Public endpoint that returns the VAPID public key used by the browser to
// subscribe to Web Push. The public key is not sensitive — only the private
// key (kept as a secret) must never leave the server.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve((req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY") || "";

  if (!publicKey) {
    return new Response(
      JSON.stringify({
        error: "VAPID_PUBLIC_KEY non configurata sul server",
        configured: false,
      }),
      {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  return new Response(
    JSON.stringify({ publicKey, configured: true }),
    {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
});