import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const logStep = (step: string, details?: unknown) => {
  console.log(`[EAN-LOOKUP] ${step}${details ? ` - ${JSON.stringify(details)}` : ''}`);
};

// Pattern per estrarre EAN (13 o 8 cifre) dal testo
const EAN_PATTERNS = [
  /\b(\d{13})\b/g,        // EAN-13
  /\b(\d{8})\b/g,         // EAN-8
  /EAN[:\s]*(\d{13})/gi,  // "EAN: 1234567890123"
  /barcode[:\s]*(\d{13})/gi,
  /codice[:\s]+a[:\s]+barre[:\s]*[:\s]*(\d{13})/gi,
];

// Valida che sia un EAN valido (checksum)
function validateEAN(ean: string): boolean {
  if (ean.length !== 13 && ean.length !== 8) return false;
  
  const digits = ean.split('').map(Number);
  const checkDigit = digits.pop()!;
  
  let sum = 0;
  if (ean.length === 13) {
    // EAN-13 validation
    for (let i = 0; i < digits.length; i++) {
      sum += digits[i] * (i % 2 === 0 ? 1 : 3);
    }
  } else {
    // EAN-8 validation
    for (let i = 0; i < digits.length; i++) {
      sum += digits[i] * (i % 2 === 0 ? 3 : 1);
    }
  }
  
  const calculatedCheck = (10 - (sum % 10)) % 10;
  return calculatedCheck === checkDigit;
}

// Estrai EAN dal contenuto
function extractEANFromContent(content: string): string | null {
  const foundEANs: string[] = [];
  
  for (const pattern of EAN_PATTERNS) {
    const matches = content.matchAll(pattern);
    for (const match of matches) {
      const ean = match[1] || match[0];
      if (ean && validateEAN(ean)) {
        foundEANs.push(ean);
      }
    }
  }
  
  // Return the first valid EAN-13, or EAN-8 if no EAN-13 found
  const ean13 = foundEANs.find(e => e.length === 13);
  if (ean13) return ean13;
  
  const ean8 = foundEANs.find(e => e.length === 8);
  return ean8 || null;
}

interface Product {
  id: string;
  name: string;
  brand: string | null;
  model: string | null;
  sku: string | null;
}

async function searchEANForProduct(product: Product, firecrawlApiKey: string): Promise<string | null> {
  // Build search query - use product name + brand for best results
  let searchQuery = '';
  
  // Clean the product name - remove internal codes and clean up
  const cleanName = product.name
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  
  if (product.brand) {
    // Use brand + product name for more accurate results
    searchQuery = `${product.brand} ${cleanName} EAN barcode`;
  } else {
    // Fallback to just the product name
    searchQuery = `${cleanName} EAN codice a barre`;
  }

  logStep('Searching EAN', { productId: product.id, query: searchQuery });

  try {
    // Use Firecrawl search with scraping
    const response = await fetch('https://api.firecrawl.dev/v1/search', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${firecrawlApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: searchQuery,
        limit: 5,
        lang: 'it',
        country: 'it',
        scrapeOptions: {
          formats: ['markdown'],
          onlyMainContent: true,
        },
      }),
    });

    if (!response.ok) {
      logStep('Firecrawl search failed', { status: response.status });
      return null;
    }

    const data = await response.json();
    
    if (!data.success || !data.data || data.data.length === 0) {
      logStep('No search results', { productId: product.id });
      return null;
    }

    // Check each result for EAN codes
    for (const result of data.data) {
      const content = result.markdown || result.description || '';
      
      const ean = extractEANFromContent(content);
      if (ean) {
        logStep('Found EAN', { productId: product.id, ean, source: result.url });
        return ean;
      }
    }

    logStep('No EAN found in results', { productId: product.id });
    return null;
  } catch (error) {
    logStep('Search error', { productId: product.id, error: error instanceof Error ? error.message : 'Unknown' });
    return null;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const firecrawlApiKey = Deno.env.get('FIRECRAWL_API_KEY');
    if (!firecrawlApiKey) {
      throw new Error('FIRECRAWL_API_KEY not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json().catch(() => ({}));
    const { 
      company_id, 
      product_ids = [], 
      batch_size = 10,
      max_products = 50,
    } = body;

    logStep('Starting EAN lookup', { company_id, product_ids_count: product_ids.length, max_products });

    // Get products without EAN
    let query = supabase
      .from('products')
      .select('id, name, brand, model, sku')
      .is('ean', null)
      .eq('is_active', true);

    if (company_id) {
      query = query.eq('company_id', company_id);
    }

    if (product_ids.length > 0) {
      query = query.in('id', product_ids);
    }

    const { data: products, error: queryError } = await query.limit(max_products);

    if (queryError) {
      throw new Error(`Failed to fetch products: ${queryError.message}`);
    }

    if (!products || products.length === 0) {
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'No products without EAN found',
        stats: { processed: 0, found: 0 },
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    logStep('Found products without EAN', { count: products.length });

    let processed = 0;
    let found = 0;
    const results: { productId: string; ean: string | null }[] = [];

    // Process in batches to avoid rate limiting
    for (let i = 0; i < products.length; i += batch_size) {
      const batch = products.slice(i, i + batch_size);
      
      // Process batch with slight delay between requests
      for (const product of batch) {
        const ean = await searchEANForProduct(product, firecrawlApiKey);
        
        if (ean) {
          // Update product with found EAN
          const { error: updateError } = await supabase
            .from('products')
            .update({ ean })
            .eq('id', product.id);

          if (updateError) {
            logStep('Failed to update product', { productId: product.id, error: updateError.message });
          } else {
            found++;
            logStep('Updated product with EAN', { productId: product.id, ean });
          }
        }

        results.push({ productId: product.id, ean });
        processed++;

        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      logStep('Batch completed', { processed, found, remaining: products.length - processed });
    }

    return new Response(JSON.stringify({ 
      success: true, 
      stats: { processed, found, total: products.length },
      message: `EAN lookup completato: ${found} EAN trovati su ${processed} prodotti`,
      results,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logStep('Error', { error: errorMessage });
    return new Response(JSON.stringify({ success: false, error: errorMessage }), 
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
