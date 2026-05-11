// Phase 4: Speech-to-text via OpenAI Whisper (per iOS/Safari dove Web Speech API non funziona)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    if (!OPENAI_API_KEY) {
      return new Response(JSON.stringify({ error: "OPENAI_API_KEY non configurata" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const ct = req.headers.get("content-type") || "";
    let audioBlob: Blob;
    let filename = "audio.webm";
    if (ct.includes("application/json")) {
      const { audio_base64, mime } = await req.json();
      if (!audio_base64) return new Response(JSON.stringify({ error: "audio_base64 mancante" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const bin = Uint8Array.from(atob(audio_base64), (c) => c.charCodeAt(0));
      audioBlob = new Blob([bin], { type: mime || "audio/webm" });
      filename = mime?.includes("mp4") ? "audio.mp4" : mime?.includes("wav") ? "audio.wav" : "audio.webm";
    } else {
      const form = await req.formData();
      const f = form.get("file");
      if (!(f instanceof File)) return new Response(JSON.stringify({ error: "file mancante" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      audioBlob = f;
      filename = f.name || filename;
    }

    const fd = new FormData();
    fd.append("file", audioBlob, filename);
    fd.append("model", "whisper-1");
    fd.append("language", "it");
    fd.append("response_format", "json");

    const r = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}` },
      body: fd,
    });
    if (!r.ok) {
      const txt = await r.text();
      return new Response(JSON.stringify({ error: `Whisper ${r.status}: ${txt.slice(0, 300)}` }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const j = await r.json();
    return new Response(JSON.stringify({ text: j.text || "" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "err" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});