import { supabase } from "@/integrations/supabase/client";
import { 
  normalizeBrand, 
  normalizeForComparison, 
  extractBrandFromModel,
  findMatchingBrand 
} from "./brand-model-normalizer";

// Cache for brand lookups to avoid repeated API calls
const brandCache = new Map<string, string | null>();

/**
 * Look up brand for a model, using:
 * 1. Local extraction from model name
 * 2. Database catalog lookup
 * 3. AI-powered web search (if not found)
 */
export async function lookupBrand(
  model: string, 
  catalogBrands: string[] = []
): Promise<string | null> {
  if (!model) return null;
  
  const normalizedModel = normalizeForComparison(model);
  
  // Check cache first
  if (brandCache.has(normalizedModel)) {
    return brandCache.get(normalizedModel) ?? null;
  }
  
  // Try to extract brand from model string
  const extracted = extractBrandFromModel(model);
  if (extracted.brand) {
    brandCache.set(normalizedModel, extracted.brand);
    return extracted.brand;
  }
  
  // Check if model contains a known brand
  const matchingBrand = findMatchingBrand(model.split(/\s+/)[0], catalogBrands);
  if (matchingBrand) {
    const normalized = normalizeBrand(matchingBrand);
    brandCache.set(normalizedModel, normalized);
    return normalized;
  }
  
  // Fallback: AI lookup
  try {
    const { data, error } = await supabase.functions.invoke("lookup-brand", {
      body: { model },
    });
    
    if (error) {
      console.error("Brand lookup error:", error);
      brandCache.set(normalizedModel, null);
      return null;
    }
    
    if (data?.success && data?.brand) {
      const brand = normalizeBrand(data.brand);
      brandCache.set(normalizedModel, brand);
      return brand;
    }
  } catch (err) {
    console.error("Brand lookup failed:", err);
  }
  
  brandCache.set(normalizedModel, null);
  return null;
}

/**
 * Batch lookup brands for multiple models
 */
export async function lookupBrandsForModels(
  models: string[],
  catalogBrands: string[] = []
): Promise<Map<string, string | null>> {
  const results = new Map<string, string | null>();
  
  // First pass: extract brands locally
  const needsLookup: string[] = [];
  
  for (const model of models) {
    const extracted = extractBrandFromModel(model);
    if (extracted.brand) {
      results.set(model, extracted.brand);
    } else {
      const matchingBrand = findMatchingBrand(model.split(/\s+/)[0], catalogBrands);
      if (matchingBrand) {
        results.set(model, normalizeBrand(matchingBrand));
      } else {
        needsLookup.push(model);
      }
    }
  }
  
  // Second pass: AI lookup for unknown models (limited concurrency)
  const BATCH_SIZE = 3;
  for (let i = 0; i < needsLookup.length; i += BATCH_SIZE) {
    const batch = needsLookup.slice(i, i + BATCH_SIZE);
    const lookups = await Promise.allSettled(
      batch.map(model => lookupBrand(model, catalogBrands))
    );
    
    lookups.forEach((result, idx) => {
      const model = batch[idx];
      if (result.status === "fulfilled") {
        results.set(model, result.value);
      } else {
        results.set(model, null);
      }
    });
  }
  
  return results;
}

/**
 * Clear the brand cache (useful after importing new data)
 */
export function clearBrandCache(): void {
  brandCache.clear();
}
