import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SearchParams {
  brand?: string;
  model?: string;
  category?: string;
  sku?: string;
  ean?: string;
  name?: string;
  productId?: string;
}

interface ImageCandidate {
  url: string;
  score: number;
  source: string;
}

// Validate image URL is accessible and is actually an image
async function validateImageUrl(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: 'HEAD' });
    const contentType = response.headers.get('content-type') || '';
    return response.ok && contentType.startsWith('image/');
  } catch {
    return false;
  }
}

// Score an image URL based on relevance
function scoreImageUrl(url: string, params: SearchParams): number {
  const urlLower = url.toLowerCase();
  let score = 0;

  // Prefer product-related paths
  if (urlLower.includes('product')) score += 20;
  if (urlLower.includes('image') || urlLower.includes('img')) score += 10;
  if (urlLower.includes('main') || urlLower.includes('primary')) score += 15;
  if (urlLower.includes('large') || urlLower.includes('big') || urlLower.includes('hd')) score += 10;

  // Penalize icons, logos, thumbnails
  if (urlLower.includes('logo')) score -= 50;
  if (urlLower.includes('icon')) score -= 50;
  if (urlLower.includes('thumb')) score -= 20;
  if (urlLower.includes('small') || urlLower.includes('mini')) score -= 15;
  if (urlLower.includes('banner') || urlLower.includes('ad')) score -= 30;

  // Boost if contains product identifiers
  if (params.sku && urlLower.includes(params.sku.toLowerCase())) score += 40;
  if (params.ean && urlLower.includes(params.ean)) score += 50;
  if (params.model && urlLower.includes(params.model.toLowerCase())) score += 30;
  if (params.brand && urlLower.includes(params.brand.toLowerCase())) score += 20;

  // Prefer common e-commerce domains
  const trustedDomains = ['amazon', 'ebay', 'mediaworld', 'unieuro', 'eprice', 'staples', 'viking', 'buffetti', 'lyreco'];
  for (const domain of trustedDomains) {
    if (urlLower.includes(domain)) {
      score += 25;
      break;
    }
  }

  // Prefer high-quality formats
  if (urlLower.endsWith('.png')) score += 5;
  if (urlLower.endsWith('.jpg') || urlLower.endsWith('.jpeg')) score += 3;
  if (urlLower.endsWith('.webp')) score += 4;

  return score;
}

// Extract image URLs from various data sources
function extractImageUrls(data: any, params: SearchParams): ImageCandidate[] {
  const candidates: ImageCandidate[] = [];
  const seenUrls = new Set<string>();

  const addCandidate = (url: string, source: string) => {
    if (!url || seenUrls.has(url)) return;
    if (!/^https?:\/\/.+\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(url)) return;
    seenUrls.add(url);
    candidates.push({ url, score: scoreImageUrl(url, params), source });
  };

  // From search results
  const results = data.data || data || [];
  for (const result of Array.isArray(results) ? results : []) {
    // OG Image (usually good quality)
    if (result.metadata?.ogImage) {
      addCandidate(result.metadata.ogImage, 'og_image');
    }

    // Extract from markdown
    if (result.markdown) {
      const imgMatches = result.markdown.matchAll(/!\[.*?\]\((https?:\/\/[^\s\)]+\.(jpg|jpeg|png|webp|gif)[^\s\)]*)/gi);
      for (const match of imgMatches) {
        addCandidate(match[1], 'markdown');
      }
    }

    // From links array
    if (result.links) {
      for (const link of result.links) {
        addCandidate(link, 'link');
      }
    }

    // From HTML img tags
    if (result.html) {
      const srcMatches = result.html.matchAll(/src=["'](https?:\/\/[^"']+\.(jpg|jpeg|png|webp|gif)[^"']*)/gi);
      for (const match of srcMatches) {
        addCandidate(match[1], 'html_src');
      }
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}

// Build optimized search queries
function buildSearchQueries(params: SearchParams): string[] {
  const queries: string[] = [];
  const { brand, model, sku, ean, name, category } = params;

  // Strategy 1: EAN (most specific)
  if (ean && ean.length >= 8) {
    queries.push(`"${ean}" product image`);
  }

  // Strategy 2: SKU with brand
  if (sku) {
    queries.push(`${brand || ''} ${sku} product image`.trim());
  }

  // Strategy 3: Brand + Model (very specific)
  if (brand && model) {
    queries.push(`${brand} ${model} product image`);
  }

  // Strategy 4: Full product name
  if (name && name.length > 5) {
    // Clean name and take first meaningful words
    const cleanName = name.replace(/[^\w\s]/g, ' ').split(/\s+/).slice(0, 6).join(' ');
    queries.push(`${cleanName} product image`);
  }

  // Strategy 5: Brand + Name keywords
  if (brand && name) {
    const keywords = name.split(/\s+/).filter(w => w.length > 3).slice(0, 3).join(' ');
    queries.push(`${brand} ${keywords} product`);
  }

  // Add category context to each query
  const categoryContext = getCategoryContext(category);
  
  return queries.map(q => `${q} ${categoryContext}`.trim());
}

