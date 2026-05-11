/**
 * Brand/Model Normalizer Utility
 * 
 * Provides intelligent matching for brand and model names, handling:
 * - Case variations (EPSON vs Epson vs epson)
 * - Spacing/punctuation (WF-C869R vs WF C869R vs WFC869R)
 * - Common abbreviations and variants
 */

// Known brand aliases and variations
const BRAND_ALIASES: Record<string, string> = {
  // Printers/MFPs
  "hp": "HP",
  "hewlett-packard": "HP",
  "hewlett packard": "HP",
  "epson": "EPSON",
  "canon": "CANON",
  "brother": "BROTHER",
  "kyocera": "KYOCERA",
  "konica": "KONICA MINOLTA",
  "konica-minolta": "KONICA MINOLTA",
  "konica minolta": "KONICA MINOLTA",
  "minolta": "KONICA MINOLTA",
  "ricoh": "RICOH",
  "xerox": "XEROX",
  "samsung": "SAMSUNG",
  "lexmark": "LEXMARK",
  "oki": "OKI",
  "sharp": "SHARP",
  "toshiba": "TOSHIBA",
  "fujitsu": "FUJITSU",
  "panasonic": "PANASONIC",
  
  // Computers
  "dell": "DELL",
  "lenovo": "LENOVO",
  "asus": "ASUS",
  "acer": "ACER",
  "msi": "MSI",
  "apple": "APPLE",
  "microsoft": "MICROSOFT",
  "yashi": "YASHI",
  
  // Other equipment
  "apc": "APC",
  "cisco": "CISCO",
  "netgear": "NETGEAR",
  "synology": "SYNOLOGY",
  "qnap": "QNAP",
};

/**
 * Normalize a string for comparison by:
 * - Converting to lowercase
 * - Removing extra spaces, dashes, underscores
 * - Trimming whitespace
 */
export function normalizeForComparison(text: string): string {
  if (!text) return "";
  return text
    .toLowerCase()
    .replace(/[-_\s]+/g, "") // Remove dashes, underscores, spaces
    .replace(/[^\w]/g, "")   // Remove non-word characters
    .trim();
}

/**
 * Normalize a brand name to its canonical form
 */
export function normalizeBrand(brand: string): string {
  if (!brand) return "";
  
  const normalized = normalizeForComparison(brand);
  
  // Check for known aliases
  for (const [alias, canonical] of Object.entries(BRAND_ALIASES)) {
    if (normalizeForComparison(alias) === normalized) {
      return canonical;
    }
  }
  
  // If not found, return uppercase version
  return brand.toUpperCase().trim();
}

/**
 * Normalize a model name while preserving key identifiers
 */
export function normalizeModel(model: string): string {
  if (!model) return "";
  return model
    .toUpperCase()
    .replace(/\s+/g, " ")    // Normalize multiple spaces
    .replace(/[-_]/g, "-")   // Standardize separators
    .trim();
}

/**
 * Check if two brand names are equivalent
 */
export function brandsMatch(brand1: string, brand2: string): boolean {
  if (!brand1 || !brand2) return false;
  return normalizeBrand(brand1) === normalizeBrand(brand2);
}

/**
 * Check if two model names are equivalent (fuzzy match)
 */
export function modelsMatch(model1: string, model2: string): boolean {
  if (!model1 || !model2) return false;
  return normalizeForComparison(model1) === normalizeForComparison(model2);
}

/**
 * Extract brand from a full model string if present
 * e.g., "EPSON WF-C869R" -> { brand: "EPSON", model: "WF-C869R" }
 */
export function extractBrandFromModel(fullModel: string): { brand: string | null; model: string } {
  if (!fullModel) return { brand: null, model: "" };
  
  const parts = fullModel.trim().split(/\s+/);
  if (parts.length < 2) {
    return { brand: null, model: fullModel.trim() };
  }
  
  const firstWord = parts[0].toLowerCase().replace(/[-_]/g, "");
  
  // Check if first word is a known brand
  for (const [alias, canonical] of Object.entries(BRAND_ALIASES)) {
    if (normalizeForComparison(alias) === firstWord) {
      return {
        brand: canonical,
        model: parts.slice(1).join(" "),
      };
    }
  }
  
  return { brand: null, model: fullModel.trim() };
}

/**
 * Group items by normalized brand, deduplicating similar names
 */
export function groupByNormalizedBrand<T>(
  items: T[],
  getBrand: (item: T) => string
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  
  for (const item of items) {
    const brand = getBrand(item);
    const normalized = normalizeBrand(brand);
    
    if (!groups.has(normalized)) {
      groups.set(normalized, []);
    }
    groups.get(normalized)!.push(item);
  }
  
  return groups;
}

/**
 * Get unique brands with canonical names
 */
export function getUniqueBrands(brands: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  
  for (const brand of brands) {
    const normalized = normalizeBrand(brand);
    if (!seen.has(normalizeForComparison(normalized))) {
      seen.add(normalizeForComparison(normalized));
      unique.push(normalized);
    }
  }
  
  return unique.sort();
}

/**
 * Get unique models with normalized names
 */
export function getUniqueModels(models: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  
  for (const model of models) {
    const normalized = normalizeModel(model);
    const key = normalizeForComparison(model);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(normalized);
    }
  }
  
  return unique.sort();
}

/**
 * Find best matching brand from a list
 */
export function findMatchingBrand(search: string, brands: string[]): string | null {
  const normalized = normalizeForComparison(search);
  
  for (const brand of brands) {
    if (normalizeForComparison(brand) === normalized) {
      return brand;
    }
  }
  
  return null;
}

/**
 * Find best matching model from a list
 */
export function findMatchingModel(search: string, models: string[]): string | null {
  const normalized = normalizeForComparison(search);
  
  for (const model of models) {
    if (normalizeForComparison(model) === normalized) {
      return model;
    }
  }
  
  return null;
}
