import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ============= CACHE SYSTEM =============
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL = {
  settings: 10 * 60 * 1000,      // 10 minuti
  markupRules: 10 * 60 * 1000,   // 10 minuti
  categoryFilters: 5 * 60 * 1000, // 5 minuti
  attributeFilters: 2 * 60 * 1000, // 2 minuti
};

function getCached<T>(key: string, ttl: number): T | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (entry && Date.now() - entry.timestamp < ttl) {
    return entry.data;
  }
  cache.delete(key);
  return null;
}

function setCache<T>(key: string, data: T): void {
  cache.set(key, { data, timestamp: Date.now() });
}

// Mappa dei nomi leggibili per le categorie
const CATEGORY_LABELS: Record<string, string> = {
  stampante: "Stampanti",
  computer: "Computer",
  server_networking: "Server & Networking",
  cancelleria: "Cancelleria",
  software: "Software",
  arredamento: "Arredamento",
  carta: "Carta",
  distruggi_documenti: "Distruggi Documenti",
  espositori: "Espositori",
  igiene_pulizia: "Igiene e Pulizia",
  imballaggio: "Imballaggio",
  macchine_ufficio: "Macchine per Ufficio",
  organizzazione: "Organizzazione",
  protezione_sicurezza: "Protezione e Sicurezza",
  registro_modulistica: "Registro e Modulistica",
  scrittura: "Scrittura",
  sistemi_archiviazione: "Sistemi di Archiviazione",
  tecnologia: "Tecnologia",
  toner_cartucce: "Toner e Cartucce",
  etichette: "Etichette",
  arredamento_complementi: "Arredamento e Complementi",
  disegno_didattica: "Disegno e Didattica",
  servizi_generali: "Servizi Generali",
  archivio: "Archivio",
  blocchi_quaderni: "Blocchi e Quaderni",
  spedizione: "Spedizione",
  comunicazione_visiva: "Comunicazione Visiva",
  promotional: "Articoli Promozionali",
};

function getCategoryLabel(categoryId: string): string {
  return CATEGORY_LABELS[categoryId] || categoryId
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  brand: string | null;
  product_category: string | null;
  purchase_price: number;
  recommended_sale_price: number | null;
  image_url: string | null;
  is_active: boolean;
  stock_quantity: number;
  technical_specs: string | null;
  weight_kg: number | null;
  is_new?: boolean;
  marked_new_at?: string | null;
  product_status?: string | null;
  next_arrival_date?: string | null;
  is_promo?: boolean;
  promo_start_date?: string | null;
  promo_end_date?: string | null;
  promo_purchase_price?: number | null;
  regular_purchase_price?: number | null;
  requires_contract?: boolean;
}

interface MarkupRule {
  rule_type: 'category' | 'brand' | 'sku' | 'subgroup' | 'macro_category';
  rule_value: string;
  markup_percent: number;
  discount_percent?: number;
  priority: number;
  is_active: boolean;
}

interface EcommerceSettings {
  id: string;
  company_id: string;
  store_name: string;
  default_markup_percent: number;
  vat_rate: number;
  free_shipping_threshold: number | null;
  default_shipping_cost: number;
  is_active: boolean;
}

interface ClientPriceList {
  id: string;
  name: string;
  code: string;
}

interface PriceListItem {
  unit_price: number;
  discount_percent: number;
  min_quantity: number;
}

interface PriceListMarkupRule {
  rule_type: string;
  rule_value: string;
  markup_percent: number;
  discount_percent: number;
  priority: number;
}

// Parse technical_specs to extract hierarchy and attributes
interface ParsedSpecs {
  group: string | null;
  subgroup: string | null;
  attributes: Record<string, string>;
  filters: Record<string, string>;
  min_qty?: number;
  qty_per_unit?: number;
  selling_unit?: string;
  multiple_qty?: number;
}

interface ParsedSpecs {
  group: string | null;
  subgroup: string | null;
  categoryName: string | null;
  attributes: Record<string, string>;
  filters: Record<string, string>;
  min_qty?: number;
  qty_per_unit?: number;
  selling_unit?: string;
  multiple_qty?: number;
}

