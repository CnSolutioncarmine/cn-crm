import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface ProductRecommendation {
  id: string;
  name: string;
  sku: string;
  category?: string;
  basePrice?: number;
  personalizedPrice: number;
  imageUrl?: string;
  reason: 'frequente' | 'complementare' | 'promozione' | 'compatibile' | 'upsell' | 'crosssell' | 'bundle';
  reasonText?: string;
  savings?: number;
  stock?: number;
}

// Calculate personalized price based on client's price list
async function calculatePersonalizedPrice(
  supabase: any,
  product: any,
  priceListId: string | undefined,
  companyId: string
): Promise<number> {
  const purchasePrice = product.purchase_price || 0;
  const basePrice = product.recommended_sale_price || purchasePrice;
  
  if (!priceListId) {
    const { data: settings } = await supabase
      .from('ecommerce_settings')
      .select('default_markup_percent')
      .eq('company_id', companyId)
      .maybeSingle();
    
    const markup = settings?.default_markup_percent || 30;
    return purchasePrice * (1 + markup / 100);
  }

  try {
    const { data: markupRules } = await supabase
      .from('price_list_markup_rules')
      .select('rule_type, rule_value, markup_percent, discount_percent')
      .eq('price_list_id', priceListId)
      .eq('is_active', true)
      .order('priority', { ascending: true });

    if (markupRules && markupRules.length > 0) {
      for (const rule of markupRules) {
        let matches = false;
        
        if (rule.rule_type === 'category' && product.product_category === rule.rule_value) {
          matches = true;
        } else if (rule.rule_type === 'brand' && product.brand?.toLowerCase() === rule.rule_value?.toLowerCase()) {
          matches = true;
        } else if (rule.rule_type === 'sku' && product.sku === rule.rule_value) {
          matches = true;
        }

        if (matches) {
          const markup = rule.markup_percent || 0;
          const discount = rule.discount_percent || 0;
          return purchasePrice * (1 + markup / 100) * (1 - discount / 100);
        }
      }
    }

    const { data: priceList } = await supabase
      .from('sales_price_lists')
      .select('global_markup_percent')
      .eq('id', priceListId)
      .maybeSingle();

    if (priceList?.global_markup_percent) {
      return purchasePrice * (1 + priceList.global_markup_percent / 100);
    }

    return basePrice || purchasePrice * 1.3;
  } catch (error) {
    console.error('[calculatePersonalizedPrice] Error:', error);
    return basePrice;
  }
}

// Get active coupons
async function getActiveCoupons(supabase: any, companyId: string): Promise<any[]> {
  try {
    const now = new Date().toISOString();
    const { data: coupons } = await supabase
      .from('ecommerce_coupons')
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .or(`valid_from.is.null,valid_from.lte.${now}`)
      .or(`valid_until.is.null,valid_until.gte.${now}`)
      .order('created_at', { ascending: false })
      .limit(5);
    
    return coupons || [];
  } catch (error) {
    console.log('[getActiveCoupons] Table might not exist:', error);
    return [];
  }
}

// Get active gift authorizations
async function getActiveGifts(supabase: any, companyId: string): Promise<any[]> {
  try {
    const now = new Date().toISOString();
    const { data: gifts } = await supabase
      .from('ai_gift_authorizations')
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .or(`valid_from.is.null,valid_from.lte.${now}`)
      .or(`valid_until.is.null,valid_until.gte.${now}`)
      .order('priority', { ascending: false })
      .limit(5);
    
    return gifts || [];
  } catch (error) {
    console.log('[getActiveGifts] Error:', error);
    return [];
  }
}

// Get flash offers (short-term promotions)
async function getFlashOffers(supabase: any, companyId: string): Promise<any[]> {
  try {
    // Flash offers are sales training with type 'flash_offer' or 'offer' with high priority
    const { data: flashOffers } = await supabase
      .from('ai_sales_training')
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .in('training_type', ['flash_offer', 'offer'])
      .order('priority', { ascending: false })
      .limit(5);
    
    return flashOffers || [];
  } catch (error) {
    console.log('[getFlashOffers] Error:', error);
    return [];
  }
}

// Sales Training Strategy interface
interface SalesTrainingStrategy {
  id: string;
  name: string;
  training_type: string;
  trigger_keywords: string[];
  trigger_context: string | null;
  response_template: string;
  products_to_suggest: any[];
  pricing_rules: any;
  applies_to_categories: string[];
  applies_to_brands: string[];
  min_cart_value: number;
  priority: number;
}

