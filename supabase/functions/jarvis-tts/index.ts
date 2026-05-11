// Jarvis TTS: testo -> MP3 via ElevenLabs
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("ELEVENLABS_API_KEY");
    if (!apiKey) {
      return json({ fallback: true, reason: "ELEVENLABS_API_KEY non configurata" });
    }

    const { text, voice_id } = await req.json();
    if (!text || typeof text !== "string") {
      return json({ error: "text richiesto" }, 400);
    }

    // Pulizia e prosodia naturale per voce JARVIS:
    // - rimuove markdown/emoji che la TTS pronuncerebbe male
    // - aggiunge micro-pause naturali dopo punteggiatura per cadenza umana
    const naturalize = (raw: string) => {
      let t = raw
        // rimuove markdown comune (** __ * _ ` #)
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/[*_`#>]+/g, "")
        // emoji e simboli decorativi
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
        // collassa spazi
        .replace(/[ \t]+/g, " ")
        // micro-pausa dopo virgola/punto e virgola/due punti
        .replace(/([,;:])\s+/g, "$1 ")
        // pausa media dopo punto/!/?  (l'ellissi crea respiro nella prosodia ElevenLabs)
        .replace(/([\.!?])\s+(?=[A-ZÀ-Ý"'(])/g, "$1… ")
        // normalizza più ellissi
        .replace(/\.{4,}/g, "…")
        .trim();
      return t;
    };
    const trimmed = naturalize(text).slice(0, 4500);
    // Voce JARVIS (Iron Man): Daniel — maschile britannica autorevole e calma
    const voice = voice_id || "onwK4e9ZLuTAKqWW03F9";

    const r = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          model_id: "eleven_multilingual_v2",
          // Voice settings calibrati per JARVIS:
          // - stability 0.42: composto ma con sottili variazioni umane (no robotico)
          // - similarity_boost 0.82: massima fedeltà al timbro Daniel
          // - style 0.32: tono raffinato/asciutto tipico di JARVIS, senza teatralità
          // - speed 1.02: cadenza leggermente sopra naturale = più sicuro/controllato
          voice_settings: {
            stability: 0.42,
            similarity_boost: 0.82,
            style: 0.32,
            use_speaker_boost: true,
            speed: 1.02,
          },
        }),
      }
    );

    if (!r.ok) {
      const err = await r.text();
      console.error("ElevenLabs TTS error:", r.status, err);
      return json({ fallback: true, reason: err, provider: "browser" });
    }

    const audio = await r.arrayBuffer();
    return new Response(audio, {
      headers: { ...corsHeaders, "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("jarvis-tts error", e);
    return json({ fallback: true, reason: e instanceof Error ? e.message : "Errore", provider: "browser" });
  }
});