function parseTechnicalSpecs(technicalSpecs: string | null): ParsedSpecs {
  const result: ParsedSpecs = { 
    group: null, 
    subgroup: null, 
    categoryName: null,
    attributes: {},
    filters: {}
  };
  
  if (!technicalSpecs) return result;
  
  try {
    const specs = JSON.parse(technicalSpecs);
    result.group = specs.group_name || null;
    result.subgroup = specs.subgroup_name || null;
    result.categoryName = specs.category_name || null;
    result.attributes = specs.attributes || {};
    result.filters = specs.filters || {};
    result.min_qty = specs.min_qty;
    result.qty_per_unit = specs.qty_per_unit;
    result.selling_unit = specs.selling_unit;
    result.multiple_qty = specs.multiple_qty;
    return result;
  } catch {
    const groupMatch = technicalSpecs.match(/"group_name":"([^"]+)"/);
    const subgroupMatch = technicalSpecs.match(/"subgroup_name":"([^"]+)"/);
    const categoryMatch = technicalSpecs.match(/"category_name":"([^"]+)"/);
    
    result.group = groupMatch ? groupMatch[1] : null;
    result.subgroup = subgroupMatch ? subgroupMatch[1] : null;
    result.categoryName = categoryMatch ? categoryMatch[1] : null;
    
    return result;
  }
}

// Calculate price with markup (global rules from price list)
function calculatePrice(
  purchasePrice: number,
  sku: string,
  brand: string | null,
  category: string | null,
  subgroup: string | null,
  rules: MarkupRule[],
  defaultMarkup: number,
  categoryName: string | null = null,
  groupName: string | null = null
): { price: number; appliedRule: string | null } {
  const sortedRules = [...rules].sort((a, b) => b.priority - a.priority);
  
  const applyRule = (rule: MarkupRule, label: string) => {
    const price = purchasePrice * (1 + rule.markup_percent / 100);
    const finalPrice = rule.discount_percent ? price * (1 - rule.discount_percent / 100) : price;
    return { price: finalPrice, appliedRule: label };
  };
  
  // 1. SKU
  for (const rule of sortedRules) {
    if (rule.rule_type === 'sku' && rule.rule_value === sku) {
      return applyRule(rule, `sku:${sku}`);
    }
  }
  
  // 2. Brand
  if (brand) {
    for (const rule of sortedRules) {
      if (rule.rule_type === 'brand' && rule.rule_value.toLowerCase() === brand.toLowerCase()) {
        return applyRule(rule, `brand:${brand}`);
      }
    }
  }
  
  // 3. Subgroup (match subgroup_name first, then group_name from specs)
  for (const rule of sortedRules) {
    if (rule.rule_type === 'subgroup') {
      const rv = rule.rule_value.toLowerCase();
      if ((subgroup && rv === subgroup.toLowerCase()) || 
          (groupName && rv === groupName.toLowerCase())) {
        return applyRule(rule, `subgroup:${rule.rule_value}`);
      }
    }
  }
  
  // 4. Category (match category_name from specs FIRST, then product_category enum as fallback)
  // First pass: match categoryName from supplier specs (higher priority)
  if (categoryName) {
    for (const rule of sortedRules) {
      if (rule.rule_type === 'category' && rule.rule_value.toLowerCase() === categoryName.toLowerCase()) {
        return applyRule(rule, `category:${rule.rule_value}`);
      }
    }
  }
  // Second pass: fallback to product_category enum
  if (category) {
    for (const rule of sortedRules) {
      if (rule.rule_type === 'category' && rule.rule_value.toLowerCase() === category.toLowerCase()) {
        return applyRule(rule, `category:${rule.rule_value}`);
      }
    }
  }
  
  // 5. macro_category __ALL__
  for (const rule of sortedRules) {
    if (rule.rule_type === 'macro_category' && rule.rule_value === '__ALL__') {
      return applyRule(rule, 'macro_category:__ALL__');
    }
  }
  
  // 6. Fallback
  return { price: purchasePrice * (1 + defaultMarkup / 100), appliedRule: null };
}