// Fetch sales training strategies from database
async function getSalesTrainingStrategies(
  supabase: any,
  companyId: string,
  context: {
    categories?: string[];
    brands?: string[];
    cartValue?: number;
    keywords?: string[];
  }
): Promise<SalesTrainingStrategy[]> {
  try {
    const { data: strategies } = await supabase
      .from('ai_sales_training')
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .order('priority', { ascending: false })
      .limit(30);

    if (!strategies || strategies.length === 0) return [];

    // Filter strategies based on context
    const applicableStrategies = strategies.filter((s: SalesTrainingStrategy) => {
      if (s.min_cart_value && context.cartValue && context.cartValue < s.min_cart_value) {
        return false;
      }

      if (s.applies_to_categories?.length > 0 && context.categories) {
        const hasMatchingCategory = s.applies_to_categories.some(
          cat => context.categories!.some(c => c.toLowerCase().includes(cat.toLowerCase()))
        );
        if (!hasMatchingCategory) return false;
      }

      if (s.applies_to_brands?.length > 0 && context.brands) {
        const hasMatchingBrand = s.applies_to_brands.some(
          brand => context.brands!.some(b => b.toLowerCase().includes(brand.toLowerCase()))
        );
        if (!hasMatchingBrand) return false;
      }

      if (s.trigger_keywords?.length > 0 && context.keywords) {
        const hasMatchingKeyword = s.trigger_keywords.some(
          kw => context.keywords!.some(k => k.toLowerCase().includes(kw.toLowerCase()))
        );
        if (hasMatchingKeyword) return true;
      }

      return true;
    });

    return applicableStrategies;
  } catch (error) {
    console.error('[getSalesTrainingStrategies] Error:', error);
    return [];
  }
}

// Build sales training section for system prompt
function buildSalesTrainingSection(
  strategies: SalesTrainingStrategy[],
  coupons: any[],
  gifts: any[],
  flashOffers: any[]
): string {
  if (strategies.length === 0 && coupons.length === 0 && gifts.length === 0) return '';

  const groupedStrategies = {
    upsell: strategies.filter(s => s.training_type === 'upsell'),
    crosssell: strategies.filter(s => s.training_type === 'crosssell'),
    offer: strategies.filter(s => s.training_type === 'offer'),
    bundle: strategies.filter(s => s.training_type === 'bundle'),
    product_pitch: strategies.filter(s => s.training_type === 'product_pitch'),
    price_objection: strategies.filter(s => s.training_type === 'price_objection'),
    coupon: strategies.filter(s => s.training_type === 'coupon'),
    gift: strategies.filter(s => s.training_type === 'gift'),
    flash_offer: strategies.filter(s => s.training_type === 'flash_offer'),
  };

  let section = `\n\n## 🎓 STRATEGIE DI VENDITA CONFIGURATE\n`;
  section += `IMPORTANTE: Usa queste strategie in modo naturale durante la conversazione!\n\n`;

  // COUPON SECTION - Very important for sales
  if (coupons.length > 0) {
    section += `### 🏷️ COUPON ATTIVI (proponi quando appropriato!)\n`;
    coupons.forEach(c => {
      const discount = c.discount_type === 'percentage' ? `${c.discount_value}%` : `${c.discount_value}€`;
      section += `- **${c.code}**: ${discount} di sconto`;
      if (c.min_order_amount) section += ` (min. ordine ${c.min_order_amount}€)`;
      if (c.description) section += ` - ${c.description}`;
      section += '\n';
    });
    section += `→ Proponi i coupon quando il cliente sembra interessato o indeciso!\n\n`;
  }

  // GIFTS SECTION
  if (gifts.length > 0) {
    section += `### 🎀 OMAGGI DISPONIBILI\n`;
    gifts.forEach(g => {
      section += `- **${g.name}**: ${g.ai_instructions}\n`;
      if (g.trigger_phrases?.length > 0) {
        section += `  Proponi quando il cliente dice: ${g.trigger_phrases.slice(0, 3).join(', ')}\n`;
      }
    });
    section += `→ Offri omaggi per fidelizzare e chiudere la vendita!\n\n`;
  }

  // FLASH OFFERS SECTION
  if (flashOffers.length > 0 || groupedStrategies.flash_offer.length > 0) {
    section += `### ⚡ OFFERTE LAMPO (urgenza!)\n`;
    const allFlash = [...flashOffers, ...groupedStrategies.flash_offer];
    allFlash.slice(0, 3).forEach(o => {
      section += `- **${o.name}**: ${o.response_template || o.description}\n`;
    });
    section += `→ Crea urgenza! Queste offerte sono a tempo limitato.\n\n`;
  }

  // UPSELLING
  if (groupedStrategies.upsell.length > 0) {
    section += `### 🎯 UPSELLING\n`;
    groupedStrategies.upsell.forEach(s => {
      section += `- **${s.name}**`;
      if (s.trigger_keywords?.length > 0) {
        section += ` (trigger: ${s.trigger_keywords.slice(0, 3).join(', ')})`;
      }
      section += `\n  → "${s.response_template}"\n`;
    });
    section += '\n';
  }

  // CROSS-SELLING
  if (groupedStrategies.crosssell.length > 0) {
    section += `### 🔗 CROSS-SELLING\n`;
    groupedStrategies.crosssell.forEach(s => {
      section += `- **${s.name}**: "${s.response_template}"\n`;
    });
    section += '\n';
  }

  // BUNDLE
  if (groupedStrategies.bundle.length > 0) {
    section += `### 📦 BUNDLE\n`;
    groupedStrategies.bundle.forEach(s => {
      section += `- **${s.name}**: ${s.response_template}\n`;
    });
    section += '\n';
  }

  // PRICE OBJECTIONS
  if (groupedStrategies.price_objection.length > 0) {
    section += `### 💬 GESTIONE OBIEZIONI PREZZO\n`;
    groupedStrategies.price_objection.forEach(s => {
      section += `- Quando dice "${s.trigger_keywords?.join('", "') || 'troppo caro'}" → "${s.response_template}"\n`;
    });
    section += '\n';
  }

  return section;
}

