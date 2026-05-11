import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { model } = await req.json();

    if (!model || typeof model !== "string") {
      return new Response(
        JSON.stringify({ success: false, error: "Model name is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      console.error("OPENAI_API_KEY not configured");
      return new Response(
        JSON.stringify({ success: false, error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Looking up brand for model:", model);

    const prompt = `Identify the manufacturer/brand for this product model: "${model}"

Rules:
- Return ONLY the brand name, nothing else
- Use the official brand name (e.g., "HP" not "Hewlett-Packard", "EPSON" not "Seiko Epson")
- If it's a printer/MFP, likely brands: HP, EPSON, CANON, BROTHER, KYOCERA, KONICA MINOLTA, RICOH, XEROX, LEXMARK, SHARP, OKI, TOSHIBA
- If it's a computer, likely brands: DELL, LENOVO, HP, ASUS, ACER, APPLE, MSI, YASHI
- Return the brand name in UPPERCASE
- If you cannot determine the brand with confidence, return "UNKNOWN"

Examples:
- "WF-C869R" → "EPSON"
- "LaserJet Pro M404" → "HP"
- "PIONEER S AIO I5-12400" → "YASHI"
- "TASKalfa 3253ci" → "KYOCERA"
- "imageRUNNER ADVANCE" → "CANON"`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: "You are a product identification expert. Return only the brand name, nothing else." },
          { role: "user", content: prompt },
        ],
        max_tokens: 50,
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ success: false, error: "Rate limit exceeded, try again later" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      return new Response(
        JSON.stringify({ success: false, error: "AI service error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const brandResult = data.choices?.[0]?.message?.content?.trim()?.toUpperCase() || "UNKNOWN";
    
    // Clean up the result
    const brand = brandResult
      .replace(/[^A-Z0-9\s-]/g, "")
      .trim()
      .split("\n")[0] // Take only first line
      .trim();

    console.log("Brand lookup result:", model, "→", brand);

    return new Response(
      JSON.stringify({ 
        success: true, 
        brand: brand === "UNKNOWN" ? null : brand,
        model: model,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in brand lookup:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Failed to lookup brand" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
