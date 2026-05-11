// Espone configurazione publishable di Jarvis (Picovoice access key)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const picovoiceKey = Deno.env.get("PICOVOICE_ACCESS_KEY") ?? "";

  return new Response(
    JSON.stringify({
      picovoice_access_key: picovoiceKey,
      wake_word_keyword: "jarvis",
      tts_voice_id: "XrExE9yKIg1WjnnlVkGX", // Matilda (multilingue)
    }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});
