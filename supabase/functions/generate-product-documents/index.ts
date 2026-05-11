import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { brand, model, category, type, productId } = await req.json();

    if (!model) {
      return new Response(
        JSON.stringify({ error: "Model is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    const FIRECRAWL_API_KEY = Deno.env.get("FIRECRAWL_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!OPENAI_API_KEY) {
      return new Response(
        JSON.stringify({ error: "OPENAI_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    if (type === "technical_specs") {
      // Generate technical specifications using AI
      const categoryDescriptions: Record<string, string> = {
        stampante: "stampante/multifunzione per ufficio",
        computer: "computer/notebook",
        server_networking: "server o dispositivo di rete",
        cancelleria: "materiale da ufficio",
        software: "software/licenza"
      };
      
      const prompt = `Genera una scheda tecnica dettagliata e professionale in italiano per il seguente prodotto:
Marca: ${brand || "Non specificata"}
Modello: ${model}
Categoria: ${categoryDescriptions[category] || category}

La scheda tecnica deve includere in formato strutturato:
- Caratteristiche principali
- Specifiche tecniche dettagliate (velocità, formati supportati, connettività, memoria, ecc.)
- Funzionalità avanzate
- Requisiti di sistema (se applicabile)
- Dimensioni e peso (stima se non noti)
- Consumi energetici (stima se non noti)

Formatta la risposta in modo chiaro con sezioni e sottosezioni. Usa il formato Markdown.`;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-5-mini",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 2000,
          temperature: 0.5,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("AI API error:", errorText);
        return new Response(
          JSON.stringify({ error: "Failed to generate technical specs" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const data = await response.json();
      const technicalSpecs = data.choices?.[0]?.message?.content?.trim() || "";

      // Update product with technical specs
      if (productId) {
        await supabase
          .from("products")
          .update({ technical_specs: technicalSpecs })
          .eq("id", productId);
      }

      return new Response(
        JSON.stringify({ success: true, content: technicalSpecs, type: "technical_specs" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } else if (type === "brochure") {
      // Search for brochure PDF using Firecrawl
      if (!FIRECRAWL_API_KEY) {
        return new Response(
          JSON.stringify({ error: "FIRECRAWL_API_KEY not configured" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const searchQuery = `${brand} ${model} brochure PDF datasheet filetype:pdf`;
      
      // Use Firecrawl search API
      const searchResponse = await fetch("https://api.firecrawl.dev/v1/search", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${FIRECRAWL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: searchQuery,
          limit: 5,
        }),
      });

      if (!searchResponse.ok) {
        const errorText = await searchResponse.text();
        console.error("Firecrawl search error:", errorText);
        return new Response(
          JSON.stringify({ error: "Failed to search for brochure" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const searchData = await searchResponse.json();
      console.log("Firecrawl search results:", JSON.stringify(searchData));

      // Find PDF link from results
      let pdfUrl = null;
      const results = searchData.data || searchData.results || [];
      
      for (const result of results) {
        const url = result.url || result.link || "";
        if (url.toLowerCase().endsWith(".pdf")) {
          pdfUrl = url;
          break;
        }
        // Check in content/snippet for PDF links
        const content = result.content || result.snippet || result.description || "";
        const pdfMatch = content.match(/https?:\/\/[^\s"'<>]+\.pdf/i);
        if (pdfMatch) {
          pdfUrl = pdfMatch[0];
          break;
        }
      }

      if (!pdfUrl) {
        // Try alternative search with manufacturer site
        const manufacturerSites: Record<string, string> = {
          "Konica Minolta": "site:konicaminolta.com",
          "Xerox": "site:xerox.com",
          "Ricoh": "site:ricoh.com",
          "Canon": "site:canon.com OR site:canon.it",
          "HP": "site:hp.com",
          "Kyocera": "site:kyoceradocumentsolutions.com",
          "Brother": "site:brother.com",
          "Epson": "site:epson.com",
          "Sharp": "site:sharp.com",
          "Toshiba": "site:toshibatec.com",
          "Lenovo": "site:lenovo.com",
          "Dell": "site:dell.com",
        };

        const siteFilter = manufacturerSites[brand || ""] || "";
        const altSearchQuery = `${brand} ${model} brochure PDF ${siteFilter}`;
        
        const altSearchResponse = await fetch("https://api.firecrawl.dev/v1/search", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${FIRECRAWL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: altSearchQuery,
            limit: 5,
          }),
        });

        if (altSearchResponse.ok) {
          const altSearchData = await altSearchResponse.json();
          const altResults = altSearchData.data || altSearchData.results || [];
          
          for (const result of altResults) {
            const url = result.url || result.link || "";
            if (url.toLowerCase().endsWith(".pdf")) {
              pdfUrl = url;
              break;
            }
          }
        }
      }

      if (!pdfUrl) {
        return new Response(
          JSON.stringify({ success: false, error: "Nessuna brochure PDF trovata per questo prodotto" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Download the PDF
      console.log("Downloading PDF from:", pdfUrl);
      const pdfResponse = await fetch(pdfUrl);
      
      if (!pdfResponse.ok) {
        return new Response(
          JSON.stringify({ success: false, error: "Impossibile scaricare la brochure" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const pdfBlob = await pdfResponse.blob();
      const pdfArrayBuffer = await pdfBlob.arrayBuffer();
      const pdfUint8Array = new Uint8Array(pdfArrayBuffer);

      // Upload to Supabase Storage
      const fileName = `brochures/${brand?.replace(/\s+/g, '_')}_${model?.replace(/\s+/g, '_')}_${Date.now()}.pdf`;
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("product-documents")
        .upload(fileName, pdfUint8Array, {
          contentType: "application/pdf",
          upsert: true,
        });

      if (uploadError) {
        console.error("Upload error:", uploadError);
        return new Response(
          JSON.stringify({ success: false, error: "Errore nel caricamento della brochure" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get public URL
      const { data: publicUrlData } = supabase.storage
        .from("product-documents")
        .getPublicUrl(fileName);

      const brochureUrl = publicUrlData.publicUrl;

      // Update product with brochure URL
      if (productId) {
        await supabase
          .from("products")
          .update({ brochure_url: brochureUrl })
          .eq("id", productId);
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          brochureUrl,
          originalUrl: pdfUrl,
          type: "brochure" 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid type. Use 'technical_specs' or 'brochure'" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