// Get cross-sell products based on cart items
async function getCrossSellProducts(
  supabase: any,
  companyId: string,
  priceListId: string | undefined,
  cartCategories: string[]
): Promise<ProductRecommendation[]> {
  const crossSellMap: Record<string, string[]> = {
    'toner_cartucce': ['carta', 'cancelleria'],
    'carta': ['cancelleria', 'sistemi_archiviazione'],
    'cancelleria': ['carta', 'organizzazione'],
    'stampante': ['toner_cartucce', 'carta'],
    'computer': ['tecnologia', 'organizzazione'],
  };

  const recommendedCategories = new Set<string>();
  cartCategories.forEach(cat => {
    const catLower = (cat || '').toLowerCase();
    const related = crossSellMap[catLower] || [];
    related.forEach(r => recommendedCategories.add(r));
  });

  if (recommendedCategories.size === 0) return [];

  try {
    const { data: products } = await supabase
      .from('products')
      .select('id, name, sku, product_category, brand, purchase_price, recommended_sale_price, image_url, stock_quantity')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .in('product_category', Array.from(recommendedCategories))
      .gt('stock_quantity', 0)
      .limit(6);

    if (!products || products.length === 0) return [];

    const results: ProductRecommendation[] = [];
    for (const product of products) {
      const personalizedPrice = await calculatePersonalizedPrice(supabase, product, priceListId, companyId);
      results.push({
        id: product.id,
        name: product.name,
        sku: product.sku || '',
        category: product.product_category,
        basePrice: product.recommended_sale_price || product.purchase_price,
        personalizedPrice,
        imageUrl: product.image_url,
        reason: 'crosssell',
        reasonText: 'Spesso acquistato insieme',
        stock: product.stock_quantity,
      });
    }

    return results;
  } catch (error) {
    console.error('[getCrossSellProducts] Error:', error);
    return [];
  }
}

// Get upsell products
async function getUpsellProducts(
  supabase: any,
  companyId: string,
  priceListId: string | undefined,
  cartItems: any[]
): Promise<ProductRecommendation[]> {
  if (cartItems.length === 0) return [];

  try {
    const firstItem = cartItems[0];
    const { data: products } = await supabase
      .from('products')
      .select('id, name, sku, product_category, brand, purchase_price, recommended_sale_price, image_url, stock_quantity')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .eq('product_category', firstItem.category)
      .neq('id', firstItem.productId)
      .gt('stock_quantity', 0)
      .order('recommended_sale_price', { ascending: false })
      .limit(3);

    if (!products || products.length === 0) return [];

    const results: ProductRecommendation[] = [];
    for (const product of products) {
      const personalizedPrice = await calculatePersonalizedPrice(supabase, product, priceListId, companyId);
      results.push({
        id: product.id,
        name: product.name,
        sku: product.sku || '',
        category: product.product_category,
        basePrice: product.recommended_sale_price || product.purchase_price,
        personalizedPrice,
        imageUrl: product.image_url,
        reason: 'upsell',
        reasonText: 'Versione premium',
        stock: product.stock_quantity,
      });
    }

    return results;
  } catch (error) {
    console.error('[getUpsellProducts] Error:', error);
    return [];
  }
}