// Calculate personalized price for client with price list
async function calculatePersonalizedPrice(
  supabase: any,
  productId: string,
  purchasePrice: number,
  sku: string,
  brand: string | null,
  category: string | null,
  subgroup: string | null,
  priceListId: string,
  globalRules: MarkupRule[],
  defaultMarkup: number,
  quantity: number = 1,
  categoryName: string | null = null,
  groupName: string | null = null
): Promise<{ price: number; hasCustomPrice: boolean }> {
  
  // 1. Check for specific price in price_list_items
  const { data: priceItem } = await supabase
    .from('price_list_items')
    .select('unit_price, discount_percent, min_quantity')
    .eq('price_list_id', priceListId)
    .eq('product_id', productId)
    .lte('min_quantity', quantity)
    .order('min_quantity', { ascending: false })
    .limit(1)
    .single();
  
  if (priceItem) {
    const price = priceItem.unit_price * (1 - (priceItem.discount_percent || 0) / 100);
    return { price, hasCustomPrice: true };
  }
  
  // 2. Check for markup rules in price_list_markup_rules
  const { data: listRules } = await supabase
    .from('price_list_markup_rules')
    .select('rule_type, rule_value, markup_percent, discount_percent, priority')
    .eq('price_list_id', priceListId)
    .eq('is_active', true)
    .order('priority', { ascending: false });
  
  if (listRules && listRules.length > 0) {
    for (const rule of listRules as PriceListMarkupRule[]) {
      // Check SKU first
      if (rule.rule_type === 'sku' && rule.rule_value === sku) {
        const basePrice = purchasePrice * (1 + rule.markup_percent / 100);
        const finalPrice = basePrice * (1 - (rule.discount_percent || 0) / 100);
        return { price: finalPrice, hasCustomPrice: true };
      }
    }
    
    for (const rule of listRules as PriceListMarkupRule[]) {
      // Check brand
      if (rule.rule_type === 'brand' && brand && rule.rule_value.toLowerCase() === brand.toLowerCase()) {
        const basePrice = purchasePrice * (1 + rule.markup_percent / 100);
        const finalPrice = basePrice * (1 - (rule.discount_percent || 0) / 100);
        return { price: finalPrice, hasCustomPrice: true };
      }
    }
    
    for (const rule of listRules as PriceListMarkupRule[]) {
      // Check subgroup (match subgroup_name or group_name)
      if (rule.rule_type === 'subgroup') {
        const rv = rule.rule_value.toLowerCase();
        if ((subgroup && rv === subgroup.toLowerCase()) || (groupName && rv === groupName.toLowerCase())) {
          const basePrice = purchasePrice * (1 + rule.markup_percent / 100);
          const finalPrice = basePrice * (1 - (rule.discount_percent || 0) / 100);
          return { price: finalPrice, hasCustomPrice: true };
        }
      }
    }
    
    // Check category - categoryName from specs first, then product_category enum
    if (categoryName) {
      for (const rule of listRules as PriceListMarkupRule[]) {
        if (rule.rule_type === 'category' && rule.rule_value.toLowerCase() === categoryName.toLowerCase()) {
          const basePrice = purchasePrice * (1 + rule.markup_percent / 100);
          const finalPrice = basePrice * (1 - (rule.discount_percent || 0) / 100);
          return { price: finalPrice, hasCustomPrice: true };
        }
      }
    }
    if (category) {
      for (const rule of listRules as PriceListMarkupRule[]) {
        if (rule.rule_type === 'category' && rule.rule_value.toLowerCase() === category.toLowerCase()) {
          const basePrice = purchasePrice * (1 + rule.markup_percent / 100);
          const finalPrice = basePrice * (1 - (rule.discount_percent || 0) / 100);
          return { price: finalPrice, hasCustomPrice: true };
        }
      }
    }
    
    for (const rule of listRules as PriceListMarkupRule[]) {
      // Check macro_category with __ALL__
      if (rule.rule_type === 'macro_category' && rule.rule_value === '__ALL__') {
        const basePrice = purchasePrice * (1 + rule.markup_percent / 100);
        const finalPrice = basePrice * (1 - (rule.discount_percent || 0) / 100);
        return { price: finalPrice, hasCustomPrice: true };
      }
    }
  }
  
  // 3. Fallback to global markup rules
  const globalResult = calculatePrice(purchasePrice, sku, brand, category, subgroup, globalRules, defaultMarkup, categoryName, groupName);
  return { price: globalResult.price, hasCustomPrice: globalResult.appliedRule !== null };
}