function getCategoryContext(category?: string): string {
  switch (category) {
    case 'stampante':
    case 'toner_cartucce':
      return 'stampante printer';
    case 'computer':
    case 'tecnologia':
      return 'computer notebook';
    case 'server_networking':
      return 'server networking';
    case 'software':
      return 'software box';
    case 'arredamento_complementi':
    case 'arredamento_ufficio':
      return 'ufficio office furniture';
    case 'carta':
    case 'cancelleria':
      return 'cancelleria office supplies';
    default:
      return '';
  }
}

async function searchWithFirecrawl(query: string, apiKey: string): Promise<any> {
  console.log(`[SEARCH] Query: ${query}`);
  
  const response = await fetch('https://api.firecrawl.dev/v1/search', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      limit: 5,
      scrapeOptions: {
        formats: ['markdown', 'links'],
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[SEARCH] Error: ${errorText}`);
    return null;
  }

  return response.json();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const params: SearchParams = await req.json();
    const { brand, model, category, sku, ean, name, productId } = params;

    console.log('[IMAGE-SEARCH] Starting search for product:', { ean, sku, brand, model, productId });

    // Validate we have at least some search criteria
    if (!ean && !sku && !brand && !name) {
      return new Response(
        JSON.stringify({ success: false, error: 'At least one search parameter is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = Deno.env.get('FIRECRAWL_API_KEY');
    if (!apiKey) {
      console.error('[IMAGE-SEARCH] FIRECRAWL_API_KEY not configured');
      return new Response(
        JSON.stringify({ success: false, error: 'Search connector not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build search queries with priority ordering
    const searchQueries = buildSearchQueries(params);
    console.log('[IMAGE-SEARCH] Generated queries:', searchQueries);

    let bestImage: ImageCandidate | null = null;
    let allCandidates: ImageCandidate[] = [];

    // Try each search strategy until we find a good image
    for (const query of searchQueries) {
      if (bestImage && bestImage.score > 50) {
        console.log('[IMAGE-SEARCH] Found good image, stopping search');
        break;
      }

      const data = await searchWithFirecrawl(query, apiKey);
      if (!data) continue;

      const candidates = extractImageUrls(data, params);
      allCandidates = [...allCandidates, ...candidates];

      // Get best candidate from this query
      for (const candidate of candidates) {
        if (!bestImage || candidate.score > bestImage.score) {
          // Validate URL is accessible
          const isValid = await validateImageUrl(candidate.url);
          if (isValid) {
            bestImage = candidate;
            console.log(`[IMAGE-SEARCH] New best image (score ${candidate.score}): ${candidate.url}`);
          }
        }
      }
    }

    // If no image found via search, try direct product page scraping
    if (!bestImage && (brand || sku)) {
      console.log('[IMAGE-SEARCH] Trying direct e-commerce scrape...');
      
      // Try known e-commerce URLs
      const directUrls = [];
      if (ean) {
        directUrls.push(`https://www.amazon.it/s?k=${ean}`);
      }
      if (sku && brand) {
        directUrls.push(`https://www.google.com/search?q=${encodeURIComponent(`${brand} ${sku} product image`)}&tbm=isch`);
      }

      for (const url of directUrls.slice(0, 1)) {
        try {
          const scrapeResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              url,
              formats: ['links'],
              onlyMainContent: true,
            }),
          });

          const scrapeData = await scrapeResponse.json();
          if (scrapeData.success) {
            const candidates = extractImageUrls(scrapeData, params);
            for (const candidate of candidates) {
              if (!bestImage || candidate.score > bestImage.score) {
                const isValid = await validateImageUrl(candidate.url);
                if (isValid) {
                  bestImage = candidate;
                }
              }
            }
          }
        } catch (e) {
          console.error('[IMAGE-SEARCH] Direct scrape error:', e);
        }
      }
    }

    // Save to database if we found an image and have productId
    if (bestImage && productId) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        await supabase
          .from('products')
          .update({ image_url: bestImage.url })
          .eq('id', productId);
        
        console.log('[IMAGE-SEARCH] Saved image to product:', productId);
      } catch (e) {
        console.error('[IMAGE-SEARCH] Error saving to DB:', e);
      }
    }

    // Return result
    if (bestImage) {
      console.log(`[IMAGE-SEARCH] Success! Best image: ${bestImage.url} (score: ${bestImage.score}, source: ${bestImage.source})`);
      return new Response(
        JSON.stringify({
          success: true,
          imageUrl: bestImage.url,
          score: bestImage.score,
          source: bestImage.source,
          candidatesFound: allCandidates.length,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // No image found
    console.log('[IMAGE-SEARCH] No suitable image found');
    return new Response(
      JSON.stringify({
        success: false,
        error: 'No suitable image found',
        candidatesFound: allCandidates.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[IMAGE-SEARCH] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to search';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