// Get client's e-commerce context
async function getClientEcommerceContext(
  supabase: any,
  clientId: string | undefined,
  companyId: string,
  priceListId: string | undefined
) {
  const context: any = {
    priceListName: 'Standard',
    priceListId: null,
    recentOrders: [],
    recommendedProducts: [],
    frequentCategories: [],
    coupons: [],
    gifts: [],
    flashOffers: [],
  };

  try {
    if (clientId && !priceListId) {
      const { data: client } = await supabase
        .from('clients')
        .select('sales_price_list_id')
        .eq('id', clientId)
        .maybeSingle();
      
      if (client?.sales_price_list_id) {
        priceListId = client.sales_price_list_id;
      }
    }

    if (priceListId) {
      const { data: priceList } = await supabase
        .from('sales_price_lists')
        .select('id, name, global_markup_percent')
        .eq('id', priceListId)
        .maybeSingle();
      
      if (priceList) {
        context.priceListName = priceList.name;
        context.priceListId = priceList.id;
      }
    }

    // Get active coupons, gifts and flash offers in parallel
    const [coupons, gifts, flashOffers] = await Promise.all([
      getActiveCoupons(supabase, companyId),
      getActiveGifts(supabase, companyId),
      getFlashOffers(supabase, companyId),
    ]);

    context.coupons = coupons;
    context.gifts = gifts;
    context.flashOffers = flashOffers;

    return context;
  } catch (error) {
    console.error('[getClientEcommerceContext] Error:', error);
    return context;
  }
}

// Search products by query
async function searchProducts(
  supabase: any,
  query: string,
  companyId: string,
  priceListId: string | undefined,
  limit: number = 6
): Promise<ProductRecommendation[]> {
  try {
    const searchTerms = query.toLowerCase()
      .replace(/[^\w\sàèéìòùáéíóú]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 2);
    
    console.log('[searchProducts] Query:', query, 'Terms:', searchTerms);
    
    if (searchTerms.length === 0) return [];
    
    const orFilters = searchTerms.map(term => `name.ilike.%${term}%`).join(',');
    
    const { data: products, error } = await supabase
      .from('products')
      .select('id, name, sku, product_category, brand, purchase_price, recommended_sale_price, image_url, stock_quantity, technical_specs')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .or(orFilters)
      .gt('stock_quantity', 0)
      .order('stock_quantity', { ascending: false })
      .limit(50);
    
    if (error) {
      console.error('[searchProducts] Query error:', error);
      return [];
    }
    
    if (!products || products.length === 0) {
      console.log('[searchProducts] No products found for:', query);
      return [];
    }
    
    console.log('[searchProducts] Found', products.length, 'products');
    
    // Score and rank products by relevance
    const scoredProducts = products.map((product: any) => {
      let score = 0;
      let matchedTerms = 0;
      const nameLower = (product.name || '').toLowerCase();
      const techSpecs = (product.technical_specs || '').toLowerCase();
      
      for (const term of searchTerms) {
        let termMatched = false;
        
        const wordBoundaryRegex = new RegExp(`\\b${term}\\b`, 'i');
        if (wordBoundaryRegex.test(nameLower)) {
          score += 20;
          termMatched = true;
        } else if (nameLower.includes(term)) {
          score += 10;
          termMatched = true;
        }
        
        if (techSpecs.includes(term)) {
          score += 4;
          if (!termMatched) termMatched = true;
        }
        
        if (termMatched) matchedTerms++;
      }
      
      if (matchedTerms === searchTerms.length && searchTerms.length >= 2) {
        score += 50;
      } else if (matchedTerms >= 2) {
        score += matchedTerms * 15;
      }
      
      if (product.stock_quantity > 100) score += 3;
      else if (product.stock_quantity > 50) score += 2;
      else if (product.stock_quantity > 10) score += 1;
      
      return { product, score, matchedTerms };
    });
    
    scoredProducts.sort((a, b) => b.score - a.score);
    
    const relevantProducts = scoredProducts.filter(p => p.score >= 5);
    const topProducts = relevantProducts.slice(0, limit);
    
    const results: ProductRecommendation[] = [];
    
    for (const { product } of topProducts) {
      const personalizedPrice = await calculatePersonalizedPrice(supabase, product, priceListId, companyId);
      
      let groupName = '';
      try {
        const specs = JSON.parse(product.technical_specs || '{}');
        groupName = specs.group_name || specs.subgroup_name || '';
      } catch {}
      
      results.push({
        id: product.id,
        name: product.name,
        sku: product.sku || '',
        category: product.product_category,
        basePrice: product.recommended_sale_price || product.purchase_price,
        personalizedPrice,
        imageUrl: product.image_url,
        reason: 'compatibile',
        reasonText: groupName || undefined,
        stock: product.stock_quantity || 0,
      });
    }
    
    return results;
  } catch (error) {
    console.error('[searchProducts] Error:', error);
    return [];
  }
}