// ATTRIBUTE FILTER KEYS
const ATTRIBUTE_FILTER_KEYS = ['colore', 'formato', 'materiale', 'grammatura', 'punta', 'capacita', 'fogli', 'dimensione'];

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    // Use service role to bypass RLS for reading price lists and markup rules
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const url = new URL(req.url);
    const companyId = url.searchParams.get('company_id');
    const pageSlug = url.searchParams.get('page_slug');

    if (!companyId) {
      return new Response(
        JSON.stringify({ error: 'company_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ============= SITE PAGES HANDLER =============
    if (pageSlug) {
      const pageCacheKey = `page_${companyId}_${pageSlug}`;
      const cached = getCached<any>(pageCacheKey, CACHE_TTL.settings);
      if (cached) {
        return new Response(JSON.stringify(cached), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      const { data: pageData, error: pageError } = await supabase
        .from('site_pages')
        .select('slug, title, seo_title, seo_description, content, updated_at')
        .eq('slug', pageSlug)
        .eq('company_id', companyId)
        .eq('is_active', true)
        .single();

      if (pageError || !pageData) {
        return new Response(JSON.stringify({ error: 'Page not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      const result = { page: pageData };
      setCache(pageCacheKey, result);
      return new Response(JSON.stringify(result), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const clientId = url.searchParams.get('client_id');
    const productId = url.searchParams.get('product_id');
    const search = url.searchParams.get('search');
    const category = url.searchParams.get('category');
    const group = url.searchParams.get('group');
    const subgroup = url.searchParams.get('subgroup');
    const brand = url.searchParams.get('brand');
    const refresh = url.searchParams.get('refresh') === 'true';
    
    if (refresh) {
      cache.clear();
    }
    
    const attributeFiltersParams: Record<string, string[]> = {};
    for (const key of ATTRIBUTE_FILTER_KEYS) {
      const value = url.searchParams.get(key);
      if (value) {
        attributeFiltersParams[key] = value.split(',').map(v => v.trim());
      }
    }
    
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '24'), 100);
    const offset = (page - 1) * limit;

    let clientPriceListId: string | null = null;
    let clientPriceListName: string | null = null;
    
    if (clientId) {
      const { data: clientData } = await supabase
        .from('clients')
        .select('sales_price_list_id, price_list:price_lists(id, name, code)')
        .eq('id', clientId)
        .single();
      
      if (clientData?.sales_price_list_id) {
        clientPriceListId = clientData.sales_price_list_id;
        clientPriceListName = (clientData.price_list as any)?.name || null;
      }
    }

    // ============= SINGLE PRODUCT DETAIL WITH PRICE TIERS =============
    if (productId) {
      // Get settings
      const settingsCacheKey = `settings_${companyId}`;
      let detailSettings = getCached<EcommerceSettings>(settingsCacheKey, CACHE_TTL.settings);
      if (!detailSettings) {
        const { data } = await supabase
          .from('ecommerce_settings')
          .select('*')
          .eq('company_id', companyId)
          .eq('is_active', true)
          .single();
        if (!data) {
          return new Response(JSON.stringify({ error: 'E-commerce not configured' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        detailSettings = data as EcommerceSettings;
        setCache(settingsCacheKey, detailSettings);
      }

      // Get markup rules
      const rulesCacheKey = `rules_${companyId}`;
      let detailRules = getCached<MarkupRule[]>(rulesCacheKey, CACHE_TTL.markupRules);
      let detailDefaultPriceListId: string | null = null;
      if (!detailRules) {
        const { data: defaultPriceList } = await supabase
          .from('price_lists')
          .select('id')
          .eq('company_id', companyId)
          .eq('is_active', true)
          .eq('applies_to_ecommerce', true)
          .eq('is_default', true)
          .limit(1)
          .single();
        detailDefaultPriceListId = defaultPriceList?.id || null;
        if (detailDefaultPriceListId) {
          const { data } = await supabase
            .from('price_list_markup_rules')
            .select('rule_type, rule_value, markup_percent, discount_percent, priority, is_active')
            .eq('price_list_id', detailDefaultPriceListId)
            .eq('is_active', true)
            .order('priority', { ascending: false });
          detailRules = (data || []) as MarkupRule[];
        } else {
          detailRules = [];
        }
        if (detailRules.length > 0) setCache(rulesCacheKey, detailRules);
      }

      // Fetch product
      const { data: product, error: productError } = await supabase
        .from('products')
        .select('id, sku, name, description, brand, product_category, purchase_price, recommended_sale_price, image_url, is_active, stock_quantity, technical_specs, weight_kg, is_new, marked_new_at, product_status, next_arrival_date, is_promo, promo_start_date, promo_end_date, promo_purchase_price, regular_purchase_price, requires_contract')
        .eq('id', productId)
        .eq('company_id', companyId)
        .eq('is_active', true)
        .single();

      if (productError || !product) {
        return new Response(JSON.stringify({ error: 'Product not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      const parsedSpecs = parseTechnicalSpecs(product.technical_specs);
      const basePrice = product.purchase_price || 0;

      // Calculate base price (qty=1)
      let priceExVat: number;
      if (clientPriceListId) {
        const result = await calculatePersonalizedPrice(supabase, product.id, basePrice, product.sku, product.brand, product.product_category, parsedSpecs.subgroup, clientPriceListId, detailRules || [], detailSettings!.default_markup_percent || 25, 1, parsedSpecs.categoryName, parsedSpecs.group);
        priceExVat = Math.round(result.price * 100) / 100;
      } else {
        const priceResult = calculatePrice(basePrice, product.sku, product.brand, product.product_category, parsedSpecs.subgroup, detailRules || [], detailSettings!.default_markup_percent || 25, parsedSpecs.categoryName, parsedSpecs.group);
        priceExVat = Math.round(priceResult.price * 100) / 100;
      }

      // Fetch price tiers from price_list_items
      const targetPriceListId = clientPriceListId || detailDefaultPriceListId;
      // Also fetch the default price list id if not already fetched
      let effectivePriceListId = targetPriceListId;
      if (!effectivePriceListId) {
        const { data: defList } = await supabase
          .from('price_lists')
          .select('id')
          .eq('company_id', companyId)
          .eq('is_active', true)
          .eq('applies_to_ecommerce', true)
          .eq('is_default', true)
          .limit(1)
          .single();
        effectivePriceListId = defList?.id || null;
      }

      let priceTiers: { min_quantity: number; unit_price: number; discount_percent: number; savings_percent: number }[] = [];
      if (effectivePriceListId) {
        const { data: tierItems } = await supabase
          .from('price_list_items')
          .select('unit_price, discount_percent, min_quantity')
          .eq('price_list_id', effectivePriceListId)
          .eq('product_id', productId)
          .order('min_quantity', { ascending: true });

        if (tierItems && tierItems.length > 0) {
          const baseTierPrice = tierItems[0].unit_price * (1 - (tierItems[0].discount_percent || 0) / 100);
          priceTiers = tierItems.map((tier: PriceListItem) => {
            const effectivePrice = tier.unit_price * (1 - (tier.discount_percent || 0) / 100);
            const savingsPercent = baseTierPrice > 0 ? Math.round((1 - effectivePrice / baseTierPrice) * 100) : 0;
            return {
              min_quantity: tier.min_quantity || 1,
              unit_price: Math.round(effectivePrice * 100) / 100,
              discount_percent: tier.discount_percent || 0,
              savings_percent: savingsPercent,
            };
          });
          // Use the tier price for qty=1 if available
          if (priceTiers.length > 0) {
            priceExVat = priceTiers[0].unit_price;
          }
        }
      }

      const vatRate = detailSettings!.vat_rate || 22;
      const vatAmount = Math.round(priceExVat * (vatRate / 100) * 100) / 100;

      let discountPercent = 0;
      const regularPrice = product.regular_purchase_price || product.purchase_price;
      const promoPrice = product.promo_purchase_price;
      if (product.is_promo && promoPrice && regularPrice > 0 && promoPrice < regularPrice) {
        discountPercent = Math.round((1 - promoPrice / regularPrice) * 100);
      }

      const catalogProduct = {
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        brand: product.brand,
        product_category: product.product_category,
        image_url: product.image_url,
        price_ex_vat: priceExVat,
        vat_rate: vatRate,
        vat_amount: vatAmount,
        recommended_sale_price: Math.round((priceExVat + vatAmount) * 100) / 100,
        stock_quantity: product.stock_quantity || 0,
        weight_kg: product.weight_kg || null,
        is_new: product.is_new || false,
        marked_new_at: product.marked_new_at || null,
        product_status: product.product_status || 'stock',
        next_arrival_date: product.next_arrival_date || null,
        is_promo: product.is_promo || false,
        promo_end_date: product.promo_end_date || null,
        discount_percent: discountPercent,
        regular_price_ex_vat: product.is_promo && regularPrice ? Math.round(regularPrice * (1 + (detailSettings!.default_markup_percent || 25) / 100) * 100) / 100 : null,
        technical_specs: {
          attributes: parsedSpecs.attributes,
          filters: parsedSpecs.filters,
          group_name: parsedSpecs.group,
          subgroup_name: parsedSpecs.subgroup,
          min_qty: parsedSpecs.min_qty,
          qty_per_unit: parsedSpecs.qty_per_unit,
          selling_unit: parsedSpecs.selling_unit,
          multiple_qty: parsedSpecs.multiple_qty,
        },
        requires_contract: product.requires_contract || false,
      };

      return new Response(
        JSON.stringify({ product: catalogProduct, price_tiers: priceTiers }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ============= CACHED: Get ecommerce settings =============
    const settingsCacheKey = `settings_${companyId}`;
    let settings = getCached<EcommerceSettings>(settingsCacheKey, CACHE_TTL.settings);
    
    if (!settings) {
      const { data, error: settingsError } = await supabase
        .from('ecommerce_settings')
        .select('*')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .single();

      if (settingsError || !data) {
        return new Response(
          JSON.stringify({ error: 'E-commerce not configured or inactive for this company' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      settings = data as EcommerceSettings;
      setCache(settingsCacheKey, settings);
    }

    // ============= CACHED: Get markup rules from default price list =============
    const rulesCacheKey = `rules_${companyId}`;
    let markupRules = getCached<MarkupRule[]>(rulesCacheKey, CACHE_TTL.markupRules);
    let defaultPriceListId: string | null = null;
    
    // If no cached rules, fetch fresh (don't check length - empty arrays should refetch)
    if (!markupRules) {
      // First, find the default e-commerce price list
      const { data: defaultPriceList } = await supabase
        .from('price_lists')
        .select('id')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .eq('applies_to_ecommerce', true)
        .eq('is_default', true)
        .limit(1)
        .single();
      
      defaultPriceListId = defaultPriceList?.id || null;
      
      if (defaultPriceListId) {
        // Get markup rules from the default price list
        const { data } = await supabase
          .from('price_list_markup_rules')
          .select('rule_type, rule_value, markup_percent, discount_percent, priority, is_active')
          .eq('price_list_id', defaultPriceListId)
          .eq('is_active', true)
          .order('priority', { ascending: false });
        markupRules = (data || []) as MarkupRule[];
      } else {
        // Fallback to legacy ecommerce_markup_rules (deprecated)
        const { data } = await supabase
          .from('ecommerce_markup_rules')
          .select('rule_type, rule_value, markup_percent, priority, is_active')
          .eq('company_id', companyId)
          .eq('is_active', true);
        markupRules = (data || []) as MarkupRule[];
      }
      
      // Only cache if we got rules
      if (markupRules.length > 0) {
        setCache(rulesCacheKey, markupRules);
      }
    }

    // Build products query
    let productsQuery = supabase
      .from('products')
      .select('id, sku, name, description, brand, product_category, purchase_price, recommended_sale_price, image_url, is_active, stock_quantity, technical_specs, weight_kg, is_new, marked_new_at, product_status, next_arrival_date, is_promo, promo_start_date, promo_end_date, promo_purchase_price, regular_purchase_price, requires_contract', { count: 'exact' })
      .eq('company_id', companyId)
      .eq('is_active', true);
    
    // Filter promo products if requested
    const promoFilter = url.searchParams.get('promo');
    if (promoFilter === 'true') {
      productsQuery = productsQuery.eq('is_promo', true);
    }

    if (search) {
      productsQuery = productsQuery.or(`name.ilike.%${search}%,sku.ilike.%${search}%,description.ilike.%${search}%,brand.ilike.%${search}%`);
    }

    if (category) {
      productsQuery = productsQuery.eq('product_category', category);
    }

    if (group) {
      productsQuery = productsQuery.ilike('technical_specs', `%"group_name":"${group}"%`);
    }

    if (subgroup) {
      productsQuery = productsQuery.ilike('technical_specs', `%"subgroup_name":"${subgroup}"%`);
    }

    if (brand) {
      const brands = brand.split(',').map(b => b.trim());
      if (brands.length === 1) {
        productsQuery = productsQuery.eq('brand', brands[0]);
      } else {
        productsQuery = productsQuery.in('brand', brands);
      }
    }

    // Apply attribute filters
    for (const [key, values] of Object.entries(attributeFiltersParams)) {
      for (const val of values) {
        productsQuery = productsQuery.or(`technical_specs.ilike.%"${key}":"${val}%,technical_specs.ilike.%"${key}": "${val}%`);
      }
    }

    productsQuery = productsQuery
      .order('name')
      .range(offset, offset + limit - 1);

    const { data: products, error: productsError, count } = await productsQuery;

    if (productsError) {
      throw new Error(`Failed to fetch products: ${productsError.message}`);
    }

    // Batch-fetch default price list items for all products (for non-personalized pricing)
    const effectiveListId = clientPriceListId || defaultPriceListId;
    let defaultPriceListItems: Map<string, { unit_price: number; discount_percent: number }> = new Map();
    if (effectiveListId && products && products.length > 0) {
      const productIds = products.map((p: Product) => p.id);
      const { data: listItems } = await supabase
        .from('price_list_items')
        .select('product_id, unit_price, discount_percent, min_quantity')
        .eq('price_list_id', effectiveListId)
        .in('product_id', productIds)
        .lte('min_quantity', 1)
        .order('min_quantity', { ascending: false });
      
      if (listItems) {
        for (const item of listItems) {
          // Keep only the best match (highest min_quantity <= 1) per product
          if (!defaultPriceListItems.has(item.product_id)) {
            defaultPriceListItems.set(item.product_id, {
              unit_price: item.unit_price,
              discount_percent: item.discount_percent || 0,
            });
          }
        }
      }
    }

    // Calculate prices with markup (personalized if client has price list)
    const catalogProducts = await Promise.all((products || []).map(async (product: Product) => {
      const basePrice = product.purchase_price || 0;
      let priceExVat: number;
      let hasCustomPrice = false;
      
      // Parse specs first to get subgroup for pricing rules
      const parsedSpecs = parseTechnicalSpecs(product.technical_specs);
      const productSubgroup = parsedSpecs.subgroup;
      
      if (clientPriceListId) {
        const result = await calculatePersonalizedPrice(
          supabase,
          product.id,
          basePrice,
          product.sku,
          product.brand,
          product.product_category,
          productSubgroup,
          clientPriceListId,
          markupRules || [],
          settings!.default_markup_percent || 25,
          1,
          parsedSpecs.categoryName,
          parsedSpecs.group
        );
        priceExVat = Math.round(result.price * 100) / 100;
        hasCustomPrice = result.hasCustomPrice;
      } else {
        // Check if there's a specific price in the default price list items
        const listItem = defaultPriceListItems.get(product.id);
        if (listItem) {
          priceExVat = Math.round(listItem.unit_price * (1 - listItem.discount_percent / 100) * 100) / 100;
          hasCustomPrice = true;
        } else {
          const priceResult = calculatePrice(
            basePrice,
            product.sku,
            product.brand,
            product.product_category,
            productSubgroup,
            markupRules || [],
            settings!.default_markup_percent || 25,
            parsedSpecs.categoryName,
            parsedSpecs.group
          );
          priceExVat = Math.round(priceResult.price * 100) / 100;
          hasCustomPrice = priceResult.appliedRule !== null;
        }
      }

      const vatRate = settings!.vat_rate || 22;
      const vatAmount = Math.round(priceExVat * (vatRate / 100) * 100) / 100;
      const priceIncVat = Math.round((priceExVat + vatAmount) * 100) / 100;

      // Calculate discount percent if promo is active
      let discountPercent = 0;
      const regularPrice = product.regular_purchase_price || product.purchase_price;
      const promoPrice = product.promo_purchase_price;
      if (product.is_promo && promoPrice && regularPrice > 0 && promoPrice < regularPrice) {
        discountPercent = Math.round((1 - promoPrice / regularPrice) * 100);
      }
      
      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        brand: product.brand,
        product_category: product.product_category,
        image_url: product.image_url,
        // Pricing details
        price_ex_vat: priceExVat,
        vat_rate: vatRate,
        vat_amount: vatAmount,
        recommended_sale_price: priceIncVat, // Keep for backwards compatibility
        has_custom_price: hasCustomPrice,
        stock_quantity: product.stock_quantity || 0,
        weight_kg: product.weight_kg || null,
        is_new: product.is_new || false,
        marked_new_at: product.marked_new_at || null,
        // Status fields
        product_status: product.product_status || 'stock',
        next_arrival_date: product.next_arrival_date || null,
        // Promo fields
        is_promo: product.is_promo || false,
        promo_end_date: product.promo_end_date || null,
        discount_percent: discountPercent,
        regular_price_ex_vat: product.is_promo && regularPrice ? Math.round(regularPrice * (1 + (settings!.default_markup_percent || 25) / 100) * 100) / 100 : null,
        technical_specs: {
          attributes: parsedSpecs.attributes,
          filters: parsedSpecs.filters,
          group_name: parsedSpecs.group,
          subgroup_name: parsedSpecs.subgroup,
          min_qty: parsedSpecs.min_qty,
          qty_per_unit: parsedSpecs.qty_per_unit,
          selling_unit: parsedSpecs.selling_unit,
          multiple_qty: parsedSpecs.multiple_qty,
        },
        requires_contract: product.requires_contract || false,
      };
    }));

    // ============= DEPENDENT FILTERS: Build cache key including ALL active filters =============
    const activeFiltersKey = Object.entries(attributeFiltersParams)
      .map(([k, v]) => `${k}:${v.join(',')}`)
      .sort()
      .join('|');
    const filterCacheKey = `filters_${companyId}_${category || 'all'}_${search || ''}_${brand || ''}_${activeFiltersKey}`;
    
    let filterData = getCached<{
      categories: { id: string; label: string; count: number; groups: { value: string; count: number; subgroups: { value: string; count: number }[] }[] }[];
      brands: { value: string; count: number }[];
      attributes: Record<string, { value: string; count: number }[]>;
    }>(filterCacheKey, CACHE_TTL.attributeFilters);

    if (!filterData) {
      // Build filter query matching ALL current filters for dependent counting
      let baseFilterQuery = supabase
        .from('products')
        .select('product_category, brand, technical_specs')
        .eq('company_id', companyId)
        .eq('is_active', true);

      if (search) {
        baseFilterQuery = baseFilterQuery.or(`name.ilike.%${search}%,sku.ilike.%${search}%,description.ilike.%${search}%`);
      }
      if (category) {
        baseFilterQuery = baseFilterQuery.eq('product_category', category);
      }
      if (brand) {
        const brands = brand.split(',').map(b => b.trim());
        if (brands.length === 1) {
          baseFilterQuery = baseFilterQuery.eq('brand', brands[0]);
        } else {
          baseFilterQuery = baseFilterQuery.in('brand', brands);
        }
      }
      
      // Apply ALL attribute filters to get dependent counts
      for (const [key, values] of Object.entries(attributeFiltersParams)) {
        for (const val of values) {
          baseFilterQuery = baseFilterQuery.or(`technical_specs.ilike.%"${key}":"${val}%,technical_specs.ilike.%"${key}": "${val}%`);
        }
      }

      const { data: filterProducts } = await baseFilterQuery.limit(5000);

      // Count all filter values with HIERARCHICAL structure
      // Structure: category -> groups -> subgroups
      const hierarchyMap: Record<string, {
        count: number;
        groups: Record<string, { count: number; subgroups: Record<string, number> }>;
      }> = {};
      const brandCountMap: Record<string, number> = {};
      const attrCountMaps: Record<string, Record<string, number>> = {};
      
      for (const key of ATTRIBUTE_FILTER_KEYS) {
        attrCountMaps[key] = {};
      }

      (filterProducts || []).forEach((item: { product_category: string | null; brand: string | null; technical_specs: string | null }) => {
        const cat = item.product_category || 'uncategorized';
        const parsed = parseTechnicalSpecs(item.technical_specs);
        const groupName = parsed.group || 'Altro';
        const subgroupName = parsed.subgroup || null;
        
        // Build hierarchy
        if (!hierarchyMap[cat]) {
          hierarchyMap[cat] = { count: 0, groups: {} };
        }
        hierarchyMap[cat].count++;
        
        if (!hierarchyMap[cat].groups[groupName]) {
          hierarchyMap[cat].groups[groupName] = { count: 0, subgroups: {} };
        }
        hierarchyMap[cat].groups[groupName].count++;
        
        if (subgroupName) {
          hierarchyMap[cat].groups[groupName].subgroups[subgroupName] = 
            (hierarchyMap[cat].groups[groupName].subgroups[subgroupName] || 0) + 1;
        }
        
        // Brands
        if (item.brand) {
          brandCountMap[item.brand] = (brandCountMap[item.brand] || 0) + 1;
        }
        
        // Attributes
        for (const attrKey of ATTRIBUTE_FILTER_KEYS) {
          const attrValue = parsed.filters[attrKey] || parsed.attributes[attrKey];
          if (attrValue) {
            attrCountMaps[attrKey][attrValue] = (attrCountMaps[attrKey][attrValue] || 0) + 1;
          }
        }
      });

      // Build hierarchical categories response
      const categoriesWithHierarchy = Object.entries(hierarchyMap)
        .filter(([id]) => id !== 'uncategorized')
        .map(([id, data]) => ({
          id,
          label: getCategoryLabel(id),
          count: data.count,
          groups: Object.entries(data.groups)
            .map(([groupName, groupData]) => ({
              value: groupName,
              count: groupData.count,
              subgroups: Object.entries(groupData.subgroups)
                .map(([subName, subCount]) => ({ value: subName, count: subCount }))
                .sort((a, b) => b.count - a.count),
            }))
            .sort((a, b) => b.count - a.count),
        }))
        .sort((a, b) => b.count - a.count);

      const brandsWithCounts = Object.entries(brandCountMap)
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 50);

      const attributeFilters: Record<string, { value: string; count: number }[]> = {};
      for (const attrKey of ATTRIBUTE_FILTER_KEYS) {
        attributeFilters[attrKey] = Object.entries(attrCountMaps[attrKey])
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 30);
      }

      filterData = {
        categories: categoriesWithHierarchy,
        brands: brandsWithCounts,
        attributes: attributeFilters,
      };
      
      setCache(filterCacheKey, filterData);
    }

    return new Response(
      JSON.stringify({
        products: catalogProducts,
        total: count || 0,
        filters: {
          categories: filterData.categories || [],
          colore: filterData.attributes.colore || [],
          formato: filterData.attributes.formato || [],
          grammatura: filterData.attributes.grammatura || [],
          materiale: filterData.attributes.materiale || [],
          punta: filterData.attributes.punta || [],
          capacita: filterData.attributes.capacita || [],
          fogli: filterData.attributes.fogli || [],
          dimensione: filterData.attributes.dimensione || [],
          brand: filterData.brands || [],
        },
        pagination: {
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
        priceList: clientPriceListId ? {
          id: clientPriceListId,
          name: clientPriceListName,
        } : null,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Catalog error:', errorMessage);
    
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