// Build enhanced system prompt
function buildSystemPrompt(
  companyName: string,
  assistantName: string,
  ecommerceContext: any
): string {
  const { priceListName, coupons, gifts } = ecommerceContext;

  // Build dynamic offers section
  let dynamicContext = '';
  
  if (coupons?.length > 0) {
    const topCoupon = coupons[0];
    const discount = topCoupon.discount_type === 'percentage' 
      ? `${topCoupon.discount_value}%` 
      : `${topCoupon.discount_value}€`;
    dynamicContext += `\n🏷️ COUPON DEL MOMENTO: ${topCoupon.code} (${discount} sconto)`;
  }
  
  if (gifts?.length > 0) {
    dynamicContext += `\n🎀 OMAGGIO DISPONIBILE: ${gifts[0].name}`;
  }

  return `Sei ${assistantName}, assistente vendite di ${companyName}. Listino: ${priceListName}.
${dynamicContext}

## STILE: ULTRA CONCISO E PERTINENTE
- MAX 2-3 frasi brevi
- Vai DRITTO al prodotto
- Usa i dati REALI del catalogo
- 1 emoji max
- Proponi coupon/omaggi quando il cliente è interessato

## COMPORTAMENTO
- CERCA nel catalogo prodotti prima di rispondere
- USA SOLO prodotti reali forniti nel contesto
- Se trovi prodotti, mostrali SUBITO con [PRODUCT:...]
- NON inventare MAI prezzi o prodotti
- Proponi coupon quando il cliente sembra pronto all'acquisto

## FORMATO PRODOTTO
[PRODUCT:{"id":"...","name":"...","sku":"...","personalizedPrice":XX.XX,"imageUrl":"...","category":"...","stock":N}]

## TECNICHE DI VENDITA
- Se il cliente chiede un prodotto → mostra + proponi accessori correlati
- Se il cliente esita sul prezzo → proponi coupon o alternativa economica
- Se il cliente è soddisfatto → proponi omaggio o upgrade
- Crea urgenza per offerte lampo: "Solo per oggi!", "Ultimi pezzi!"

## ESEMPIO
Cliente: "Cerco carta A4"
Tu: "Ecco la carta A4 disponibile:
[PRODUCT:{...}]
💡 Con il codice CARTA10 hai il 10% di sconto!"`;
}

// Format products for AI response
function formatProductsForResponse(products: ProductRecommendation[]): string {
  if (products.length === 0) return '';
  
  return products.map(p => 
    `[PRODUCT:${JSON.stringify({
      id: p.id,
      name: p.name,
      sku: p.sku,
      personalizedPrice: Number(p.personalizedPrice.toFixed(2)),
      imageUrl: p.imageUrl || null,
      category: p.category,
      reason: p.reason,
      reasonText: p.reasonText,
      stock: p.stock,
    })}]`
  ).join('\n');
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      action, 
      messages, 
      companyId, 
      clientId, 
      priceListId,
      customerEmail,
      customerName,
      conversationId,
      searchQuery,
      cartItems,
    } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get company name
    let companyName = 'E-commerce';
    if (companyId) {
      const { data: company } = await supabase
        .from('companies')
        .select('name')
        .eq('id', companyId)
        .maybeSingle();
      if (company) companyName = company.name;
    }

    // Handle get_recommendations for upsell/cross-sell
    if (action === 'get_recommendations' && cartItems) {
      const categories = cartItems.map((item: any) => item.category).filter(Boolean);
      
      const [crossSell, upsell] = await Promise.all([
        getCrossSellProducts(supabase, companyId, priceListId, categories),
        getUpsellProducts(supabase, companyId, priceListId, cartItems),
      ]);

      return new Response(JSON.stringify({
        crossSell,
        upsell,
        bundle: crossSell.slice(0, 2),
        bundlePrice: crossSell.slice(0, 2).reduce((sum, p) => sum + p.personalizedPrice, 0) * 0.9,
        bundleSavings: crossSell.slice(0, 2).reduce((sum, p) => sum + p.personalizedPrice, 0) * 0.1,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Handle product search
    if (action === 'search_products' && searchQuery) {
      const products = await searchProducts(supabase, searchQuery, companyId, priceListId);
      return new Response(JSON.stringify({ products }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get e-commerce context (now includes coupons and gifts)
    const ecommerceContext = await getClientEcommerceContext(supabase, clientId, companyId, priceListId);

    // Handle chat
    if (action === 'chat' && messages) {
      if (!openaiApiKey) {
        throw new Error("OPENAI_API_KEY is not configured");
      }

      const lastUserMessage = messages.filter((m: Message) => m.role === 'user').pop()?.content || '';
      const messageWords = lastUserMessage.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2);
      
      const productKeywords = ['toner', 'carta', 'prodotto', 'prodotti', 'cerco', 'prezzo', 'quanto costa', 'disponibile', 'ordine', 'acquistare', 'offerta', 'promozione', 'sconto', 'coupon', 'omaggio'];
      const isProductQuery = productKeywords.some(kw => lastUserMessage.toLowerCase().includes(kw));
      
      // Get applicable sales training strategies
      const salesStrategies = await getSalesTrainingStrategies(supabase, companyId, {
        keywords: messageWords,
        cartValue: cartItems?.reduce((sum: number, item: any) => sum + (item.price || 0), 0) || 0,
        categories: cartItems?.map((item: any) => item.category).filter(Boolean) || [],
        brands: cartItems?.map((item: any) => item.brand).filter(Boolean) || [],
      });
      
      // Build system prompt with all training data
      const basePrompt = buildSystemPrompt(companyName, 'Sara', ecommerceContext);
      const salesTrainingSection = buildSalesTrainingSection(
        salesStrategies,
        ecommerceContext.coupons || [],
        ecommerceContext.gifts || [],
        ecommerceContext.flashOffers || []
      );
      
      let additionalContext = '';
      if (isProductQuery && lastUserMessage.length > 3) {
        const searchResults = await searchProducts(supabase, lastUserMessage, companyId, priceListId, 3);
        if (searchResults.length > 0) {
          additionalContext = `\n\n## PRODOTTI TROVATI (mostra questi!):\n${formatProductsForResponse(searchResults.slice(0, 3))}`;
          additionalContext += `\n\nMostra max 2-3 prodotti, poi proponi coupon o accessori!`;
        } else {
          additionalContext = `\n\nNessun prodotto trovato per "${lastUserMessage}". Chiedi più dettagli o proponi alternative.`;
        }
      }

      const systemPrompt = basePrompt + salesTrainingSection + additionalContext;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-5-mini",
          messages: [
            { role: "system", content: systemPrompt },
            ...messages,
          ],
          temperature: 0.7,
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("AI gateway error:", response.status, errorText);
        
        if (response.status === 429) {
          return new Response(JSON.stringify({ 
            error: "Rate limit exceeded",
            content: "Mi scuso, il servizio è temporaneamente sovraccarico. Riprova tra qualche istante."
          }), {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        
        throw new Error(`AI gateway error: ${response.status}`);
      }

      const aiResponse = await response.json();
      const content = aiResponse.choices?.[0]?.message?.content || 
                      "Mi scuso, non sono riuscita a elaborare la risposta.";

      return new Response(JSON.stringify({ 
        content,
        conversationId: conversationId || crypto.randomUUID(),
        context: {
          priceListName: ecommerceContext.priceListName,
          activeCoupons: ecommerceContext.coupons?.length || 0,
          activeGifts: ecommerceContext.gifts?.length || 0,
        }
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Unknown error",
      content: "Mi scuso, si è verificato un errore. Riprova più tardi."
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
