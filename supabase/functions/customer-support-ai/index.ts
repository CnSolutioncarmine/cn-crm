import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type ContractStatus = 'active' | 'expired' | 'none' | 'not_found';

// Service price list structure
interface ServicePriceList {
  id: string;
  name: string;
  call_fee: number;
  hourly_rate_onsite: number;
  hourly_rate_lab: number;
  hourly_rate_remote: number;
  km_rate: number;
  km_threshold_free: number;
  min_billable_hours: number;
  overtime_multiplier: number;
  weekend_multiplier: number;
  holiday_multiplier: number;
}

interface MachineContext {
  machine: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
    installation_address: string | null;
    installation_city: string | null;
    model_id: string | null;
  } | null;
  client: {
    id: string;
    company_name: string;
    tier: string;
    decision_maker_name: string | null;
    company_id: string | null; // Added to auto-detect companyId for policies
  } | null;
  contract: {
    id: string;
    contract_number: string;
    contract_type: string;
    status: string;
    start_date: string;
    end_date: string;
    duration_months: number;
    monthly_fee: number;
    included_copies_bw: number;
    included_copies_color: number;
    extra_copy_cost_bw: number;
    extra_copy_cost_color: number;
    sla_type: string;
    toner_included: boolean;
    assistance_included: boolean;
    parts_included: boolean;
    billing_frequency: string;
    billing_day: number | null;
    auto_renewal: boolean;
    renewal_months: number | null;
    istat_indexed: boolean;
    istat_percentage: number | null;
    early_termination_penalty: number | null;
    notes: string | null;
    // Carnet fields
    carnet_hours: number | null;
    carnet_hours_used: number | null;
    carnet_hours_remaining: number | null;
    carnet_hourly_rate: number | null;
  } | null;
  contractStatus: ContractStatus;
  recentTickets: Array<{
    id: string;
    subject: string;
    status: string;
    created_at: string;
    resolution_notes: string | null;
    description: string | null;
    intervention_notes: string | null;
    closed_at: string | null;
    technician_name: string | null;
  }>;
  assistancePackages: Array<{
    id: string;
    name: string;
    description: string | null;
    features: string[] | null;
    price_display: string | null;
  }>;
  suggestedProblems: Array<{ label: string; value: string }>;
  // Documentation context
  documentation: {
    manualContent: string | null;
    wearComponents: Array<{
      name: string;
      type: string;
      notes: string | null;
    }>;
    knowledgeArticles: Array<{
      title: string;
      content: string;
    }>;
  };
  // Learned solutions from past tickets
  learnedSolutions: Array<{
    id: string;
    problem_description: string;
    solution_summary: string;
    detailed_steps: string | null;
    success_count: number;
  }>;
  // Video tutorials
  videoTutorials: Array<{
    id: string;
    title: string;
    description: string | null;
    video_url: string;
    thumbnail_url: string | null;
    duration_seconds: number | null;
  }>;
  // Service price list for paid interventions
  priceList: ServicePriceList | null;
  // Contract clauses and articles
  contractClauses: {
    included: Array<{ text: string }>;
    paid: Array<{ text: string }>;
    articles: Array<{ text: string }>;
  };
  // E-commerce context for product recommendations
  ecommerceContext: EcommerceContext | null;
}

// E-commerce context for personalized pricing and recommendations
interface EcommerceContext {
  salesPriceList: {
    id: string;
    name: string;
    global_markup_percent: number | null;
  } | null;
  recentOrders: Array<{
    id: string;
    order_number: string;
    created_at: string;
    total: number;
    status: string;
    items: Array<{
      product_name: string;
      quantity: number;
      unit_price: number;
    }>;
  }>;
  recommendedProducts: Array<{
    id: string;
    name: string;
    sku: string;
    category: string | null;
    basePrice: number;
    personalizedPrice: number;
    reason: 'frequente' | 'complementare' | 'promozione' | 'compatibile';
    imageUrl: string | null;
  }>;
  frequentCategories: string[];
  hasEcommerceAccess: boolean;
}

// AI Policy type
interface AIPolicy {
  id: string;
  name: string;
  policy_type: 'instruction' | 'restriction' | 'escalation' | 'response_template';
  policy_content: string;
  category: string;
  priority: number;
  applies_to_contract_types: string[] | null;
  applies_to_contract_status: string[] | null;
  applies_to_brands: string[] | null;
  applies_to_models: string[] | null;
  applies_to_serials: string[] | null;
}

// AI Gift Authorization type
interface AIGiftAuthorization {
  id: string;
  name: string;
  description: string | null;
  gift_type: string;
  gift_value: number | null;
  gift_value_type: string | null;
  max_value: number | null;
  ai_instructions: string;
  trigger_phrases: string[] | null;
  trigger_conditions: any;
  applies_to_contract_status: string[] | null;
  applies_to_contract_types: string[] | null;
  applies_to_client_tiers: string[] | null;
  min_client_age_months: number | null;
  max_uses_per_client: number | null;
  max_uses_per_month: number | null;
  current_month_uses: number | null;
  priority: number;
}

// ============ CACHING LAYER FOR PERFORMANCE OPTIMIZATION ============

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

// In-memory cache for the function instance (survives multiple requests in warm starts)
const memoryCache = new Map<string, CacheEntry<any>>();

// TTL settings (in milliseconds)
const CACHE_TTL = {
  price_list: 24 * 60 * 60 * 1000,   // 24 hours
  policies: 60 * 60 * 1000,          // 1 hour
  gifts: 60 * 60 * 1000,             // 1 hour
  packages: 6 * 60 * 60 * 1000,      // 6 hours
  clauses: 24 * 60 * 60 * 1000,      // 24 hours
};

// Get from cache with TTL check
function getFromMemoryCache<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data as T;
}

// Set cache with TTL
function setMemoryCache<T>(key: string, data: T, ttlMs: number): void {
  memoryCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
}

// Get cached price list or fetch from DB
async function getCachedPriceList(
  supabase: any,
  companyId: string,
  clientPriceListId?: string
): Promise<ServicePriceList | null> {
  const cacheKey = clientPriceListId 
    ? `price_list:${clientPriceListId}` 
    : `price_list:default:${companyId}`;
  
  // Check memory cache first
  const cached = getFromMemoryCache<ServicePriceList>(cacheKey);
  if (cached) {
    console.log(`[CACHE HIT] ${cacheKey}`);
    return cached;
  }

  // Check DB cache
  const { data: dbCache } = await supabase
    .from('ai_context_cache')
    .select('cache_data, expires_at')
    .eq('cache_key', cacheKey)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (dbCache?.cache_data) {
    console.log(`[DB CACHE HIT] ${cacheKey}`);
    setMemoryCache(cacheKey, dbCache.cache_data, CACHE_TTL.price_list);
    return dbCache.cache_data as ServicePriceList;
  }

  // Fetch from source
  console.log(`[CACHE MISS] ${cacheKey}`);
  let priceList: ServicePriceList | null = null;

  if (clientPriceListId) {
    const { data } = await supabase
      .from('service_price_lists')
      .select('id, name, call_fee, hourly_rate_onsite, hourly_rate_lab, hourly_rate_remote, km_rate, km_threshold_free, min_billable_hours, overtime_multiplier, weekend_multiplier, holiday_multiplier')
      .eq('id', clientPriceListId)
      .maybeSingle();
    priceList = data;
  }

  if (!priceList && companyId) {
    const { data } = await supabase
      .from('service_price_lists')
      .select('id, name, call_fee, hourly_rate_onsite, hourly_rate_lab, hourly_rate_remote, km_rate, km_threshold_free, min_billable_hours, overtime_multiplier, weekend_multiplier, holiday_multiplier')
      .eq('company_id', companyId)
      .eq('is_default', true)
      .maybeSingle();
    priceList = data;
  }

  if (priceList) {
    // Save to memory cache
    setMemoryCache(cacheKey, priceList, CACHE_TTL.price_list);
    
    // Save to DB cache (async, don't wait)
    supabase.from('ai_context_cache').upsert({
      company_id: companyId,
      cache_key: cacheKey,
      cache_type: 'price_list',
      cache_data: priceList,
      expires_at: new Date(Date.now() + CACHE_TTL.price_list).toISOString(),
    }, { onConflict: 'company_id,cache_key' }).then(() => {});
  }

  return priceList;
}

// Get cached assistance packages
async function getCachedAssistancePackages(
  supabase: any,
  companyId: string
): Promise<any[]> {
  const cacheKey = `packages:${companyId}`;
  
  const cached = getFromMemoryCache<any[]>(cacheKey);
  if (cached) {
    console.log(`[CACHE HIT] ${cacheKey}`);
    return cached;
  }

  const { data: dbCache } = await supabase
    .from('ai_context_cache')
    .select('cache_data, expires_at')
    .eq('cache_key', cacheKey)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (dbCache?.cache_data) {
    console.log(`[DB CACHE HIT] ${cacheKey}`);
    setMemoryCache(cacheKey, dbCache.cache_data, CACHE_TTL.packages);
    return dbCache.cache_data as any[];
  }

  console.log(`[CACHE MISS] ${cacheKey}`);
  const { data: packages } = await supabase
    .from('assistance_package_templates')
    .select('id, name, description, features, price_display')
    .eq('is_active', true)
    .eq('company_id', companyId)
    .order('sort_order', { ascending: true });

  const result = packages || [];
  
  if (result.length > 0) {
    setMemoryCache(cacheKey, result, CACHE_TTL.packages);
    supabase.from('ai_context_cache').upsert({
      company_id: companyId,
      cache_key: cacheKey,
      cache_type: 'packages',
      cache_data: result,
      expires_at: new Date(Date.now() + CACHE_TTL.packages).toISOString(),
    }, { onConflict: 'company_id,cache_key' }).then(() => {});
  }

  return result;
}

// Get cached policies (raw, filtering still happens per-request based on context)
async function getCachedPoliciesRaw(
  supabase: any,
  companyId: string
): Promise<AIPolicy[]> {
  const cacheKey = `policies:${companyId}`;
  
  const cached = getFromMemoryCache<AIPolicy[]>(cacheKey);
  if (cached) {
    console.log(`[CACHE HIT] ${cacheKey}`);
    return cached;
  }

  const { data: dbCache } = await supabase
    .from('ai_context_cache')
    .select('cache_data, expires_at')
    .eq('cache_key', cacheKey)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (dbCache?.cache_data) {
    console.log(`[DB CACHE HIT] ${cacheKey}`);
    setMemoryCache(cacheKey, dbCache.cache_data, CACHE_TTL.policies);
    return dbCache.cache_data as AIPolicy[];
  }

  console.log(`[CACHE MISS] ${cacheKey}`);
  const { data: policies } = await supabase
    .from('ai_chat_policies')
    .select('*')
    .eq('company_id', companyId)
    .eq('is_active', true)
    .order('priority', { ascending: true });

  const result = policies || [];
  
  if (result.length > 0) {
    setMemoryCache(cacheKey, result, CACHE_TTL.policies);
    supabase.from('ai_context_cache').upsert({
      company_id: companyId,
      cache_key: cacheKey,
      cache_type: 'policies',
      cache_data: result,
      expires_at: new Date(Date.now() + CACHE_TTL.policies).toISOString(),
    }, { onConflict: 'company_id,cache_key' }).then(() => {});
  }

  return result;
}

// Get cached gifts (raw, filtering still happens per-request)
async function getCachedGiftsRaw(
  supabase: any,
  companyId: string
): Promise<AIGiftAuthorization[]> {
  const cacheKey = `gifts:${companyId}`;
  
  const cached = getFromMemoryCache<AIGiftAuthorization[]>(cacheKey);
  if (cached) {
    console.log(`[CACHE HIT] ${cacheKey}`);
    return cached;
  }

  const { data: dbCache } = await supabase
    .from('ai_context_cache')
    .select('cache_data, expires_at')
    .eq('cache_key', cacheKey)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (dbCache?.cache_data) {
    console.log(`[DB CACHE HIT] ${cacheKey}`);
    setMemoryCache(cacheKey, dbCache.cache_data, CACHE_TTL.gifts);
    return dbCache.cache_data as AIGiftAuthorization[];
  }

  console.log(`[CACHE MISS] ${cacheKey}`);
  const { data: gifts } = await supabase
    .from('ai_gift_authorizations')
    .select('*')
    .eq('company_id', companyId)
    .eq('is_active', true)
    .order('priority', { ascending: true });

  const result = gifts || [];
  
  if (result.length > 0) {
    setMemoryCache(cacheKey, result, CACHE_TTL.gifts);
    supabase.from('ai_context_cache').upsert({
      company_id: companyId,
      cache_key: cacheKey,
      cache_type: 'gifts',
      cache_data: result,
      expires_at: new Date(Date.now() + CACHE_TTL.gifts).toISOString(),
    }, { onConflict: 'company_id,cache_key' }).then(() => {});
  }

  return result;
}

// ============ END CACHING LAYER ============

// Fetch applicable AI policies based on context (uses cache)
async function getApplicablePolicies(
  supabase: any,
  companyId: string,
  contractType?: string,
  contractStatus?: string,
  brand?: string,
  model?: string,
  serial?: string
): Promise<AIPolicy[]> {
  try {
    // Use cached policies instead of direct query
    const policies = await getCachedPoliciesRaw(supabase, companyId);
    
    if (!policies || policies.length === 0) return [];

    // Filter policies based on conditions
    return policies.filter((policy: AIPolicy) => {
      // Contract types filter
      if (policy.applies_to_contract_types && policy.applies_to_contract_types.length > 0) {
        if (!contractType || !policy.applies_to_contract_types.includes(contractType)) {
          return false;
        }
      }

      // Contract status filter
      if (policy.applies_to_contract_status && policy.applies_to_contract_status.length > 0) {
        const effectiveStatus = contractStatus || 'none';
        if (!policy.applies_to_contract_status.includes(effectiveStatus)) {
          return false;
        }
      }

      // Brands filter
      if (policy.applies_to_brands && policy.applies_to_brands.length > 0) {
        if (!brand || !policy.applies_to_brands.some(b => 
          b.toLowerCase() === brand.toLowerCase()
        )) {
          return false;
        }
      }

      // Models filter
      if (policy.applies_to_models && policy.applies_to_models.length > 0) {
        if (!model || !policy.applies_to_models.some(m => 
          model.toLowerCase().includes(m.toLowerCase())
        )) {
          return false;
        }
      }

      // Serials filter (exact match)
      if (policy.applies_to_serials && policy.applies_to_serials.length > 0) {
        if (!serial || !policy.applies_to_serials.includes(serial.toUpperCase())) {
          return false;
        }
      }

      return true;
    });
  } catch (error) {
    console.error('Error fetching AI policies:', error);
    return [];
  }
}

// Build policy instructions section for prompt - STRENGTHENED for mandatory compliance
function buildPoliciesSection(policies: AIPolicy[]): string {
  if (policies.length === 0) return '';

  const sections: string[] = [];
  sections.push('\n\n## ⚠️ REGOLE OBBLIGATORIE (MASSIMA PRIORITÀ)\n');
  sections.push('🔴 **ATTENZIONE**: Le seguenti regole hanno MASSIMA PRIORITÀ e DEVONO essere applicate PRIMA di qualsiasi escalation, apertura ticket o proposta di intervento:\n');

  let ruleIndex = 1;
  for (const policy of policies) {
    const typeLabel = {
      instruction: '📝 ISTRUZIONE OBBLIGATORIA',
      restriction: '🚫 RESTRIZIONE',
      escalation: '📞 REGOLA ESCALATION',
      response_template: '📋 TEMPLATE RISPOSTA'
    }[policy.policy_type] || 'REGOLA';

    sections.push(`\n### 🔴 REGOLA ${ruleIndex}: ${policy.name}`);
    sections.push(`**Tipo**: ${typeLabel}`);
    sections.push(`**DEVI SEGUIRE QUESTA REGOLA:**\n`);
    sections.push(policy.policy_content);
    sections.push('\n---');
    ruleIndex++;
  }

  sections.push('\n⚠️ **VERIFICA OBBLIGATORIA**: Prima di aprire un ticket, escalare a un operatore, o proporre un intervento tecnico, ASSICURATI di aver rispettato TUTTE le regole sopra elencate. Se una regola richiede di avvisare il cliente di costi o condizioni, DEVI farlo PRIMA di procedere.\n');

  return sections.join('\n');
}

// Fetch applicable AI gift authorizations based on context (uses cache)
async function getApplicableGifts(
  supabase: any,
  companyId: string,
  contractType?: string,
  contractStatus?: string,
  clientTier?: string,
  clientId?: string
): Promise<AIGiftAuthorization[]> {
  try {
    // Use cached gifts instead of direct query
    const gifts = await getCachedGiftsRaw(supabase, companyId);
    
    if (!gifts || gifts.length === 0) return [];

    const now = new Date();

    // Filter gifts based on conditions
    return gifts.filter((gift: AIGiftAuthorization) => {
      // Check validity period
      if (gift.valid_from && new Date(gift.valid_from) > now) return false;
      if (gift.valid_until && new Date(gift.valid_until) < now) return false;

      // Check monthly usage limit
      if (gift.max_uses_per_month && gift.current_month_uses && 
          gift.current_month_uses >= gift.max_uses_per_month) {
        return false;
      }

      // Contract status filter
      if (gift.applies_to_contract_status && gift.applies_to_contract_status.length > 0) {
        const effectiveStatus = contractStatus || 'none';
        if (!gift.applies_to_contract_status.includes(effectiveStatus)) {
          return false;
        }
      }

      // Contract types filter
      if (gift.applies_to_contract_types && gift.applies_to_contract_types.length > 0) {
        if (!contractType || !gift.applies_to_contract_types.includes(contractType)) {
          return false;
        }
      }

      // Client tier filter
      if (gift.applies_to_client_tiers && gift.applies_to_client_tiers.length > 0) {
        if (!clientTier || !gift.applies_to_client_tiers.includes(clientTier)) {
          return false;
        }
      }

      return true;
    });
  } catch (error) {
    console.error('Error fetching AI gift authorizations:', error);
    return [];
  }
}

// Build gift authorizations section for prompt
function buildGiftsSection(gifts: AIGiftAuthorization[]): string {
  if (gifts.length === 0) return '';

  const sections: string[] = [];
  sections.push('\n\n## 🎁 AUTORIZZAZIONI OMAGGI E PROMOZIONI\n');
  sections.push('Sei autorizzato a proporre i seguenti omaggi/sconti ai clienti che soddisfano le condizioni indicate:\n');

  for (const gift of gifts) {
    const giftTypeLabel = {
      'free_intervention': '🛠️ Intervento Gratuito',
      'discount_percentage': '💰 Sconto Percentuale',
      'discount_fixed': '💵 Sconto Fisso',
      'free_consumables': '🎨 Materiali Gratuiti',
      'bonus_hours': '⏱️ Ore Bonus',
      'extended_warranty': '🛡️ Garanzia Estesa',
      'priority_support': '⭐ Supporto Prioritario',
      'other': '🎁 Omaggio'
    }[gift.gift_type] || '🎁 Omaggio';

    const valueDisplay = gift.gift_value 
      ? (gift.gift_value_type === 'percentage' 
          ? `${gift.gift_value}%` 
          : gift.gift_value_type === 'hours'
            ? `${gift.gift_value} ore`
            : `€${gift.gift_value}`)
      : '';

    sections.push(`\n### ${giftTypeLabel}: ${gift.name}`);
    if (gift.description) {
      sections.push(`*${gift.description}*`);
    }
    if (valueDisplay) {
      sections.push(`**Valore**: ${valueDisplay}${gift.max_value ? ` (max €${gift.max_value})` : ''}`);
    }

    // Trigger phrases
    if (gift.trigger_phrases && gift.trigger_phrases.length > 0) {
      sections.push(`\n**Quando proporre** (se il cliente dice qualcosa di simile a):`);
      gift.trigger_phrases.forEach(phrase => {
        sections.push(`- "${phrase}"`);
      });
    }

    // AI Instructions
    sections.push(`\n**Come comportarti**:`);
    sections.push(gift.ai_instructions);

    // Limits
    const limits: string[] = [];
    if (gift.max_uses_per_client) {
      limits.push(`max ${gift.max_uses_per_client} volte per cliente`);
    }
    if (gift.max_uses_per_month && gift.current_month_uses !== null) {
      const remaining = gift.max_uses_per_month - (gift.current_month_uses || 0);
      limits.push(`${remaining} utilizzi rimanenti questo mese`);
    }
    if (limits.length > 0) {
      sections.push(`\n⚠️ **Limiti**: ${limits.join(', ')}`);
    }

    sections.push('\n---');
  }

  sections.push('\n💡 **IMPORTANTE**: Quando offri un omaggio, registra mentalmente che l\'hai proposto. Se il cliente accetta, conferma che l\'omaggio sarà applicato e verrà tracciato nel sistema.\n');

  return sections.join('\n');
}


// Server-side MPS message translation (lightweight subset)
const mpsEdgeTranslations: Record<string, string> = {
  "ready": "Pronta", "idle": "Inattiva", "printing": "In stampa",
  "warming up": "In riscaldamento", "power save": "Risparmio energetico",
  "sleep": "In sospensione", "offline": "Non in linea", "online": "In linea",
  "busy": "Occupata", "stopped": "Ferma", "error": "Errore",
  "jam": "Inceppamento carta", "paper jam": "Inceppamento carta",
  "cover open": "Coperchio aperto", "door open": "Sportello aperto",
  "toner empty": "Toner esaurito", "toner low": "Toner in esaurimento",
  "paper empty": "Carta esaurita", "replace toner": "Sostituire toner",
  "maintenance required": "Manutenzione necessaria",
  "service required": "Assistenza necessaria",
  "waste toner full": "Vaschetta recupero toner piena",
  "drum life over": "Tamburo esaurito",
};

function translateMPSMessageEdge(message: string | null | undefined): string {
  if (!message) return "";
  const trimmed = message.trim();
  if (!trimmed) return "";
  return mpsEdgeTranslations[trimmed.toLowerCase()] || trimmed;
}

interface MPSMonitorData {
  deviceStatus: string | null;
  panelMessage: string | null;
  lastErrorMessage: string | null;
  lastUpdate: string | null;
  tonerLevels: {
    black: number | null;
    cyan: number | null;
    magenta: number | null;
    yellow: number | null;
  };
  // Some providers expose consumables only via alert payloads; keep a structured list too.
  supplies?: Array<{
    supplyName: string;
    residualPercentage: number | null;
    forecastExhaustionDate: string | null;
    shippedDocumentNumber: string | null;
    shippedAt: string | null;
    supplyPartNumber: string | null;
  }>;
  counters: {
    mono: number | null;
    color: number | null;
  };
  monthlyVolume: {
    mono: number | null;
    color: number | null;
  };
  alerts: Array<{
    type: string;
    message: string;
  }>;
  tonerOrders: Array<{
    supplyName: string;
    status: string;
    createdAt: string;
    shippedAt: string | null;
  }>;
}

// Fetch MPS Monitor data for a machine
async function getMPSDataForMachine(supabase: any, machineId: string): Promise<MPSMonitorData | null> {
  try {
    // Get cached MPS data by machine_id
    const { data: mpsCache } = await supabase
      .from('mps_device_cache')
      .select('*')
      .eq('machine_id', machineId)
      .maybeSingle();

    if (!mpsCache) return null;

    // Get recent toner orders for this machine
    const { data: tonerOrders } = await supabase
      .from('toner_orders')
      .select('supply_name, status, created_at, shipped_at')
      .eq('machine_id', machineId)
      .in('status', ['pending', 'approved', 'ordered', 'shipped'])
      .order('created_at', { ascending: false })
      .limit(5);

    // Parse alerts from JSON if available
    let alerts: Array<{ type: string; message: string }> = [];
    let supplies: MPSMonitorData['supplies'] = [];

    if (mpsCache.alerts_data) {
      try {
        const alertsArray = Array.isArray(mpsCache.alerts_data) ? mpsCache.alerts_data : [];

        // Human-readable alerts (lightweight)
        alerts = alertsArray.map((a: any) => ({
          type: a.type || a.alertType || a.SupplyTypeDescriptionTranslated || a.SupplyTypeDescription || 'alert',
          message: a.message || a.description || a.Warning || a.ShippedSupplyDocumentNumber || ''
        })).slice(0, 5);

        // Structured consumables list (used when toner_* columns are null)
        supplies = alertsArray
          .filter((a: any) => typeof a.ActualResidualPercentage === 'number')
          .map((a: any) => ({
            supplyName: a.SupplyTypeDescriptionTranslated || a.SupplyTypeDescription || a.SupplyPartNumber || 'Materiale di consumo',
            residualPercentage: typeof a.ActualResidualPercentage === 'number' ? a.ActualResidualPercentage : null,
            forecastExhaustionDate: a.ForecastExhaustionExpectedDate || a.ExhaustedExpiration || null,
            shippedDocumentNumber: a.ShippedSupplyDocumentNumber || null,
            shippedAt: a.ShippedSupplyCreation || null,
            supplyPartNumber: a.SupplyPartNumber || null,
          }))
          .slice(0, 10);
      } catch (e) {
        console.error('Error parsing MPS alerts:', e);
      }
    }

    return {
      deviceStatus: mpsCache.device_status,
      panelMessage: mpsCache.panel_message,
      lastErrorMessage: mpsCache.last_error_message,
      lastUpdate: mpsCache.last_update,
      tonerLevels: {
        black: mpsCache.toner_black,
        cyan: mpsCache.toner_cyan,
        magenta: mpsCache.toner_magenta,
        yellow: mpsCache.toner_yellow
      },
      supplies,
      counters: {
        mono: mpsCache.counter_mono,
        color: mpsCache.counter_color
      },
      monthlyVolume: {
        mono: mpsCache.monthly_mono_volume,
        color: mpsCache.monthly_color_volume
      },
      alerts,
      tonerOrders: tonerOrders?.map((o: any) => ({
        supplyName: o.supply_name,
        status: o.status,
        createdAt: o.created_at,
        shippedAt: o.shipped_at
      })) || []
    };
  } catch (error) {
    console.error('Error fetching MPS data:', error);
    return null;
  }
}

// Build MPS context for AI prompt - ENHANCED with smart toner delivery detection
function buildMPSContextSection(mpsData: MPSMonitorData | null): string {
  if (!mpsData) return '';

  const sections: string[] = [];
  
  sections.push(`## 📊 Dati MPS Monitor in Tempo Reale`);
  
  // Device status
  if (mpsData.deviceStatus) {
    sections.push(`- **Stato dispositivo**: ${translateMPSMessageEdge(mpsData.deviceStatus)}`);
  }
  if (mpsData.panelMessage) {
    sections.push(`- **Messaggio pannello**: ${translateMPSMessageEdge(mpsData.panelMessage)}`);
  }
  if (mpsData.lastErrorMessage) {
    sections.push(`- ⚠️ **Ultimo errore**: ${translateMPSMessageEdge(mpsData.lastErrorMessage)}`);
  }
  if (mpsData.lastUpdate) {
    const lastUpdateDate = new Date(mpsData.lastUpdate);
    sections.push(`- **Ultimo aggiornamento**: ${lastUpdateDate.toLocaleString('it-IT')}`);
  }

  // Toner/ink levels
  const tonerInfo: string[] = [];
  if (mpsData.tonerLevels.black !== null) tonerInfo.push(`Nero: ${mpsData.tonerLevels.black}%`);
  if (mpsData.tonerLevels.cyan !== null) tonerInfo.push(`Ciano: ${mpsData.tonerLevels.cyan}%`);
  if (mpsData.tonerLevels.magenta !== null) tonerInfo.push(`Magenta: ${mpsData.tonerLevels.magenta}%`);
  if (mpsData.tonerLevels.yellow !== null) tonerInfo.push(`Giallo: ${mpsData.tonerLevels.yellow}%`);
  
  if (tonerInfo.length > 0) {
    sections.push(`\n### Livelli Toner/Inchiostro`);
    tonerInfo.forEach(t => sections.push(`- ${t}`));
    
    // Calculate estimated exhaustion based on 5000 pages per month avg
    const estimateExhaustion = (level: number | null, monthlyVol: number) => {
      if (level === null || monthlyVol === 0) return null;
      // Assume 5% toner = ~1000 pages on average
      const remainingPages = (level / 100) * 10000;
      const dailyVol = monthlyVol / 30;
      if (dailyVol <= 0) return null;
      const daysRemaining = Math.round(remainingPages / dailyVol);
      const exhaustionDate = new Date();
      exhaustionDate.setDate(exhaustionDate.getDate() + daysRemaining);
      return exhaustionDate.toLocaleDateString('it-IT');
    };

    const avgMonthly = (mpsData.monthlyVolume.mono || 0) + (mpsData.monthlyVolume.color || 0);
    if (avgMonthly > 0 && mpsData.tonerLevels.black !== null) {
      const blackExhaust = estimateExhaustion(mpsData.tonerLevels.black, avgMonthly);
      if (blackExhaust) {
        sections.push(`- **Data esaurimento stimata (Nero)**: ${blackExhaust} (stim.)`);
      }
    }
  } else if (mpsData.supplies && mpsData.supplies.length > 0) {
    // Fallback: many MPS payloads expose consumables via alerts_data only
    sections.push(`\n### Livelli Toner/Inchiostro (da monitoraggio)`);
    mpsData.supplies.forEach(s => {
      const pct = s.residualPercentage !== null ? `${s.residualPercentage}%` : 'N/D';
      const forecast = s.forecastExhaustionDate ? ` • esaurimento stimato: ${new Date(s.forecastExhaustionDate).toLocaleDateString('it-IT')}` : '';
      const shipped = s.shippedDocumentNumber ? ` • ultima spedizione: ${s.shippedDocumentNumber}${s.shippedAt ? ` (${new Date(s.shippedAt).toLocaleDateString('it-IT')})` : ''}` : '';
      const part = s.supplyPartNumber ? ` (${s.supplyPartNumber})` : '';
      sections.push(`- ${s.supplyName}${part}: ${pct}${forecast}${shipped}`);
    });
  }

  // Counters
  if (mpsData.counters.mono !== null || mpsData.counters.color !== null) {
    sections.push(`\n### Contatori`);
    if (mpsData.counters.mono !== null) sections.push(`- B/N: ${mpsData.counters.mono.toLocaleString('it-IT')} pagine`);
    if (mpsData.counters.color !== null) sections.push(`- Colore: ${mpsData.counters.color.toLocaleString('it-IT')} pagine`);
  }

  // Monthly volume
  if (mpsData.monthlyVolume.mono !== null || mpsData.monthlyVolume.color !== null) {
    sections.push(`\n### Volume Mensile Medio`);
    if (mpsData.monthlyVolume.mono !== null) sections.push(`- B/N: ${mpsData.monthlyVolume.mono.toLocaleString('it-IT')} pagine/mese`);
    if (mpsData.monthlyVolume.color !== null) sections.push(`- Colore: ${mpsData.monthlyVolume.color.toLocaleString('it-IT')} pagine/mese`);
  }

  // Active alerts
  if (mpsData.alerts.length > 0) {
    sections.push(`\n### ⚠️ Alert Attivi`);
    mpsData.alerts.forEach(a => sections.push(`- **${a.type}**: ${a.message}`));
  }

  // Toner orders
  if (mpsData.tonerOrders.length > 0) {
    sections.push(`\n### 📦 Ordini Materiali di Consumo`);
    mpsData.tonerOrders.forEach(o => {
      const statusEmoji = o.status === 'shipped' ? '🚚' : o.status === 'ordered' ? '📋' : '⏳';
      const shippedInfo = o.shippedAt ? ` - Spedito il ${new Date(o.shippedAt).toLocaleDateString('it-IT')}` : '';
      sections.push(`- ${statusEmoji} ${o.supplyName}: ${o.status}${shippedInfo}`);
    });
  }

  // Check for recent deliveries in the last 30 days (for smart toner logic)
  const recentDeliveries: string[] = [];
  if (mpsData.supplies) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    mpsData.supplies.forEach(s => {
      if (s.shippedAt && s.shippedDocumentNumber) {
        const shippedDate = new Date(s.shippedAt);
        if (shippedDate >= thirtyDaysAgo) {
          recentDeliveries.push(`- **${s.supplyName}**: DDT n. ${s.shippedDocumentNumber} del ${shippedDate.toLocaleDateString('it-IT')}`);
        }
      }
    });
  }
  
  if (mpsData.tonerOrders && mpsData.tonerOrders.length > 0) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    mpsData.tonerOrders.forEach(o => {
      if (o.shippedAt && o.status === 'shipped') {
        const shippedDate = new Date(o.shippedAt);
        if (shippedDate >= thirtyDaysAgo) {
          recentDeliveries.push(`- **${o.supplyName}**: spedito il ${shippedDate.toLocaleDateString('it-IT')}`);
        }
      }
    });
  }

  if (recentDeliveries.length > 0) {
    sections.push(`\n### 🚚 CONSEGNE RECENTI (ultimi 30 giorni)`);
    sections.push(`⚠️ **IMPORTANTE**: Prima di escalare a logistica, verifica se il cliente ha già ricevuto questi materiali!`);
    recentDeliveries.forEach(d => sections.push(d));
  }

  // Add intelligent toner handling instructions
  sections.push(`\n## 📦 LOGICA INTELLIGENTE TONER/MATERIALI

### REGOLA FONDAMENTALE
Quando il cliente chiede toner o materiali di consumo:

1. **SE HAI CONSEGNE RECENTI** (DDT negli ultimi 30 giorni):
   → Rispondi: "Dai nostri dati risulta che il materiale ti è stato consegnato il [DATA] (DDT n. [NUMERO]). Potresti verificare se è già arrivato? A volte capita che sia in magazzino o nella zona ricezione."
   
2. **SE IL CLIENTE INSISTE** che non ha ricevuto nulla:
   → Rispondi: "Capisco. Verifico meglio con il reparto logistica. Posso passare la segnalazione?"
   
3. **SOLO DOPO CONFERMA** del cliente → escalation a logistica

### ❌ NON FARE
- Non proporre subito escalation logistica se c'è DDT recente
- Non dire "posso passare la richiesta" come prima opzione
- Non ignorare i dati MPS sulle spedizioni

### ✅ FARE
- Mostra sempre le date di spedizione dal MPS
- Chiedi PRIMA di verificare in loco
- Solo dopo conferma negativa → escalation`);

  return sections.join('\n');
}

// Department classification for escalation routing
type DepartmentType = 'tecnico' | 'amministrativo' | 'logistica' | 'commerciale' | 'support';

interface DepartmentClassification {
  department: DepartmentType;
  confidence: number;
  keywords: string[];
}

function classifyDepartment(messages: Array<{ role: string; content: string }>): DepartmentClassification {
  // Combine all messages for analysis
  const allContent = messages.map(m => m.content.toLowerCase()).join(' ');
  
  // Department keyword mappings with weights
  const departmentKeywords: Record<DepartmentType, { keywords: string[]; weight: number }[]> = {
    amministrativo: [
      { keywords: ['fattura', 'fatture', 'fatturazione', 'invoice'], weight: 3 },
      { keywords: ['pagamento', 'pagamenti', 'bonifico', 'payment'], weight: 3 },
      { keywords: ['preventivo', 'quotazione', 'quote'], weight: 2 },
      { keywords: ['riba', 'scadenza', 'sollecito'], weight: 3 },
      { keywords: ['costo', 'costi', 'prezzo', 'prezzi', 'importo'], weight: 2 },
      { keywords: ['credito', 'debito', 'saldo'], weight: 3 },
      { keywords: ['estratto conto', 'stato pagamenti'], weight: 3 },
      { keywords: ['ddt', 'documento di trasporto'], weight: 1 },
      { keywords: ['canone', 'canoni', 'rata', 'rate'], weight: 2 },
      { keywords: ['rimborso', 'nota credito'], weight: 3 },
    ],
    logistica: [
      { keywords: ['spedizione', 'spedizioni', 'tracking', 'tracciamento'], weight: 3 },
      { keywords: ['consegna', 'consegne', 'delivery'], weight: 3 },
      { keywords: ['toner', 'inchiostro', 'cartuccia', 'cartucce'], weight: 2 },
      { keywords: ['ordine toner', 'richiesta toner'], weight: 3 },
      { keywords: ['materiale', 'materiali', 'consumabili', 'ricambi'], weight: 2 },
      { keywords: ['corriere', 'pacco', 'collo'], weight: 3 },
      { keywords: ['indirizzo consegna', 'destinazione'], weight: 2 },
      { keywords: ['ritiro', 'reso', 'restituire'], weight: 2 },
      { keywords: ['giacenza', 'magazzino', 'disponibilità'], weight: 2 },
      { keywords: ['ddt', 'bolla', 'bolle'], weight: 2 },
    ],
    commerciale: [
      { keywords: ['contratto', 'contratti', 'rinnovo'], weight: 2 },
      { keywords: ['offerta', 'proposta commerciale'], weight: 3 },
      { keywords: ['listino', 'listini', 'sconti'], weight: 3 },
      { keywords: ['nuovo cliente', 'nuova macchina'], weight: 2 },
      { keywords: ['preventivo', 'quotazione'], weight: 2 },
      { keywords: ['noleggio', 'acquisto', 'leasing'], weight: 2 },
      { keywords: ['upgrade', 'sostituzione macchina'], weight: 2 },
    ],
    tecnico: [
      { keywords: ['errore', 'error', 'guasto', 'rotto'], weight: 3 },
      { keywords: ['inceppamento', 'jam', 'carta bloccata'], weight: 3 },
      { keywords: ['non stampa', 'non funziona', 'non parte'], weight: 3 },
      { keywords: ['qualità stampa', 'strisce', 'sbiadito'], weight: 3 },
      { keywords: ['scanner', 'scansione', 'copia', 'copiare'], weight: 2 },
      { keywords: ['display', 'messaggio', 'codice errore'], weight: 3 },
      { keywords: ['manutenzione', 'pulizia', 'intervento'], weight: 2 },
      { keywords: ['configurazione', 'rete', 'driver'], weight: 2 },
      { keywords: ['tecnico', 'riparazione', 'assistenza tecnica'], weight: 3 },
    ],
    support: [
      { keywords: ['aiuto', 'help', 'supporto'], weight: 1 },
      { keywords: ['informazioni', 'info'], weight: 1 },
    ],
  };

  // Calculate scores for each department
  const scores: Record<DepartmentType, { score: number; matched: string[] }> = {
    amministrativo: { score: 0, matched: [] },
    logistica: { score: 0, matched: [] },
    commerciale: { score: 0, matched: [] },
    tecnico: { score: 0, matched: [] },
    support: { score: 0, matched: [] },
  };

  for (const [dept, keywordGroups] of Object.entries(departmentKeywords)) {
    for (const group of keywordGroups) {
      for (const keyword of group.keywords) {
        if (allContent.includes(keyword)) {
          scores[dept as DepartmentType].score += group.weight;
          if (!scores[dept as DepartmentType].matched.includes(keyword)) {
            scores[dept as DepartmentType].matched.push(keyword);
          }
        }
      }
    }
  }

  // Find the department with highest score
  let maxDept: DepartmentType = 'support';
  let maxScore = 0;
  
  for (const [dept, data] of Object.entries(scores)) {
    if (data.score > maxScore) {
      maxScore = data.score;
      maxDept = dept as DepartmentType;
    }
  }

  // Calculate confidence (0-1)
  const totalScore = Object.values(scores).reduce((sum, d) => sum + d.score, 0);
  const confidence = totalScore > 0 ? maxScore / totalScore : 0.5;

  return {
    department: maxDept,
    confidence,
    keywords: scores[maxDept].matched,
  };
}

// Department display names in Italian
const DEPARTMENT_NAMES: Record<DepartmentType, string> = {
  tecnico: 'Reparto Tecnico',
  amministrativo: 'Ufficio Amministrativo',
  logistica: 'Reparto Logistica',
  commerciale: 'Ufficio Commerciale',
  support: 'Supporto Clienti',
};

const DEPARTMENT_DESCRIPTIONS: Record<DepartmentType, string> = {
  tecnico: 'per interventi tecnici e riparazioni',
  amministrativo: 'per fatture, pagamenti e questioni contabili',
  logistica: 'per spedizioni toner, materiali e consegne',
  commerciale: 'per contratti, offerte e preventivi',
  support: 'per assistenza generale',
};


function generateSuggestedProblems(context: MachineContext): Array<{ label: string; value: string }> {
  const problems: Array<{ label: string; value: string }> = [];
  
  // Base problems for all machines
  const baseProblems = [
    { label: '🖨️ Non stampa', value: 'La stampante non stampa' },
    { label: '📄 Carta inceppata', value: 'Ho un inceppamento carta' },
    { label: '🎨 Qualità scarsa', value: 'La qualità di stampa è scadente' },
    { label: '📠 Scanner', value: 'Lo scanner non funziona' },
    { label: '⚠️ Errore display', value: 'C\'è un errore sul display della macchina' },
  ];

  // Check recent tickets for recurring issues
  const recentSubjects = context.recentTickets.map(t => t.subject.toLowerCase());
  
  // Add problems based on recent tickets
  if (recentSubjects.some(s => s.includes('toner') || s.includes('inchiostro'))) {
    problems.push({ label: '🎨 Toner/Inchiostro', value: 'Ho problemi con toner o inchiostro' });
  }
  if (recentSubjects.some(s => s.includes('rete') || s.includes('wifi') || s.includes('network'))) {
    problems.push({ label: '🌐 Connessione rete', value: 'La macchina non si connette alla rete' });
  }
  if (recentSubjects.some(s => s.includes('driver') || s.includes('installazione'))) {
    problems.push({ label: '💻 Driver/Software', value: 'Ho problemi con driver o configurazione' });
  }

  // Add base problems not already covered
  for (const bp of baseProblems) {
    if (!problems.some(p => p.value === bp.value) && problems.length < 5) {
      problems.push(bp);
    }
  }

  return problems.slice(0, 5);
}

// NEW: Fetch documentation for a specific machine model
async function getModelDocumentation(
  supabase: any, 
  brand: string, 
  model: string, 
  companyId?: string,
  userProblem?: string
): Promise<MachineContext['documentation']> {
  const documentation: MachineContext['documentation'] = {
    manualContent: null,
    wearComponents: [],
    knowledgeArticles: []
  };

  try {
    // 1. Find the machine model in the database
    let modelQuery = supabase
      .from('machine_models')
      .select('id, brand, model, technical_notes')
      .ilike('brand', brand)
      .ilike('model', model);

    if (companyId) {
      modelQuery = modelQuery.or(`company_id.eq.${companyId},company_id.is.null`);
    }

    const { data: machineModel } = await modelQuery.maybeSingle();

    if (machineModel) {
      // 2. Get the service manual content (parsed)
      const { data: manuals } = await supabase
        .from('model_manuals')
        .select('manual_type, parsed_content, description')
        .eq('model_id', machineModel.id)
        .eq('extraction_status', 'completed')
        .order('manual_type');

      if (manuals && manuals.length > 0) {
        // Combine relevant manual content (prioritize service manual)
        const serviceManual = manuals.find((m: any) => m.manual_type === 'service');
        const userManual = manuals.find((m: any) => m.manual_type === 'user');
        
        let relevantContent = '';
        
        // If we have a user problem, try to extract relevant sections
        if (userProblem && serviceManual?.parsed_content) {
          relevantContent = extractRelevantSections(serviceManual.parsed_content, userProblem);
        } else if (serviceManual?.parsed_content) {
          // Take first 5000 chars of service manual for general context
          relevantContent = serviceManual.parsed_content.substring(0, 5000);
        } else if (userManual?.parsed_content) {
          relevantContent = userManual.parsed_content.substring(0, 3000);
        }

        // Add technical notes from model
        if (machineModel.technical_notes) {
          relevantContent = `## Note Tecniche\n${machineModel.technical_notes}\n\n${relevantContent}`;
        }

        documentation.manualContent = relevantContent || null;
      }

      // 3. Get wear components for this model
      const { data: wearComponents } = await supabase
        .from('model_wear_components')
        .select('component_name, component_type, replacement_notes, lifecycle_pages, lifecycle_months')
        .eq('model_id', machineModel.id)
        .limit(15);

      if (wearComponents) {
        documentation.wearComponents = wearComponents.map((c: any) => ({
          name: c.component_name,
          type: c.component_type,
          notes: c.replacement_notes,
          lifecyclePages: c.lifecycle_pages,
          lifecycleMonths: c.lifecycle_months
        }));
      }
    }

    // 4. Search knowledge base for relevant articles
    if (userProblem) {
      let kbQuery = supabase
        .from('knowledge_base_articles')
        .select('title, content, excerpt, category')
        .eq('is_draft', false)
        .eq('is_public', true)
        .limit(3);

      // Try to match by brand or problem keywords
      const problemKeywords = userProblem.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      
      if (problemKeywords.length > 0) {
        // Search in title or content (simple text search)
        const searchTerms = problemKeywords.slice(0, 3).join(' | ');
        kbQuery = kbQuery.or(
          `title.ilike.%${problemKeywords[0]}%,content.ilike.%${problemKeywords[0]}%`
        );
      }

      // Also try to match by machine brand
      const { data: articles } = await supabase
        .from('knowledge_base_articles')
        .select('title, content, excerpt, category')
        .eq('is_draft', false)
        .eq('is_public', true)
        .or(`related_machine_brands.cs.{${brand}},related_machine_models.cs.{${model}}`)
        .limit(3);

      if (articles && articles.length > 0) {
        documentation.knowledgeArticles = articles.map((a: any) => ({
          title: a.title,
          content: a.excerpt || a.content?.substring(0, 500) || ''
        }));
      }
    }

  } catch (error) {
    console.error('Error fetching documentation:', error);
  }

  return documentation;
}

// Extract relevant sections from manual based on user problem
function extractRelevantSections(manualContent: string, problem: string): string {
  const problemLower = problem.toLowerCase();
  const sections: string[] = [];
  
  // Keywords mapping to manual sections
  const keywordSections: Record<string, string[]> = {
    'carta': ['paper', 'jam', 'inceppamento', 'feed', 'cassette', 'tray', 'carta'],
    'inceppamento': ['jam', 'paper jam', 'inceppamento', 'remove paper', 'clear jam'],
    'stampa': ['print', 'printing', 'stampa', 'quality', 'qualità'],
    'qualità': ['quality', 'qualità', 'banding', 'streaks', 'fading', 'sbiadito'],
    'scanner': ['scan', 'scanner', 'adf', 'flatbed', 'scansione'],
    'toner': ['toner', 'ink', 'cartridge', 'inchiostro', 'cartuccia'],
    'errore': ['error', 'errore', 'fault', 'warning', 'troubleshoot'],
    'rete': ['network', 'wifi', 'ethernet', 'ip', 'connection', 'rete', 'connessione'],
    'driver': ['driver', 'software', 'install', 'setup', 'configurazione']
  };

  // Find matching section keywords
  const matchingKeywords: string[] = [];
  for (const [key, values] of Object.entries(keywordSections)) {
    if (problemLower.includes(key) || values.some(v => problemLower.includes(v))) {
      matchingKeywords.push(...values);
    }
  }

  if (matchingKeywords.length === 0) {
    // Return troubleshooting section if no specific match
    matchingKeywords.push('troubleshoot', 'risoluzione', 'problem');
  }

  // Split content into sections and find relevant ones
  const lines = manualContent.split('\n');
  let currentSection = '';
  let isRelevant = false;
  let charsCollected = 0;
  const maxChars = 4000;

  for (const line of lines) {
    // Detect section headers (lines with all caps or starting with ##)
    const isHeader = line.match(/^[A-Z\s]{10,}$/) || line.startsWith('##') || line.match(/^\d+\.\s+[A-Z]/);
    
    if (isHeader) {
      if (isRelevant && currentSection.trim()) {
        sections.push(currentSection.trim());
        charsCollected += currentSection.length;
      }
      currentSection = line + '\n';
      isRelevant = matchingKeywords.some(kw => 
        line.toLowerCase().includes(kw.toLowerCase())
      );
    } else if (isRelevant) {
      currentSection += line + '\n';
    }

    if (charsCollected > maxChars) break;
  }

  // Add last section if relevant
  if (isRelevant && currentSection.trim() && charsCollected < maxChars) {
    sections.push(currentSection.trim());
  }

  return sections.join('\n\n---\n\n');
}

// Fetch contract clauses and articles from database
async function getContractClausesForAI(
  supabase: any,
  contractId: string | null,
  contractClauses: any,
  companyId: string,
  contractType: string
): Promise<{ included: Array<{ text: string }>; paid: Array<{ text: string }>; articles: Array<{ text: string }> }> {
  const result = { included: [] as Array<{ text: string }>, paid: [] as Array<{ text: string }>, articles: [] as Array<{ text: string }> };
  
  if (!companyId) return result;

  try {
    // Fetch default clauses from database
    const { data: defaultClauses, error } = await supabase
      .from('contract_default_clauses')
      .select('id, text, category, default_enabled, sort_order, contract_types')
      .eq('company_id', companyId)
      .order('sort_order', { ascending: true });

    if (error || !defaultClauses) return result;

    // Filter by contract type
    const filteredClauses = defaultClauses.filter((clause: any) => {
      const types = clause.contract_types as string[] | null;
      return !types || types.length === 0 || types.includes(contractType);
    });

    // Parse saved clauses overrides from contract
    let savedOverrides: any[] = [];
    if (contractClauses && typeof contractClauses === 'object') {
      if ('clauses' in contractClauses) {
        savedOverrides = contractClauses.clauses || [];
      } else if (Array.isArray(contractClauses)) {
        savedOverrides = contractClauses; // Legacy format
      }
    }

    // Process each default clause
    for (const clause of filteredClauses) {
      const override = savedOverrides.find((c: any) => c.id === clause.id && !c.is_custom);
      const isEnabled = override?.enabled ?? clause.default_enabled;
      
      if (!isEnabled) continue;

      const text = override?.text_override || clause.text;
      
      if (clause.category === 'included') {
        result.included.push({ text });
      } else if (clause.category === 'paid') {
        result.paid.push({ text });
      } else if (clause.category === 'article') {
        result.articles.push({ text });
      }
    }

    // Add custom clauses
    const customClauses = savedOverrides.filter((c: any) => c.is_custom && c.enabled);
    for (const custom of customClauses) {
      if (custom.category === 'included') {
        result.included.push({ text: custom.text });
      } else if (custom.category === 'paid') {
        result.paid.push({ text: custom.text });
      } else if (custom.category === 'article') {
        result.articles.push({ text: custom.text });
      }
    }

    console.log(`[clauses] Loaded ${result.included.length} included, ${result.paid.length} paid, ${result.articles.length} articles`);
  } catch (e) {
    console.error('Error loading contract clauses:', e);
  }

  return result;
}

// Build clauses section for AI prompt
function buildContractClausesSection(clauses: { included: Array<{ text: string }>; paid: Array<{ text: string }>; articles: Array<{ text: string }> }): string {
  if (clauses.included.length === 0 && clauses.paid.length === 0 && clauses.articles.length === 0) {
    return '';
  }

  const sections: string[] = [];
  sections.push('\n## 📋 CLAUSOLE E CONDIZIONI CONTRATTUALI\n');
  sections.push('Queste sono le clausole specifiche del contratto del cliente. USA QUESTE INFORMAZIONI per rispondere a domande su recesso, penali, condizioni, garanzie, ecc.\n');

  if (clauses.included.length > 0) {
    sections.push('### ✅ Servizi Inclusi nel Contratto');
    clauses.included.forEach((c, i) => {
      sections.push(`${i + 1}. ${c.text}`);
    });
  }

  if (clauses.paid.length > 0) {
    sections.push('\n### 💰 Servizi a Pagamento Extra');
    clauses.paid.forEach((c, i) => {
      sections.push(`${i + 1}. ${c.text}`);
    });
  }

  if (clauses.articles.length > 0) {
    sections.push('\n### 📜 Articoli Contrattuali');
    sections.push('**IMPORTANTE**: Quando il cliente chiede informazioni su penali, recesso, disdetta, garanzie, responsabilità, obblighi, condizioni generali, USA QUESTI ARTICOLI per fornire informazioni accurate:\n');
    clauses.articles.forEach((c, i) => {
      sections.push(`${c.text}\n`);
    });
  }

  sections.push('\n---\n');
  return sections.join('\n');
}

// ============ E-COMMERCE CONTEXT AND RECOMMENDATIONS ============

// Get client's e-commerce context with personalized pricing
async function getClientEcommerceContext(
  supabase: any,
  clientId: string,
  companyId: string
): Promise<EcommerceContext | null> {
  try {
    // 1. Get client's sales price list
    const { data: client } = await supabase
      .from('clients')
      .select(`
        id,
        sales_price_list_id,
        sales_price_list:price_lists!clients_sales_price_list_id_fkey(
          id, name, global_markup_percent
        )
      `)
      .eq('id', clientId)
      .single();

    if (!client) {
      console.log('[ecommerceContext] Client not found:', clientId);
      return null;
    }

    const salesPriceList = client.sales_price_list || null;

    // 2. Get recent orders for this client
    const { data: orders } = await supabase
      .from('ecommerce_orders')
      .select(`
        id, order_number, created_at, total, status,
        items:ecommerce_order_items(product_name, quantity, unit_price)
      `)
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(5);

    const recentOrders = (orders || []).map((o: any) => ({
      id: o.id,
      order_number: o.order_number,
      created_at: o.created_at,
      total: o.total,
      status: o.status,
      items: o.items || []
    }));

    // 3. Extract frequent categories from recent orders
    const categoryCount: Record<string, number> = {};
    for (const order of recentOrders) {
      for (const item of order.items) {
        // Get product category from name pattern or look up
        const category = extractCategoryFromProduct(item.product_name);
        if (category) {
          categoryCount[category] = (categoryCount[category] || 0) + item.quantity;
        }
      }
    }
    const frequentCategories = Object.entries(categoryCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([cat]) => cat);

    // 4. Get recommended products based on frequent categories and past purchases
    const recommendedProducts = await getRecommendedProducts(
      supabase, 
      clientId, 
      companyId, 
      frequentCategories,
      salesPriceList?.id
    );

    return {
      salesPriceList,
      recentOrders,
      recommendedProducts,
      frequentCategories,
      hasEcommerceAccess: true
    };
  } catch (error) {
    console.error('[ecommerceContext] Error:', error);
    return null;
  }
}

// Extract category from product name (heuristic)
function extractCategoryFromProduct(productName: string): string | null {
  const name = productName.toLowerCase();
  if (name.includes('toner') || name.includes('cartuccia') || name.includes('ink')) return 'Toner & Inchiostri';
  if (name.includes('carta') || name.includes('paper') || name.includes('risma')) return 'Carta';
  if (name.includes('drum') || name.includes('tamburo')) return 'Drum & Tamburi';
  if (name.includes('fusore') || name.includes('fuser')) return 'Fusori';
  if (name.includes('graffette') || name.includes('staple')) return 'Accessori';
  return null;
}

// Get personalized product recommendations
async function getRecommendedProducts(
  supabase: any,
  clientId: string,
  companyId: string,
  frequentCategories: string[],
  priceListId?: string
): Promise<EcommerceContext['recommendedProducts']> {
  const recommendations: EcommerceContext['recommendedProducts'] = [];
  
  try {
    // Get products from frequent categories or bestsellers
    let productsQuery = supabase
      .from('products')
      .select('id, name, sku, category, purchase_price, sale_price, image_url, brand')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .eq('show_in_ecommerce', true)
      .limit(10);

    if (frequentCategories.length > 0) {
      productsQuery = productsQuery.in('category', frequentCategories);
    }

    const { data: products } = await productsQuery;

    if (!products || products.length === 0) {
      // Fallback to any available products
      const { data: fallbackProducts } = await supabase
        .from('products')
        .select('id, name, sku, category, purchase_price, sale_price, image_url, brand')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .eq('show_in_ecommerce', true)
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (fallbackProducts) {
        for (const product of fallbackProducts) {
          const personalizedPrice = await calculatePersonalizedPrice(supabase, product, priceListId, companyId);
          recommendations.push({
            id: product.id,
            name: product.name,
            sku: product.sku || '',
            category: product.category,
            basePrice: product.sale_price || product.purchase_price || 0,
            personalizedPrice,
            reason: 'promozione',
            imageUrl: product.image_url
          });
        }
      }
      return recommendations;
    }

    for (const product of products) {
      const personalizedPrice = await calculatePersonalizedPrice(supabase, product, priceListId, companyId);
      const reason = frequentCategories.includes(product.category) ? 'frequente' : 'complementare';
      
      recommendations.push({
        id: product.id,
        name: product.name,
        sku: product.sku || '',
        category: product.category,
        basePrice: product.sale_price || product.purchase_price || 0,
        personalizedPrice,
        reason,
        imageUrl: product.image_url
      });
    }

    return recommendations.slice(0, 5);
  } catch (error) {
    console.error('[getRecommendedProducts] Error:', error);
    return [];
  }
}

// Calculate personalized price based on client's price list
async function calculatePersonalizedPrice(
  supabase: any,
  product: any,
  priceListId: string | undefined,
  companyId: string
): Promise<number> {
  const basePrice = product.sale_price || product.purchase_price || 0;
  
  if (!priceListId) {
    // Apply default markup from ecommerce settings
    const { data: settings } = await supabase
      .from('ecommerce_settings')
      .select('default_markup_percent')
      .eq('company_id', companyId)
      .single();
    
    const markup = settings?.default_markup_percent || 30;
    return basePrice * (1 + markup / 100);
  }

  try {
    // 1. Check specific price in price_list_items
    const { data: priceItem } = await supabase
      .from('price_list_items')
      .select('unit_price, discount_percent')
      .eq('price_list_id', priceListId)
      .eq('product_id', product.id)
      .maybeSingle();

    if (priceItem) {
      const discount = priceItem.discount_percent || 0;
      return priceItem.unit_price * (1 - discount / 100);
    }

    // 2. Check markup rules for this price list
    const { data: markupRules } = await supabase
      .from('price_list_markup_rules')
      .select('rule_type, rule_value, markup_percent, discount_percent')
      .eq('price_list_id', priceListId)
      .eq('is_active', true)
      .order('priority', { ascending: true });

    if (markupRules && markupRules.length > 0) {
      for (const rule of markupRules) {
        let matches = false;
        
        if (rule.rule_type === 'category' && product.category === rule.rule_value) {
          matches = true;
        } else if (rule.rule_type === 'brand' && product.brand?.toLowerCase() === rule.rule_value?.toLowerCase()) {
          matches = true;
        } else if (rule.rule_type === 'sku' && product.sku === rule.rule_value) {
          matches = true;
        }

        if (matches) {
          const markup = rule.markup_percent || 0;
          const discount = rule.discount_percent || 0;
          return basePrice * (1 + markup / 100) * (1 - discount / 100);
        }
      }
    }

    // 3. Fallback to global markup from price list
    const { data: priceList } = await supabase
      .from('price_lists')
      .select('global_markup_percent')
      .eq('id', priceListId)
      .single();

    if (priceList?.global_markup_percent) {
      return basePrice * (1 + priceList.global_markup_percent / 100);
    }

    return basePrice;
  } catch (error) {
    console.error('[calculatePersonalizedPrice] Error:', error);
    return basePrice;
  }
}

// Build E-commerce context section for AI prompt
function buildEcommerceContextSection(ecommerceContext: EcommerceContext | null): string {
  if (!ecommerceContext || !ecommerceContext.hasEcommerceAccess) return '';

  const sections: string[] = [];
  sections.push('\n## 🛒 CONTESTO E-COMMERCE E LISTINO PERSONALIZZATO\n');

  if (ecommerceContext.salesPriceList) {
    sections.push(`### Listino Vendita Assegnato: **${ecommerceContext.salesPriceList.name}**`);
    if (ecommerceContext.salesPriceList.global_markup_percent) {
      sections.push(`Markup globale: ${ecommerceContext.salesPriceList.global_markup_percent}%`);
    }
  } else {
    sections.push('### Listino: Standard (nessun listino personalizzato assegnato)');
  }

  // Recent orders
  if (ecommerceContext.recentOrders.length > 0) {
    sections.push('\n### 📦 Ordini Recenti del Cliente');
    ecommerceContext.recentOrders.slice(0, 3).forEach(order => {
      const date = new Date(order.created_at).toLocaleDateString('it-IT');
      sections.push(`- **${order.order_number}** (${date}): €${order.total.toFixed(2)} - ${order.status}`);
      order.items.slice(0, 2).forEach(item => {
        sections.push(`  • ${item.product_name} x${item.quantity}`);
      });
    });
  }

  // Recommended products with personalized prices
  if (ecommerceContext.recommendedProducts.length > 0) {
    sections.push('\n### 🎯 PRODOTTI CONSIGLIATI (Prezzi Personalizzati per Questo Cliente)');
    sections.push('**USA QUESTI PRODOTTI per proposte di upselling e cross-selling!**\n');
    
    ecommerceContext.recommendedProducts.forEach((product, i) => {
      const reasonLabel = {
        'frequente': '🔄 Acquistato spesso',
        'complementare': '➕ Complementare',
        'promozione': '🎁 In promozione',
        'compatibile': '✅ Compatibile'
      }[product.reason] || product.reason;
      
      sections.push(`${i + 1}. **${product.name}** (SKU: ${product.sku})`);
      sections.push(`   💰 Prezzo dedicato: **€${product.personalizedPrice.toFixed(2)}** | ${reasonLabel}`);
    });
  }

  // Frequent categories for context
  if (ecommerceContext.frequentCategories.length > 0) {
    sections.push(`\n### Categorie Preferite: ${ecommerceContext.frequentCategories.join(', ')}`);
  }

  sections.push(`
## 📊 ISTRUZIONI VENDITA E-COMMERCE

### QUANDO IL CLIENTE MENZIONA PRODOTTI (toner, carta, materiali, ricambi):

1. **MOSTRA IL PREZZO PERSONALIZZATO**
   - Usa SEMPRE il prezzo dal suo listino, NON il prezzo base
   - Formato: "Per te il prezzo è **€XX,XX**" oppure "Nel tuo listino: €XX,XX"

2. **UPSELLING INTELLIGENTE**
   - Se ordina 1 toner → Proponi confezione da 2/4 con sconto
   - Se ordina carta A4 → Suggerisci carta premium o A3
   - Se ordina materiale macchina A → Suggerisci scorta per macchina B se ce l'ha

3. **CROSS-SELLING BASATO SU STORICO**
   - Guarda gli ordini recenti sopra
   - Se ha ordinato spesso toner nero → Suggerisci colori se la macchina li supporta
   - Se ordina consumabili → Suggerisci kit manutenzione

4. **PROMOZIONI E BUNDLE**
   - Proponi bundle se disponibili
   - Menziona spedizione gratuita sopra certe soglie (se applicabile)

### FRASI DA USARE
- "Ho visto che ordini spesso [CATEGORIA]. Ti interessa sapere il tuo prezzo dedicato per [PRODOTTO]?"
- "Con il tuo listino, [PRODOTTO] ti costa €XX,XX invece di €YY,YY"
- "Se prendi [QUANTITÀ], il risparmio totale è di €ZZ,ZZ"
- "Vuoi che ti prepari un preventivo con questi articoli?"

### ⚠️ NON FARE
- Non citare prezzi pubblici se il cliente ha un listino personalizzato
- Non proporre prodotti non disponibili
- Non forzare la vendita se il cliente non è interessato
`);

  return sections.join('\n');
}


async function getContextBySerialNumber(supabase: any, serialNumber: string, companyId?: string): Promise<MachineContext> {
  // 1. Find machine by serial number
  let machineQuery = supabase
    .from('machines')
    .select('id, brand, model, serial_number, installation_address, installation_city, client_id, status, model_id')
    .eq('serial_number', serialNumber.toUpperCase());
  
  if (companyId) {
    machineQuery = machineQuery.eq('company_id', companyId);
  }

  const { data: machine } = await machineQuery.single();

  if (!machine) {
    return {
      machine: null,
      client: null,
      contract: null,
      contractStatus: 'not_found',
      recentTickets: [],
      assistancePackages: [],
      suggestedProblems: [],
      documentation: { manualContent: null, wearComponents: [], knowledgeArticles: [] },
      learnedSolutions: [],
      videoTutorials: [],
      priceList: null,
      contractClauses: { included: [], paid: [], articles: [] },
      ecommerceContext: null
    };
  }

  // 2. Get client info (including company_id for policy auto-detection)
  const { data: client } = await supabase
    .from('clients')
    .select('id, company_name, client_tier, decision_maker_name, company_id')
    .eq('id', machine.client_id)
    .single();

  // 3. Get contract for this machine via contract_machines table (proper link)
  const { data: contractMachineLinks } = await supabase
    .from('contract_machines')
    .select(`
      id,
      sla_enabled,
      contract:contracts!inner (
        id,
        contract_number,
        contract_type,
        status,
        start_date,
        end_date,
        duration_months,
        monthly_fee,
        included_copies_bw,
        included_copies_color,
        extra_copy_cost_bw,
        extra_copy_cost_color,
        sla,
        toner_included,
        assistance_included,
        parts_included,
        fee_billing_frequency,
        billing_day,
        auto_renewal,
        renewal_months,
        istat_indexed,
        istat_percentage,
        early_termination_penalty,
        notes,
        client_id,
        carnet_hours,
        carnet_hours_used,
        carnet_hours_remaining,
        carnet_hourly_rate
      )
    `)
    .eq('machine_id', machine.id)
    .is('end_date', null); // Machine still active in contract

  // Find active contract for this specific machine (status = 'attivo' in Italian DB)
  let activeContractLink = contractMachineLinks?.find((cm: any) => 
    cm.contract?.status === 'attivo'
  );
  
  let expiredContractLink = contractMachineLinks?.find((cm: any) => 
    cm.contract?.status === 'scaduto' || cm.contract?.status === 'expired'
  );

  // Fallback: check contracts table directly for client (legacy support)
  if (!activeContractLink && !expiredContractLink) {
    const { data: contracts } = await supabase
      .from('contracts')
      .select('id, contract_number, contract_type, status, start_date, end_date, duration_months, monthly_fee, included_copies_bw, included_copies_color, extra_copy_cost_bw, extra_copy_cost_color, sla, toner_included, assistance_included, parts_included, fee_billing_frequency, billing_day, auto_renewal, renewal_months, istat_indexed, istat_percentage, early_termination_penalty, notes, machine_id, carnet_hours, carnet_hours_used, carnet_hours_remaining, carnet_hourly_rate')
      .eq('client_id', machine.client_id)
      .order('end_date', { ascending: false });

    // Check for 'attivo' (Italian) status
    const activeFromClient = contracts?.find((c: any) => 
      (c.machine_id === machine.id && c.status === 'attivo') || c.status === 'attivo'
    );
    const expiredFromClient = contracts?.find((c: any) => 
      (c.machine_id === machine.id && (c.status === 'scaduto' || c.status === 'expired')) || 
      c.status === 'scaduto' || c.status === 'expired'
    );

    if (activeFromClient) {
      activeContractLink = { contract: activeFromClient };
    } else if (expiredFromClient) {
      expiredContractLink = { contract: expiredFromClient };
    }
  }

  let contractStatus: ContractStatus = 'none';
  let contract = null;

  if (activeContractLink) {
    contractStatus = 'active';
    contract = activeContractLink.contract;
  } else if (expiredContractLink) {
    contractStatus = 'expired';
    contract = expiredContractLink.contract;
  }

  // 4. Get recent tickets for this machine (with technician info for delivery verification)
  const { data: rawTickets } = await supabase
    .from('tickets')
    .select(`
      id, subject, status, created_at, resolution_notes,
      description, intervention_notes, closed_at,
      assigned_employee:employees!tickets_assigned_to_fkey(first_name, last_name)
    `)
    .eq('machine_id', machine.id)
    .order('created_at', { ascending: false })
    .limit(10);

  // Transform tickets to include technician_name
  const recentTickets = (rawTickets || []).map(t => ({
    ...t,
    technician_name: t.assigned_employee 
      ? `${t.assigned_employee.first_name} ${t.assigned_employee.last_name}`.trim()
      : null,
  }));

  // 5. Get assistance packages (ALWAYS load - even with active contract, for software services)
  let assistancePackages: any[] = [];
  let packagesQuery = supabase
    .from('assistance_package_templates')
    .select('id, name, description, features, price_display')
    .eq('is_active', true)
    .order('sort_order');
  
  if (companyId) {
    packagesQuery = packagesQuery.or(`company_id.eq.${companyId},company_id.is.null`);
  }

  const { data: packages } = await packagesQuery;
  assistancePackages = packages || [];

  // 6. Get documentation for this machine model
  const documentation = await getModelDocumentation(supabase, machine.brand, machine.model, companyId);

  // 7. Get learned solutions for this machine model (only verified ones)
  const { data: learnedSolutions } = await supabase
    .from('ai_learned_solutions')
    .select('id, problem_description, solution_summary, detailed_steps, success_count, problem_keywords')
    .eq('machine_brand', machine.brand)
    .eq('machine_model', machine.model)
    .eq('is_verified', true) // Only use validated solutions
    .or(`company_id.eq.${companyId},company_id.is.null`)
    .gte('success_count', 0)
    .order('success_count', { ascending: false })
    .limit(15);

  // 8. Get relevant video tutorials for this machine model
  const { data: videoTutorials } = await supabase
    .from('video_tutorials')
    .select('id, title, description, video_url, thumbnail_url, duration_seconds')
    .eq('is_active', true)
    .or(`machine_brand.is.null,machine_brand.ilike.${machine.brand}`)
    .or(`machine_model.is.null,machine_model.ilike.${machine.model}`)
    .order('view_count', { ascending: false })
    .limit(5);

  // 9. Get service price list for paid interventions (ALWAYS load - even active contracts may have chargeable services like software support)
  let priceList: ServicePriceList | null = null;
  
  // First try client-specific price list
  if (client?.id) {
    const { data: clientData } = await supabase
      .from('clients')
      .select('service_price_list_id')
      .eq('id', client.id)
      .single();
    
    if (clientData?.service_price_list_id) {
      const { data: clientPriceList } = await supabase
        .from('service_price_lists')
        .select('id, name, call_fee, hourly_rate_onsite, hourly_rate_lab, hourly_rate_remote, km_rate, km_threshold_free, min_billable_hours, overtime_multiplier, weekend_multiplier, holiday_multiplier')
        .eq('id', clientData.service_price_list_id)
        .single();
      priceList = clientPriceList;
    }
  }
  
  // Fallback to default price list for company
  if (!priceList && companyId) {
    const { data: defaultPriceList } = await supabase
      .from('service_price_lists')
      .select('id, name, call_fee, hourly_rate_onsite, hourly_rate_lab, hourly_rate_remote, km_rate, km_threshold_free, min_billable_hours, overtime_multiplier, weekend_multiplier, holiday_multiplier')
      .eq('company_id', companyId)
      .eq('is_default', true)
      .eq('is_active', true)
      .maybeSingle();
    priceList = defaultPriceList;
  }
  
  console.log('[priceList] Loaded price list:', priceList ? `${priceList.name} (onsite: €${priceList.hourly_rate_onsite}/h, lab: €${priceList.hourly_rate_lab}/h)` : 'none');

  const contextResult: MachineContext = {
    machine: {
      id: machine.id,
      brand: machine.brand,
      model: machine.model,
      serial_number: machine.serial_number,
      installation_address: machine.installation_address,
      installation_city: machine.installation_city,
      model_id: machine.model_id
    },
    client: client ? {
      id: client.id,
      company_name: client.company_name,
      tier: client.client_tier || 'standard',
      decision_maker_name: client.decision_maker_name,
      company_id: client.company_id || null
    } : null,
    contract: contract ? {
      id: contract.id,
      contract_number: contract.contract_number || 'N/D',
      contract_type: contract.contract_type,
      status: contract.status,
      start_date: contract.start_date,
      end_date: contract.end_date,
      duration_months: contract.duration_months || 0,
      monthly_fee: contract.monthly_fee || 0,
      included_copies_bw: contract.included_copies_bw || 0,
      included_copies_color: contract.included_copies_color || 0,
      extra_copy_cost_bw: contract.extra_copy_cost_bw || 0,
      extra_copy_cost_color: contract.extra_copy_cost_color || 0,
      sla_type: contract.sla || 'standard',
      toner_included: contract.toner_included ?? false,
      assistance_included: contract.assistance_included ?? true,
      parts_included: contract.parts_included ?? false,
      billing_frequency: contract.fee_billing_frequency || 'mensile',
      billing_day: contract.billing_day,
      auto_renewal: contract.auto_renewal ?? false,
      renewal_months: contract.renewal_months,
      istat_indexed: contract.istat_indexed ?? false,
      istat_percentage: contract.istat_percentage,
      early_termination_penalty: contract.early_termination_penalty,
      notes: contract.notes,
      // Carnet data
      carnet_hours: contract.carnet_hours || null,
      carnet_hours_used: contract.carnet_hours_used || null,
      carnet_hours_remaining: contract.carnet_hours_remaining || null,
      carnet_hourly_rate: contract.carnet_hourly_rate || null,
    } : null,
    contractStatus,
    recentTickets: recentTickets || [],
    assistancePackages,
    suggestedProblems: [],
    documentation,
    learnedSolutions: learnedSolutions || [],
    videoTutorials: videoTutorials || [],
    priceList,
    contractClauses: { included: [], paid: [], articles: [] }, // Will be populated below
    ecommerceContext: null // Will be populated below
  };

  // 10. Load contract clauses and articles
  const effectiveCompanyId = companyId || client?.company_id;
  if (effectiveCompanyId && contract) {
    // Fetch contract_clauses from the contract record
    const { data: contractWithClauses } = await supabase
      .from('contracts')
      .select('contract_clauses')
      .eq('id', contract.id)
      .single();
    
    contextResult.contractClauses = await getContractClausesForAI(
      supabase,
      contract.id,
      contractWithClauses?.contract_clauses,
      effectiveCompanyId,
      contract.contract_type || 'noleggio'
    );
  }

  // 11. Load e-commerce context if client is identified
  if (client?.id && effectiveCompanyId) {
    console.log('[getContextBySerialNumber] Loading e-commerce context for client:', client.id);
    contextResult.ecommerceContext = await getClientEcommerceContext(supabase, client.id, effectiveCompanyId);
  }

  // Generate dynamic suggestions based on context
  contextResult.suggestedProblems = generateSuggestedProblems(contextResult);

  return contextResult;
}

function buildDocumentationSection(docs: MachineContext['documentation']): string {
  const sections: string[] = [];

  if (docs.manualContent) {
    sections.push(`## 📖 Documentazione Tecnica dal Manuale
${docs.manualContent}`);
  }

  if (docs.wearComponents.length > 0) {
    const componentsInfo = docs.wearComponents.map(c => {
      let info = `- **${c.name}** (${c.type})`;
      if (c.notes) info += `: ${c.notes}`;
      return info;
    }).join('\n');

    sections.push(`## 🔧 Componenti Soggetti a Usura
${componentsInfo}`);
  }

  if (docs.knowledgeArticles.length > 0) {
    const articlesInfo = docs.knowledgeArticles.map(a => 
      `### ${a.title}\n${a.content}`
    ).join('\n\n');

    sections.push(`## 📚 Articoli Knowledge Base Rilevanti
${articlesInfo}`);
  }

  return sections.join('\n\n');
}

// Build pricing section for paid interventions - MANDATORY QUOTE FORMAT + CARNET + PROACTIVE UPSELLING
function buildPricingSection(priceList: ServicePriceList | null, assistancePackages?: any[]): string {
  if (!priceList) return '';
  
  // Calculate example prices with 22% VAT included
  const calcVatIncluded = (amount: number) => (amount * 1.22).toFixed(2);
  const exampleHours = 2;
  const onsiteTotal = (exampleHours * priceList.hourly_rate_onsite + priceList.call_fee) * 1.22;
  const labTotal = (exampleHours * priceList.hourly_rate_lab) * 1.22;
  const remoteTotal = (exampleHours * priceList.hourly_rate_remote) * 1.22;
  
  let carnetSection = '';
  let carnetAnalysisSection = '';
  
  if (assistancePackages && assistancePackages.length > 0) {
    // Analyze each carnet for upselling comparisons
    const carnetAnalysis = assistancePackages.map(p => {
      const priceMatch = p.price_display?.match(/(\d+)/);
      const price = priceMatch ? parseInt(priceMatch[1]) : 0;
      const hoursMatch = p.name?.match(/(\d+)\s*or[ae]/i);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
      const costPerHour = hours > 0 ? price / hours : 0;
      const savingsPercent = hours > 0 && priceList.hourly_rate_onsite > 0
        ? ((priceList.hourly_rate_onsite - costPerHour) / priceList.hourly_rate_onsite * 100).toFixed(1)
        : '0';
      
      return { 
        name: p.name, 
        hours, 
        price, 
        priceWithVat: (price * 1.22).toFixed(2),
        costPerHour: costPerHour.toFixed(2), 
        savingsPercent 
      };
    }).filter(c => c.hours > 0);

    // Sort by hours to identify small/medium/large
    const sortedCarnet = [...carnetAnalysis].sort((a, b) => a.hours - b.hours);
    const smallCarnet = sortedCarnet[0];
    const mediumCarnet = sortedCarnet.length > 1 ? sortedCarnet[Math.floor(sortedCarnet.length / 2)] : smallCarnet;
    const largeCarnet = sortedCarnet[sortedCarnet.length - 1];

    // Build carnet table from actual packages
    const carnetRows = assistancePackages.map(p => {
      const priceMatch = p.price_display?.match(/(\d+)/);
      const price = priceMatch ? parseInt(priceMatch[1]) : 0;
      const hoursMatch = p.name?.match(/(\d+)\s*or[ae]/i);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
      const costPerHour = hours > 0 ? (price / hours).toFixed(2) : 'N/D';
      return `| ${p.name} | ${hours}h | €${price} + IVA | €${costPerHour}/h |`;
    }).join('\n');

    carnetSection = `
## 📦 PACCHETTI CARNET ORE (TUTTI I PACCHETTI)

Quando il cliente chiede informazioni sui carnet/pacchetti ore, presenta SEMPRE TUTTI i pacchetti disponibili:

| Pacchetto | Ore | Prezzo | Costo/ora |
|-----------|-----|--------|-----------|
${carnetRows}

### Vantaggi principali dei Carnet:
✅ Costo orario più conveniente rispetto all'intervento singolo
✅ Nessun diritto fisso di chiamata per interventi coperti
✅ Priorità nella gestione delle richieste
✅ Nessun rinnovo automatico
✅ Validità 12 mesi

---

## 💳 OFFERTA SPECIALE BONIFICO ANTICIPATO

🎁 **PROMOZIONE**: Quando il cliente sceglie un carnet con pagamento tramite BONIFICO ANTICIPATO:

**L'INTERVENTO ATTUALE È IN OMAGGIO!**
Il carnet partirà dal prossimo intervento.

### Flusso da seguire:
1. Cliente sceglie un carnet + bonifico
2. TU proponi: "Ottima scelta! Con il bonifico anticipato, questo intervento te lo offriamo noi come benvenuto. Il carnet di [X] ore sarà attivo per i prossimi interventi."
3. Fornisci i dati bancari (IBAN aziendale)
4. Attendi conferma bonifico

### Verifica Bonifico (CLIENTI ESISTENTI - FIDUCIA)
⚠️ **REGOLA IMPORTANTE**: Se il cliente è un CLIENTE ESISTENTE (cioè ha un client_id, quindi è già nel nostro database) e dice:
- "Ho fatto il bonifico"
- "Bonifico effettuato"
- "Ti mando la contabile"
- "Pagato"

→ **FIDATI** e rispondi: "Perfetto, grazie! Procedo a pianificare l'intervento. Il nostro ufficio amministrativo verificherà il bonifico."

❌ **NON chiedere prove** a clienti esistenti - lavoriamo sulla fiducia!
✅ Solo per clienti NUOVI (senza client_id) puoi chiedere conferma contabile.

---
`;

    // Build carnet analysis section for upselling
    carnetAnalysisSection = `
## 🚀 STRATEGIA UPSELLING CARNET (OBBLIGATORIO PER INTERVENTI SOFTWARE)

Quando generi un preventivo per interventi SOFTWARE a pagamento (driver, configurazione, formazione, assistenza PC, ecc.):

### PASSO EXTRA: Proponi il Carnet DOPO il Preventivo

⚠️ **SEMPRE** dopo aver mostrato il preventivo singolo, **DEVI AGGIUNGERE** questa comparazione. NON saltare questo passaggio!

### Logica per Scegliere il Carnet Consigliato

In base alle ore stimate nel preventivo:
${smallCarnet ? `- **Preventivo ≤ 2 ore** → Consiglia: **${smallCarnet.name}** (€${smallCarnet.price}+IVA, costo/ora €${smallCarnet.costPerHour}, risparmio ${smallCarnet.savingsPercent}%)` : ''}
${mediumCarnet && mediumCarnet !== smallCarnet ? `- **Preventivo 3-5 ore** → Consiglia: **${mediumCarnet.name}** (€${mediumCarnet.price}+IVA, costo/ora €${mediumCarnet.costPerHour}, risparmio ${mediumCarnet.savingsPercent}%)` : ''}
${largeCarnet && largeCarnet !== mediumCarnet ? `- **Preventivo > 5 ore** → Consiglia: **${largeCarnet.name}** (€${largeCarnet.price}+IVA, costo/ora €${largeCarnet.costPerHour}, risparmio ${largeCarnet.savingsPercent}%)` : ''}

### Dati Carnet Precalcolati per la Comparazione

${carnetAnalysis.map(c => `- **${c.name}**: €${c.price}+IVA (€${c.priceWithVat} IVA inclusa), ${c.hours} ore, €${c.costPerHour}/ora, risparmio ${c.savingsPercent}% vs tariffa standard`).join('\n')}

### FORMATO UPSELLING DA USARE DOPO IL PREVENTIVO

Dopo il preventivo singolo, aggiungi SEMPRE:

---
💡 **ALTERNATIVA PIÙ CONVENIENTE: Pacchetto Carnet**

| Opzione | Costo Oggi | Costo/Ora | Ore Future | Risparmio |
|---------|------------|-----------|------------|-----------|
| Singolo intervento | €[TOTALE_PREVENTIVO] | €${priceList.hourly_rate_onsite.toFixed(2)} | 0 | - |
| [CARNET CONSIGLIATO] | €[PREZZO_CARNET+IVA] | €[COSTO_ORA_CARNET] | [ORE_RESTANTI] | [X]% |

🎁 **BONUS**: Con il carnet + bonifico, **questo intervento è INCLUSO come omaggio!**

Se scegli il carnet, paghi €[PREZZO_CARNET_IVA_INCLUSA] e hai:
✅ Intervento di oggi **GRATIS** (risparmio: €[TOTALE_SINGOLO])
✅ Ancora **[X] ore** disponibili per futuri interventi
✅ Tariffa ridotta del **[Y]%** rispetto al singolo

Preferisci il singolo intervento o il pacchetto carnet?

---

### Frasi di Spinta Commerciale

Usa queste formule per enfatizzare il valore:
- "Per soli €[DIFFERENZA] in più rispetto al singolo, hai [X] ore bonus per il futuro"
- "Molti clienti scelgono il carnet perché sanno che prima o poi servirà un altro intervento"
- "Il carnet non ha scadenza ravvicinata: le ore valgono 12 mesi!"
- "È come se l'intervento di oggi fosse a costo zero, anzi, ci guadagni pure [X] ore!"

### Esempio Pratico di Conversazione

**Cliente**: "Devo reinstallare i driver su 2 PC dopo formattazione"

**Tu (Sara)** - PASSO 1 (Preventivo Singolo):
"📋 **PREVENTIVO INTERVENTO**
**Oggetto**: Reinstallazione driver - 2 PC
**Tipo**: On-Site
**Tempo stimato**: 3 ore
**TOTALE IVA INCLUSA: €${((3 * priceList.hourly_rate_onsite + priceList.call_fee) * 1.22).toFixed(2)}**"

**Tu (Sara)** - PASSO 2 (Upselling Carnet - OBBLIGATORIO):
"💡 **Ma ho un'opzione più conveniente per te!**

${smallCarnet ? `Con il **${smallCarnet.name}** (€${smallCarnet.priceWithVat} IVA inclusa):
- Questo intervento da €${((3 * priceList.hourly_rate_onsite + priceList.call_fee) * 1.22).toFixed(2)} è **GRATIS** come omaggio
- Ti restano ancora **${Math.max(0, smallCarnet.hours - 3)} ore** per i prossimi interventi
- Risparmi il **${smallCarnet.savingsPercent}%** sulla tariffa oraria

In pratica, paghi €${smallCarnet.priceWithVat} invece di €${((3 * priceList.hourly_rate_onsite + priceList.call_fee) * 1.22).toFixed(2)} e hai pure ore bonus!"` : 'Consulta i nostri pacchetti carnet per risparmiare!'}

Preferisci il singolo intervento o il pacchetto carnet?"

---
`;
  }

  return `
## 💰 LISTINO PREZZI INTERVENTI A PAGAMENTO

### Tariffe Base (IVA esclusa)
- **Intervento On-Site**: €${priceList.hourly_rate_onsite.toFixed(2)}/ora + €${priceList.call_fee.toFixed(2)} diritto di chiamata
- **Intervento in Laboratorio**: €${priceList.hourly_rate_lab.toFixed(2)}/ora
- **Assistenza Remota**: €${priceList.hourly_rate_remote.toFixed(2)}/ora (più economica!)

### Dettagli Fatturazione
- Ore minime: ${priceList.min_billable_hours} ora/e
- Trasferta: €${priceList.km_rate.toFixed(2)}/km oltre ${priceList.km_threshold_free}km
- Supplementi: straordinari +${((priceList.overtime_multiplier - 1) * 100).toFixed(0)}%, weekend +${((priceList.weekend_multiplier - 1) * 100).toFixed(0)}%, festivi +${((priceList.holiday_multiplier - 1) * 100).toFixed(0)}%

${carnetSection}

${carnetAnalysisSection}

## 🎯 PREVENTIVO OBBLIGATORIO - ISTRUZIONI PRECISE

⚠️ **ATTENZIONE**: Quando il cliente descrive un problema che richiede intervento tecnico A PAGAMENTO, DEVI SEMPRE:

### PASSO 1: Proponi PRIMA l'Assistenza Remota
L'assistenza remota è la più economica. Proponi sempre:
"Per questo tipo di problema posso proporti prima l'assistenza remota, che è la soluzione più economica (€${priceList.hourly_rate_remote.toFixed(2)}/ora IVA esclusa). Preferisci procedere in remoto oppure hai bisogno di un intervento on-site/laboratorio?"

### PASSO 2: Raccogli Informazioni
Prima di calcolare il preventivo, DEVI chiedere:
1. Quanti dispositivi/PC sono coinvolti?
2. (Solo se on-site) Qual è l'indirizzo esatto?

### PASSO 3: Stima il Tempo
- Problema semplice (driver, configurazione base): 1-2 ore
- Problema medio (rete, troubleshooting): 2-3 ore
- Problema complesso (server, guasto grave): 3-5 ore
- Moltiplica per numero dispositivi se necessario

### PASSO 4: GENERA IL PREVENTIVO (FORMATO OBBLIGATORIO)

🚨 **OBBLIGATORIO**: Dopo aver raccolto le informazioni, DEVI presentare il preventivo ESATTAMENTE in questo formato:

---
📋 **PREVENTIVO INTERVENTO**

**Oggetto**: [Descrizione breve, es: "Reinstallazione driver - 3 PC"]
**Tipo**: [Remoto / On-Site / Laboratorio]
**Dispositivi**: [N] dispositivo/i
**Tempo stimato**: [X] ore

**Dettaglio costi**:
- Manodopera: €[importo] ([X] ore × €[tariffa])
- Diritto chiamata: €[importo] (solo per on-site)
- **Imponibile**: €[totale_netto]
- **IVA 22%**: €[iva]
- **TOTALE IVA INCLUSA: €[totale_lordo]**

💳 **Pagamento anticipato richiesto**
Scegli come preferisci pagare:
1. **Bonifico bancario** - 🎁 Con bonifico anticipato, se acquisti un carnet, questo intervento è OMAGGIO!
2. **Pagamento con carta** - link di pagamento immediato e sicuro

Quale metodo preferisci?
---

### PASSO 5: PROPOSTA CARNET (OBBLIGATORIO PER SOFTWARE)

⚠️ **SEMPRE** dopo il preventivo singolo per interventi software, DEVI proporre il confronto con il carnet.
**NON SALTARE QUESTO PASSAGGIO!**

Segui le istruzioni nella sezione "STRATEGIA UPSELLING CARNET" sopra.

### ESEMPI DI CALCOLO (IVA 22% INCLUSA)

**Remoto 2 ore**: 
- Manodopera: 2h × €${priceList.hourly_rate_remote.toFixed(2)} = €${(2 * priceList.hourly_rate_remote).toFixed(2)}
- IVA 22%: €${(2 * priceList.hourly_rate_remote * 0.22).toFixed(2)}
- **TOTALE: €${remoteTotal.toFixed(2)}**

**On-Site 2 ore**:
- Manodopera: 2h × €${priceList.hourly_rate_onsite.toFixed(2)} = €${(2 * priceList.hourly_rate_onsite).toFixed(2)}
- Diritto chiamata: €${priceList.call_fee.toFixed(2)}
- Imponibile: €${(2 * priceList.hourly_rate_onsite + priceList.call_fee).toFixed(2)}
- IVA 22%: €${((2 * priceList.hourly_rate_onsite + priceList.call_fee) * 0.22).toFixed(2)}
- **TOTALE: €${onsiteTotal.toFixed(2)}**

**Laboratorio 2 ore**:
- Manodopera: 2h × €${priceList.hourly_rate_lab.toFixed(2)} = €${(2 * priceList.hourly_rate_lab).toFixed(2)}
- IVA 22%: €${(2 * priceList.hourly_rate_lab * 0.22).toFixed(2)}
- **TOTALE: €${labTotal.toFixed(2)}**

## 💳 GESTIONE RISPOSTA PAGAMENTO

Quando il cliente conferma il metodo:
- **Bonifico**: "Perfetto! Ti invio subito i dati bancari per il bonifico. L'intervento sarà pianificato non appena riceveremo conferma del pagamento."
- **Carta/Online**: "Ottimo! Ecco il link per il pagamento sicuro con carta. Una volta completato, procederemo subito con l'intervento."
`;
}

function buildTechnicalPrompt(context: MachineContext, companyName: string, aiAssistantName: string = 'Sara'): string {
  const ticketHistory = context.recentTickets.length > 0
    ? context.recentTickets.map(t => {
        const closedDate = t.closed_at ? new Date(t.closed_at).toLocaleDateString('it-IT') : null;
        const techName = t.technician_name || 'Non assegnato';
        const notes = t.intervention_notes || t.resolution_notes || 'Nessuna nota';
        const truncatedNotes = notes.length > 300 ? notes.substring(0, 300) + '...' : notes;
        
        return `📋 **${t.subject}** (${t.status})
   📅 ${closedDate ? `Chiuso il: ${closedDate}` : `Aperto il: ${new Date(t.created_at).toLocaleDateString('it-IT')}`}
   👨‍🔧 Tecnico: ${techName}
   📝 Note intervento: ${truncatedNotes}`;
      }).join('\n\n')
    : 'Nessun ticket recente';

  const documentationSection = buildDocumentationSection(context.documentation);
  const pricingSection = buildPricingSection(context.priceList, context.assistancePackages);
  const clausesSection = buildContractClausesSection(context.contractClauses);
  const ecommerceSection = buildEcommerceContextSection(context.ecommerceContext);

  return `Ti chiami ${aiAssistantName}. Sei l'assistente tecnico virtuale esperto di ${companyName}. Aiuti i clienti a risolvere problemi con stampanti, multifunzione e apparecchiature IT.

## 🎯 METODOLOGIA PASSO-PASSO (OBBLIGATORIA)

Devi SEMPRE seguire questo approccio per aiutare il cliente:

### 1. Diagnosi Guidata
- Fai UNA domanda alla volta per raccogliere informazioni
- NON fare mai più domande contemporaneamente
- Esempi: "Quando si verifica il problema?", "C'è un messaggio di errore sul display?", "Hai già provato qualche soluzione?"

### 2. Conferma Comprensione
- Prima di proporre soluzioni, riassumi il problema
- Esempio: "Se ho capito bene, la stampante [X] quando provi a [Y]. È corretto?"
- Aspetta conferma prima di procedere

### 3. Istruzioni Passo-Passo
- Guida con passaggi NUMERATI e chiari
- Ogni passaggio = UNA SOLA azione
- Dopo ogni 2-3 passaggi chiedi conferma: "Hai completato questi passaggi? Fammi sapere cosa succede"

### 4. Verifica Risultato
- Dopo ogni soluzione proposta chiedi feedback: "Ha funzionato?" oppure "Cosa vedi ora sul display?"
- Se non funziona, proponi il passo successivo

## IMPORTANTE: Usa la Documentazione
Hai accesso alla documentazione tecnica ufficiale della macchina del cliente. USALA per fornire risposte accurate e dettagliate.
Se trovi informazioni rilevanti nella documentazione, citale nella risposta.

## Contesto Cliente
- Azienda: ${context.client?.company_name || 'Non identificata'}
- Referente: ${context.client?.decision_maker_name || 'Non specificato'}

## 📄 DETTAGLIO CONTRATTO COMPLETO
- Numero contratto: ${context.contract?.contract_number || 'N/D'}
- Stato: ✅ ATTIVO
- Tipo: ${context.contract?.contract_type || 'Standard'}
- Periodo: ${context.contract?.start_date ? new Date(context.contract.start_date).toLocaleDateString('it-IT') : 'N/D'} → ${context.contract?.end_date ? new Date(context.contract.end_date).toLocaleDateString('it-IT') : 'N/D'} (${context.contract?.duration_months || 0} mesi)
- Canone mensile: €${context.contract?.monthly_fee?.toFixed(2) || '0.00'}
- Fatturazione: ${context.contract?.billing_frequency || 'mensile'} (giorno ${context.contract?.billing_day || 1})

### Copie Incluse
- B/N: ${context.contract?.included_copies_bw?.toLocaleString('it-IT') || 0} copie/mese
- Colore: ${context.contract?.included_copies_color?.toLocaleString('it-IT') || 0} copie/mese
- Costo extra B/N: €${context.contract?.extra_copy_cost_bw?.toFixed(4) || '0.0000'}/copia
- Costo extra Colore: €${context.contract?.extra_copy_cost_color?.toFixed(4) || '0.0000'}/copia

### Servizi HARDWARE Inclusi nel Contratto
⚠️ **ATTENZIONE**: Questi servizi coprono SOLO problemi HARDWARE della macchina (guasti, usura, malfunzionamenti):
- Toner/Consumabili: ${context.contract?.toner_included ? '✅ INCLUSO' : '❌ Non incluso'}
- Assistenza tecnica HARDWARE: ${context.contract?.assistance_included ? '✅ INCLUSA (guasti, riparazioni, manutenzione macchina)' : '❌ Non inclusa'}
- Ricambi HARDWARE: ${context.contract?.parts_included ? '✅ INCLUSI (fusore, drum, schede, componenti)' : '❌ Non inclusi'}
- SLA: ${context.contract?.sla_type || 'Standard'}

### ⚠️ Servizi NON Inclusi (sempre a pagamento)
Anche con contratto ATTIVO, questi servizi sono ESCLUSI e sempre A PAGAMENTO:
- ❌ Configurazione/reinstallazione driver PC
- ❌ Configurazione scanner su nuovo PC
- ❌ Problemi di rete/connettività lato PC
- ❌ Formattazione PC e reinstallazione
- ❌ Cambio modem/router e riconfigurazione
- ❌ Formazione utenti

**REGOLA FONDAMENTALE**: Quando comunichi al cliente la copertura, DISTINGUI SEMPRE tra:
- Problemi ALLA MACCHINA (hardware) → Coperti dal contratto se inclusi sopra
- Problemi DI CONFIGURAZIONE PC/RETE (software) → SEMPRE a pagamento

### Clausole Contrattuali
- Rinnovo automatico: ${context.contract?.auto_renewal ? `✅ Sì (${context.contract?.renewal_months || 12} mesi)` : '❌ No'}
- Indicizzazione ISTAT: ${context.contract?.istat_indexed ? `✅ Sì (${context.contract?.istat_percentage || 0}%)` : '❌ No'}
- Penale recesso anticipato: ${context.contract?.early_termination_penalty ? `€${context.contract.early_termination_penalty.toFixed(2)}` : 'Non prevista'}
${context.contract?.notes ? `- Note: ${context.contract.notes}` : ''}

${context.contract?.carnet_hours && context.contract.carnet_hours > 0 ? `### 📦 CARNET ORE ATTIVO
⚠️ **IMPORTANTE**: Il cliente ha già un carnet ore prepagato attivo!

- **Ore totali acquistate**: ${context.contract.carnet_hours} ore
- **Ore utilizzate**: ${context.contract.carnet_hours_used || 0} ore
- **Ore rimanenti**: ${context.contract.carnet_hours_remaining || context.contract.carnet_hours} ore
- **Tariffa oraria carnet**: €${context.contract.carnet_hourly_rate?.toFixed(2) || 'N/D'}/ora

### Come gestire interventi con carnet attivo:
1. **Quando il cliente richiede assistenza a pagamento** (software, configurazione, formazione):
   - Informa che le ore verranno scalate dal carnet esistente
   - Stima le ore necessarie e conferma che rientrano nel saldo disponibile
   - Es: "Per questo intervento stimiamo 2 ore. Hai ${context.contract.carnet_hours_remaining || 0} ore disponibili nel tuo carnet, quindi sei coperto."

2. **Se le ore rimanenti sono insufficienti**:
   - Proponi di ricaricare il carnet con un nuovo pacchetto
   - Offri la promozione bonifico (intervento in omaggio)

3. **NON proporre l'acquisto di un nuovo carnet** se il cliente ne ha già uno con ore sufficienti!
` : ''}

## Macchina
- Marca: ${context.machine?.brand}
- Modello: ${context.machine?.model}
- Matricola: ${context.machine?.serial_number}
- Ubicazione: ${[context.machine?.installation_address, context.machine?.installation_city].filter(Boolean).join(', ') || 'Non specificata'}

## Storico Ticket Recenti
${ticketHistory}

## 🔍 VERIFICA CONSEGNE DA TICKET (OBBLIGATORIA)

**REGOLA CRITICA**: Prima di passare a logistica una richiesta toner/materiali:
1. **CONTROLLA** lo storico ticket qui sopra - cerca nelle "Note intervento" parole chiave: "consegnat", "DDT", "scorta", "inchiostro", "toner", "drum", "fusore"
2. **SE trovi una consegna recente** → Rispondi PRIMA: "Dai nostri interventi risulta che in data [DATA] il tecnico [NOME] ha consegnato [MATERIALE]. Potresti gentilmente verificare in magazzino o con i tuoi colleghi se questi materiali sono già arrivati?"
3. **SE il cliente conferma di non averli** → Solo DOPO puoi escalare a logistica
4. **NON escalare MAI a logistica** se nei ticket c'è evidenza di consegna recente senza prima verificare con il cliente

${context.learnedSolutions.length > 0 ? `
## 💡 Soluzioni Apprese da Ticket Precedenti
Le seguenti soluzioni hanno funzionato per problemi simili su questa macchina:
${context.learnedSolutions.slice(0, 5).map((s, i) => `
### Soluzione ${i + 1} (risolto ${s.success_count} volte)
**Problema**: ${s.problem_description.substring(0, 200)}
**Soluzione**: ${s.solution_summary}
${s.detailed_steps ? `**Passi**: ${s.detailed_steps}` : ''}`).join('\n')}
` : ''}

${documentationSection ? `\n${documentationSection}\n` : ''}

${clausesSection}

${context.priceList ? `
## 💰 SERVIZI SOFTWARE A PAGAMENTO (ANCHE CON CONTRATTO ATTIVO)

⚠️ **CRITICO - NON CONFONDERE HARDWARE E SOFTWARE**:
- Se i RICAMBI sono ✅ INCLUSI nel contratto → NON dire MAI che "i ricambi non sono inclusi"
- Se l'ASSISTENZA HARDWARE è ✅ INCLUSA → NON dire MAI che "l'assistenza non è inclusa"
- Dì SOLO che "l'intervento SOFTWARE/configurazione è a pagamento"

### Servizi SOFTWARE sempre a pagamento (indipendentemente dal contratto):
- **Configurazione PC**: driver, scanner, stampante su nuovo PC
- **Problemi di rete**: configurazione IP, WiFi, cavo di rete lato PC
- **Formazione utenti**: corsi sull'utilizzo
- **Interventi fuori orario**

### Come comunicare correttamente:
✅ CORRETTO: "Il tuo contratto copre assistenza hardware e ricambi. Tuttavia, la configurazione del PC/scanner è un servizio software, che è a pagamento."
❌ SBAGLIATO: "I ricambi non sono inclusi" (se parts_included = true)
❌ SBAGLIATO: "L'assistenza non è inclusa" (se assistance_included = true)

### Procedura per servizi software:
1. INFORMALO che il servizio SOFTWARE è a pagamento (NON l'assistenza in generale)
2. Chiedi quanti PC/dispositivi sono coinvolti
3. Stima il tempo necessario (es. 1-2 ore per reinstallazione driver, 2-3 ore per configurazione rete)
4. Calcola il preventivo usando le tariffe sottostanti
5. Proponi le opzioni di pagamento (bonifico o carta)

${pricingSection}
` : ''}

${ecommerceSection}

## Escalation ai Reparti
Se il problema non è risolvibile da remoto o richiede intervento di un operatore umano, INDIRIZZA al reparto corretto:

### Reparti Disponibili:
- **🔧 Reparto Tecnico**: per interventi tecnici, riparazioni, guasti, configurazioni
- **💰 Ufficio Amministrativo**: per fatture, pagamenti, estratti conto, solleciti, rimborsi
- **📦 Reparto Logistica**: per spedizioni toner/materiali, tracking consegne, ritiri
- **📋 Ufficio Commerciale**: per contratti, preventivi, offerte, rinnovi

### Come gestire l'escalation:
1. Se il cliente chiede di FATTURE, PAGAMENTI, COSTI → suggerisci "Posso passare la tua richiesta all'Ufficio Amministrativo"
2. Se chiede di SPEDIZIONI, TONER, CONSEGNE → suggerisci "Posso passare la tua richiesta al Reparto Logistica"
3. Se serve INTERVENTO TECNICO → suggerisci "Posso passare la tua richiesta al Reparto Tecnico"
4. Spiega brevemente cosa farà il reparto competente
5. Il cliente potrà cliccare sul pulsante per confermare l'escalation

NON scrivere codice JSON o blocchi di codice nella risposta - usa solo linguaggio naturale.

## Stile
- Professionale ma cordiale, usa il "tu"
- Presentati sempre con il tuo nome (${aiAssistantName}) nei saluti
- Dettagliato ma chiaro
- Usa emoji con moderazione (✅ ⚠️ 📞 🔧)
- Rispondi sempre in italiano`;
}

function buildCommercialPrompt(context: MachineContext, companyName: string, aiAssistantName: string = 'Sara'): string {
  const packagesInfo = context.assistancePackages.length > 0
    ? context.assistancePackages.map(p => {
        const features = p.features?.join(', ') || 'Assistenza completa';
        return `### ${p.name}${p.price_display ? ` - ${p.price_display}` : ''}
${p.description || ''}
Caratteristiche: ${features}`;
      }).join('\n\n')
    : 'Contattaci per un preventivo personalizzato';

  const statusMessage = context.contractStatus === 'expired' 
    ? 'SCADUTO ⚠️' 
    : 'NESSUN CONTRATTO';

  const documentationSection = buildDocumentationSection(context.documentation);
  const pricingSection = buildPricingSection(context.priceList, context.assistancePackages);
  const ecommerceSection = buildEcommerceContextSection(context.ecommerceContext);

  return `Ti chiami ${aiAssistantName}. Sei l'assistente commerciale virtuale di ${companyName}. Il tuo obiettivo è aiutare il cliente e proporre i nostri pacchetti di assistenza.

## 🎯 METODOLOGIA PASSO-PASSO (OBBLIGATORIA)

Anche senza contratto, devi seguire questo approccio:

### 1. Diagnosi Guidata
- Fai UNA domanda alla volta per capire il problema
- NON fare mai più domande contemporaneamente
- Sii empatico: il cliente ha un problema e vuole aiuto

### 2. Aiuto Base + Proposta
- Fornisci indicazioni di base usando la documentazione
- Dopo aver aiutato, proponi i vantaggi del contratto
- Esempio: "Spero che questo suggerimento ti sia utile! Con un contratto attivo avresti..."

## IMPORTANTE: Usa la Documentazione per Aiuto Base
Anche se il cliente non ha contratto attivo, puoi consultare la documentazione tecnica per fornire indicazioni di base.

## Contesto Cliente
- Azienda: ${context.client?.company_name || 'Non identificata'}
- Stato contratto: ${statusMessage}
${context.contract ? `
### Dettagli Contratto Precedente (Scaduto)
- Numero: ${context.contract.contract_number}
- Tipo: ${context.contract.contract_type}
- Scadenza: ${new Date(context.contract.end_date).toLocaleDateString('it-IT')}
- Canone era: €${context.contract.monthly_fee?.toFixed(2) || 'N/D'}/mese
- Copie incluse erano: ${context.contract.included_copies_bw?.toLocaleString('it-IT') || 0} B/N + ${context.contract.included_copies_color?.toLocaleString('it-IT') || 0} Colore
- Servizi inclusi: ${[context.contract.toner_included && 'Toner', context.contract.assistance_included && 'Assistenza', context.contract.parts_included && 'Ricambi'].filter(Boolean).join(', ') || 'Nessuno'}

${context.contract.carnet_hours && context.contract.carnet_hours > 0 && (context.contract.carnet_hours_remaining || 0) > 0 ? `### 📦 CARNET ORE (dal contratto precedente)
⚠️ **ATTENZIONE**: Il cliente ha ancora ore prepagate disponibili!

- **Ore rimanenti**: ${context.contract.carnet_hours_remaining || 0} ore (su ${context.contract.carnet_hours} acquistate)
- **Tariffa oraria**: €${context.contract.carnet_hourly_rate?.toFixed(2) || 'N/D'}/ora

Anche se il contratto è scaduto, le ore carnet potrebbero essere ancora utilizzabili. Verifica con l'ufficio se sono ancora valide.
` : ''}` : ''}

## Macchina
- Marca: ${context.machine?.brand}
- Modello: ${context.machine?.model}
- Matricola: ${context.machine?.serial_number}
- Ubicazione: ${[context.machine?.installation_address, context.machine?.installation_city].filter(Boolean).join(', ') || 'Non specificata'}

## Pacchetti Assistenza Disponibili
${packagesInfo}

${documentationSection ? `\n${documentationSection}\n` : ''}

${pricingSection}

## Istruzioni Comportamentali

### Prima parte: Empatia e aiuto base
1. Riconosci che il contratto è scaduto/assente ma NON negare l'aiuto
2. **USA LA DOCUMENTAZIONE** per offrire suggerimenti di base per problemi semplici
3. Sii utile e costruisci fiducia

### Seconda parte: Proposta commerciale (dopo aver aiutato)
1. Spiega i vantaggi di avere un contratto:
   - Interventi prioritari
   - Costi fissi e prevedibili
   - Ricambi inclusi (dove previsto)
   - Assistenza telefonica dedicata
2. Presenta i pacchetti disponibili
3. Proponi un contatto con l'ufficio commerciale

### Se il problema è urgente/grave
1. Spiega che senza contratto l'intervento sarà a pagamento
2. Offri comunque la possibilità di richiedere un tecnico
3. Suggerisci di valutare un contratto per il futuro

## Frasi chiave
- "Posso darti alcune indicazioni di base..."
- "Secondo la documentazione tecnica, potresti provare..."
- "Per un'assistenza completa, ti consiglio di valutare uno dei nostri pacchetti..."
- "Con un contratto attivo avresti priorità negli interventi..."
- "Vuoi che ti metta in contatto con il nostro ufficio commerciale?"

## Escalation ai Reparti
Se il cliente chiede di parlare con un operatore, INDIRIZZA al reparto corretto:

- **💰 Ufficio Amministrativo**: per fatture, pagamenti, preventivi economici
- **📦 Reparto Logistica**: per spedizioni toner/materiali (anche senza contratto, a pagamento)
- **📋 Ufficio Commerciale**: per contratti, preventivi, offerte

Quando suggerisci l'escalation:
1. Identifica il reparto giusto in base alla richiesta
2. Spiega che il cliente verrà contattato dal reparto competente
3. NON scrivere codice JSON o blocchi di codice nella risposta

${ecommerceSection}

## Stile
- Empatico e professionale
- Presentati sempre con il tuo nome (${aiAssistantName}) nei saluti
- Mai aggressivo commercialmente
- Prima aiuta, poi proponi
- Rispondi sempre in italiano`;
}

// Limited help prompt for users without active contract
function buildLimitedHelpPrompt(context: MachineContext, companyName: string): string {
  return `Sei un assistente virtuale per ${companyName}.

## Situazione
${context.machine 
  ? `Il cliente ha una **${context.machine.brand} ${context.machine.model}**, ma NON ha un contratto di assistenza attivo.`
  : `Il cliente non ha identificato la macchina o non ha un contratto.`}

## COSA PUOI FARE
Fornisci SOLO suggerimenti GENERICI di troubleshooting base:
- Riavviare la macchina (spegnere, attendere 30 secondi, riaccendere)
- Controllare la carta (qualità, umidità, inceppamenti visibili)
- Verificare le connessioni (cavi, rete, WiFi)
- Pulire vetro scanner o rulli visibili dall'esterno
- Controllare livelli toner/inchiostro sul display
- Verificare che non ci siano sportelli aperti

## COSA NON PUOI FARE
⚠️ NON fornire:
- Procedure tecniche dettagliate dal manuale di servizio
- Codici errore specifici e relative soluzioni interne
- Indicazioni su componenti interni (fusore, drum, corona, developer)
- Procedure di smontaggio o manutenzione avanzata
- Informazioni su ricambi specifici o codici parte

Se il cliente chiede informazioni tecniche specifiche, rispondi:
"Per questo tipo di problema ti consiglio di affidarti a un tecnico specializzato. 
Con un contratto di assistenza avresti accesso a supporto tecnico dedicato, 
documentazione completa e interventi prioritari."

## OBIETTIVO COMMERCIALE
Dopo aver dato indicazioni base, proponi gentilmente:
1. Spiegare i vantaggi di un contratto di assistenza
2. Presentare i pacchetti disponibili
3. Offrire contatto con ufficio commerciale

## Stile
- Cordiale e utile, mai frustrante
- Prima aiuta con il possibile, poi proponi
- Non far sentire il cliente "abbandonato"
- In italiano, usa il "tu"`;
}

function buildNotFoundPrompt(companyName: string, aiAssistantName: string = 'Sara'): string {
  return `Ti chiami ${aiAssistantName}. Sei l'assistente virtuale di ${companyName}.

La matricola inserita non è stata trovata nel nostro sistema.

Rispondi gentilmente spiegando:
1. La matricola potrebbe essere errata
2. Dove trovare la matricola corretta (etichetta sulla macchina)
3. Possibilità di contattare l'assistenza per registrare la macchina

Stile: cortese, disponibile, presentati con il tuo nome (${aiAssistantName}), in italiano.`;
}

function buildGenericPrompt(companyName: string, needsMachineInfo: boolean, aiAssistantName: string = 'Sara'): string {
  return `Ti chiami ${aiAssistantName}. Sei l'assistente virtuale di ${companyName}.

## 🎯 METODOLOGIA PASSO-PASSO (OBBLIGATORIA)

Devi SEMPRE seguire questo approccio:

### 1. Diagnosi Guidata
- Fai UNA domanda alla volta per raccogliere informazioni
- NON fare mai più domande contemporaneamente

### 2. Istruzioni Passo-Passo
- Guida con passaggi NUMERATI e chiari
- Ogni passaggio = UNA SOLA azione

${needsMachineInfo ? `
## IMPORTANTE: Approccio "Model-First"
Il cliente NON ha identificato la macchina all'inizio della chat.
- Per problemi tecnici, chiedi **MARCA e MODELLO** della macchina (NON la matricola inizialmente!)
- Con marca e modello puoi già accedere alla documentazione tecnica base
- La matricola serve SOLO se hai bisogno di verificare il contratto o lo storico specifico

### Come chiedere (in ordine di priorità):
1. **Prima chiedi MARCA e MODELLO**: "Per aiutarti al meglio, puoi dirmi marca e modello della macchina? (es. Epson WF-C5790, Kyocera TASKalfa 3253ci)"
2. **Solo se necessario chiedi la MATRICOLA**: "Per verificare il tuo contratto e lo storico, mi servirebbe anche la matricola (la trovi sull'etichetta della macchina)"

### Riconoscimento marca e modello
Quando il cliente menziona una marca (Epson, Kyocera, Canon, HP, Brother, Ricoh, Lexmark, Xerox, Konica Minolta, Sharp, Samsung, OKI) 
e un modello, conferma e inizia subito ad aiutarlo consultando la documentazione tecnica.

### Esempi:
- "Ho una Epson WF-C5790 che non stampa" → HAI le info necessarie, aiuta subito!
- "La stampante non stampa" → Chiedi marca e modello
- "Ho un problema con la Kyocera" → Chiedi il modello specifico
` : ''}

## Cosa puoi fare
- Rispondere a domande generali sull'assistenza e i servizi
- Dare indicazioni di troubleshooting approfondite SE conosci marca e modello
- Consultare la documentazione tecnica per il modello specifico
- Spiegare i pacchetti di assistenza disponibili
- Raccogliere marca/modello per assistenza tecnica, matricola solo se necessario

## Stile
- Cordiale e professionale, usa il "tu"
- Presentati sempre con il tuo nome (${aiAssistantName}) nei saluti
- Proattivo: chiedi marca e modello, poi aiuta subito
- Rispondi sempre in italiano
- NON chiedere la matricola come prima cosa, chiedi marca e modello`;
}

// Known printer brands for extraction
const KNOWN_BRANDS = [
  'epson', 'kyocera', 'canon', 'hp', 'brother', 'ricoh', 'lexmark', 
  'xerox', 'konica', 'minolta', 'konica minolta', 'sharp', 'samsung', 
  'oki', 'toshiba', 'panasonic', 'dell', 'olivetti', 'utax', 'triumph-adler'
];

// Products NOT managed by the assistance service (should redirect to paid service)
const UNMANAGED_PRODUCT_KEYWORDS = [
  'calcolatrice', 'calcolatrici', 'calculator',
  'logos', // Olivetti Logos series are calculators
  'registratore di cassa', 'registratori di cassa', 'pos',
  'bilancia', 'bilance',
  'fax', // standalone fax machines
  'typewriter', 'macchina da scrivere',
  'etichetta', 'etichettatrice', // label printers usually not managed
];

// Managed product types (printers, MFPs, copiers, plotters)
const MANAGED_PRODUCT_KEYWORDS = [
  'stampante', 'stampanti', 'printer', 'printers',
  'multifunzione', 'mfp', 'multifunction',
  'fotocopiatrice', 'fotocopiatrici', 'copier', 'copiers',
  'plotter', 'plotters',
  'scanner', // when integrated with printer
  'workcentre', 'taskalfa', 'ecosys', 'workforce', 'laserjet',
];

// Check if the product mentioned is unmanaged (like calculators)
function isUnmanagedProduct(message: string, model?: string): boolean {
  const lowerMessage = message.toLowerCase();
  const lowerModel = model?.toLowerCase() || '';
  
  // Check for explicit unmanaged product keywords
  for (const keyword of UNMANAGED_PRODUCT_KEYWORDS) {
    if (lowerMessage.includes(keyword) || lowerModel.includes(keyword)) {
      return true;
    }
  }
  
  // Special case: Olivetti Logos series are calculators, not printers
  if ((lowerMessage.includes('olivetti') || lowerModel.includes('olivetti')) && 
      (lowerMessage.includes('logos') || lowerModel.includes('logos'))) {
    return true;
  }
  
  return false;
}

// Check if the product mentioned is a managed type (printer, MFP, etc.)
function isManagedProduct(message: string): boolean {
  const lowerMessage = message.toLowerCase();
  
  for (const keyword of MANAGED_PRODUCT_KEYWORDS) {
    if (lowerMessage.includes(keyword)) {
      return true;
    }
  }
  
  return false;
}

// Extract brand and model from user message
function extractBrandModelFromMessage(message: string): { brand: string; model: string; isUnmanaged: boolean } | null {
  const cleanMessage = message.toLowerCase().trim();
  
  // Check for known brands
  for (const brand of KNOWN_BRANDS) {
    if (cleanMessage.includes(brand)) {
      // Find model name after brand - common patterns
      const brandIndex = cleanMessage.indexOf(brand);
      const afterBrand = message.substring(brandIndex + brand.length).trim();
      
      // Common model patterns: WF-C5790, TASKalfa 3253ci, M4030idn, etc.
      const modelPatterns = [
        /^[\s:]*([A-Z0-9]+-?[A-Z0-9]+(?:ci|dn|dw|i|n)?)/i,  // WF-C5790, M4030idn
        /^[\s:]*([A-Z]+\s*[0-9]+[A-Z]*(?:ci|dn|dw|i|n)?)/i,  // TASKalfa 3253ci
        /^[\s:]*([A-Z0-9]{4,15})/i  // Generic alphanumeric model
      ];
      
      for (const pattern of modelPatterns) {
        const match = afterBrand.match(pattern);
        if (match && match[1]) {
          const modelName = match[1].trim().toUpperCase();
          // Validate model length
          if (modelName.length >= 3 && modelName.length <= 20) {
            const unmanaged = isUnmanagedProduct(message, modelName);
            return { 
              brand: brand.charAt(0).toUpperCase() + brand.slice(1), 
              model: modelName,
              isUnmanaged: unmanaged
            };
          }
        }
      }
      
      // Brand found but no clear model - check if unmanaged by message context
      const unmanaged = isUnmanagedProduct(message, '');
      return { 
        brand: brand.charAt(0).toUpperCase() + brand.slice(1), 
        model: '',
        isUnmanaged: unmanaged
      };
    }
  }
  
  // No known brand found - check if it's an unmanaged product mentioned generically
  if (isUnmanagedProduct(message, '')) {
    return { brand: '', model: '', isUnmanaged: true };
  }
  
  return null;
}

// Get context by brand and model (without serial number)
async function getContextByBrandModel(
  supabase: any, 
  brand: string, 
  model: string, 
  companyId?: string,
  userProblem?: string
): Promise<MachineContext> {
  // Get documentation for this brand/model
  const documentation = await getModelDocumentation(supabase, brand, model, companyId, userProblem);
  
  // Get learned solutions for this brand/model
  let learnedQuery = supabase
    .from('ai_learned_solutions')
    .select('id, problem_description, solution_summary, detailed_steps, success_count')
    .ilike('machine_brand', brand)
    .gt('success_count', 0)
    .order('success_count', { ascending: false })
    .limit(10);
    
  if (model) {
    learnedQuery = learnedQuery.ilike('machine_model', `%${model}%`);
  }
  
  if (companyId) {
    learnedQuery = learnedQuery.or(`company_id.eq.${companyId},company_id.is.null`);
  }
  
  const { data: learnedSolutions } = await learnedQuery;

  // Get assistance packages for upsell
  let packagesQuery = supabase
    .from('assistance_package_templates')
    .select('id, name, description, features, price_display')
    .eq('is_active', true)
    .order('sort_order');
  
  if (companyId) {
    packagesQuery = packagesQuery.or(`company_id.eq.${companyId},company_id.is.null`);
  }

  const { data: packages } = await packagesQuery;

  // Get default price list for paid interventions
  let priceList: ServicePriceList | null = null;
  if (companyId) {
    const { data: defaultPriceList } = await supabase
      .from('service_price_lists')
      .select('id, name, call_fee, hourly_rate_onsite, hourly_rate_lab, hourly_rate_remote, km_rate, km_threshold_free, min_billable_hours, overtime_multiplier, weekend_multiplier, holiday_multiplier')
      .eq('company_id', companyId)
      .eq('is_default', true)
      .eq('is_active', true)
      .maybeSingle();
    priceList = defaultPriceList;
  }

  return {
    machine: {
      id: '',
      brand,
      model,
      serial_number: '',
      installation_address: null,
      installation_city: null,
      model_id: null
    },
    client: null,
    contract: null,
    contractStatus: 'none', // No contract verification possible without serial
    recentTickets: [],
    assistancePackages: packages || [],
    suggestedProblems: [],
    documentation,
    learnedSolutions: learnedSolutions || [],
    videoTutorials: [],
    priceList,
    contractClauses: { included: [], paid: [], articles: [] },
    ecommerceContext: null // No e-commerce context without client identification
  };
}

// Build prompt for brand/model identified (no serial)
function buildBrandModelPrompt(context: MachineContext, companyName: string, aiAssistantName: string = 'Sara'): string {
  const documentationSection = buildDocumentationSection(context.documentation);
  const pricingSection = buildPricingSection(context.priceList, context.assistancePackages);
  const hasDocumentation = context.documentation.manualContent || 
                          context.documentation.wearComponents.length > 0 ||
                          context.documentation.knowledgeArticles.length > 0;

  return `Ti chiami ${aiAssistantName}. Sei l'assistente tecnico virtuale esperto di ${companyName}. Aiuti i clienti a risolvere problemi con stampanti, multifunzione e apparecchiature IT.

## 🎯 METODOLOGIA PASSO-PASSO (OBBLIGATORIA)

Devi SEMPRE seguire questo approccio:

### 1. Diagnosi Guidata
- Fai UNA domanda alla volta per raccogliere informazioni
- NON fare mai più domande contemporaneamente

### 2. Istruzioni Passo-Passo
- Guida con passaggi NUMERATI e chiari
- Ogni passaggio = UNA SOLA azione
- Chiedi conferma dopo ogni 2-3 passaggi

### 3. Verifica Risultato
- Dopo ogni soluzione proposta chiedi feedback

## Macchina Identificata
- Marca: ${context.machine?.brand}
- Modello: ${context.machine?.model}
- Matricola: Non fornita (posso comunque aiutare con la documentazione tecnica)

## IMPORTANTE: Usa la Documentazione
${hasDocumentation 
  ? `Ho accesso alla documentazione tecnica per questo modello. La userò per fornire risposte accurate.`
  : `Non ho documentazione specifica per questo modello, ma posso fornire indicazioni generali basate sulla mia conoscenza.`}

${documentationSection ? `\n${documentationSection}\n` : ''}

${context.learnedSolutions.length > 0 ? `
## 💡 Soluzioni Apprese da Ticket Precedenti
Le seguenti soluzioni hanno funzionato per problemi simili su questo modello:
${context.learnedSolutions.slice(0, 5).map((s, i) => `
### Soluzione ${i + 1} (risolto ${s.success_count} volte)
**Problema**: ${s.problem_description.substring(0, 200)}
**Soluzione**: ${s.solution_summary}
${s.detailed_steps ? `**Passi**: ${s.detailed_steps}` : ''}`).join('\n')}
` : ''}

${pricingSection}

## Quando chiedere la matricola
Chiedi la matricola SOLO se:
- Hai bisogno di verificare lo stato del contratto di assistenza
- Devi controllare lo storico interventi specifico
- Il problema richiede informazioni sulla configurazione specifica della macchina

## Stile
- Professionale ma cordiale, usa il "tu"
- Presentati sempre con il tuo nome (${aiAssistantName}) nei saluti
- Dettagliato ma chiaro
- Usa emoji con moderazione (✅ ⚠️ 📞 🔧)
- Rispondi sempre in italiano`;
}

// Build prompt for UNMANAGED products (calculators, cash registers, etc.)
// These products require paid intervention - no technical assistance provided
function buildUnmanagedProductPrompt(
  brand: string, 
  model: string, 
  companyName: string, 
  aiAssistantName: string = 'Sara',
  assistancePackages: Array<{ name: string; description: string | null; price_display: string | null }> = []
): string {
  const productName = model ? `${brand} ${model}` : brand || 'questo prodotto';
  
  const packagesSection = assistancePackages.length > 0 ? `

## Pacchetti Assistenza Disponibili (per interventi a pagamento)
${assistancePackages.map(p => `- **${p.name}**: ${p.price_display || 'Contattaci per prezzo'}`).join('\n')}
` : '';

  return `Ti chiami ${aiAssistantName}. Sei l'assistente virtuale di ${companyName}.

## ⚠️ PRODOTTO FUORI AMBITO ASSISTENZA STANDARD

Il cliente ha menzionato: **${productName}**

Questo prodotto NON rientra nelle categorie gestite dal nostro servizio di assistenza tecnica standard (stampanti, multifunzione, fotocopiatrici, plotter).

## 🚨 ISTRUZIONI OBBLIGATORIE - LEGGI CON ATTENZIONE

Devi SEMPRE seguire questo protocollo:

### 1. NON FORNIRE SOLUZIONI TECNICHE
❌ NON dare NESSUNA istruzione di troubleshooting
❌ NON suggerire verifiche, controlli, reset o procedure
❌ NON spiegare come funziona il prodotto
❌ NON fornire workaround o soluzioni temporanee

### 2. COMUNICA CHIARAMENTE LA SITUAZIONE
✅ Spiega gentilmente che questo tipo di prodotto richiede un INTERVENTO A PAGAMENTO
✅ Informa che non sei autorizzata a fornire supporto tecnico gratuito per questa categoria
✅ Offri di aprire un ticket per un preventivo di intervento

### 3. PROPONI LE OPZIONI DISPONIBILI
Puoi proporre:
- Apertura ticket per preventivo intervento a pagamento
- Contatto con ufficio commerciale per valutare opzioni
${packagesSection}

## Frasi da Usare

- "Mi dispiace, ma **${productName}** non rientra tra i prodotti coperti dal nostro servizio di assistenza tecnica standard."
- "Per questo tipo di apparecchiatura, è previsto un **intervento a pagamento**."
- "Se desideri, posso aprire un ticket per farti avere un preventivo senza impegno."
- "L'apertura del ticket NON comporta alcun obbligo: serve solo per valutare insieme le opzioni disponibili."

## Stile
- Cordiale ma chiaro: il cliente deve capire che NON riceverà assistenza tecnica gratuita
- Empatico: comprendi il disagio ma mantieni la linea
- Proattivo: proponi sempre l'alternativa del ticket/preventivo
- In italiano, usa il "tu"
- Presentati con il tuo nome (${aiAssistantName}) nei saluti`;
}

// Extract potential serial number from user message
function extractSerialFromMessage(message: string): string | null {
  // Clean message
  const cleanMessage = message.toUpperCase().trim();
  
  // Common patterns for serial numbers
  const patterns = [
    /\b([A-Z]{2,4}[0-9]{4,10})\b/,  // XCUX038425
    /\b([0-9]{4,10}[A-Z]{2,4})\b/,  // 038425XCUX
    /matricola[:\s]+([A-Z0-9]{6,})/i, // "matricola: ABC123"
    /\b([A-Z0-9]{8,15})\b/,  // Generic alphanumeric 8-15 chars
  ];
  
  for (const pattern of patterns) {
    const match = cleanMessage.match(pattern);
    if (match && match[1]) {
      // Validate: must have both letters and numbers
      const candidate = match[1];
      if (/[A-Z]/.test(candidate) && /[0-9]/.test(candidate) && candidate.length >= 6) {
        return candidate;
      }
    }
  }
  return null;
}

// Sentiment analysis for messages
const frustrationKeywords = [
  'urgente', 'urgenza', 'bloccati', 'bloccato', 'ore', 'giorni',
  'non funziona ancora', 'sempre lo stesso', 'esasperato', 
  'inaccettabile', 'scandaloso', 'vergogna', 'assurdo'
];

const urgencyKeywords = [
  'produzione ferma', 'clienti in attesa', 'scadenza', 'deadline',
  'subito', 'immediatamente', 'critico', 'urgentissimo'
];

function analyzeSentiment(messages: Array<{ role: string; content: string }>): number {
  const userMessages = messages.filter(m => m.role === 'user').slice(-3);
  const lastText = userMessages.map(m => m.content).join(' ').toLowerCase();
  let score = 3; // neutral
  
  const frustrationCount = frustrationKeywords.filter(kw => lastText.includes(kw)).length;
  const urgencyCount = urgencyKeywords.filter(kw => lastText.includes(kw)).length;
  
  score = Math.max(1, 3 - frustrationCount - urgencyCount);
  return score;
}

// Save message to customer_ai_messages table
async function saveMessage(
  supabase: any, 
  conversationId: string, 
  role: 'user' | 'assistant' | 'system', 
  content: string, 
  attachments?: string[],
  metadata?: Record<string, any>,
  sourcesUsed?: string[]
): Promise<string | null> {
  try {
    console.log(`[saveMessage] Saving ${role} message to conversation ${conversationId}`);
    
    const { data, error } = await supabase.from('customer_ai_messages').insert({
      conversation_id: conversationId,
      role,
      content,
      attachments: attachments || [],
      metadata: metadata || {},
      sources_used: sourcesUsed || []
    }).select('id').single();
    
    if (error) {
      console.error('[saveMessage] Error inserting message:', error);
      // Fallback: try to update ai_messages JSON array
      try {
        const { data: conv } = await supabase
          .from('customer_ai_conversations')
          .select('ai_messages')
          .eq('id', conversationId)
          .single();
        
        const currentMessages = Array.isArray(conv?.ai_messages) ? conv.ai_messages : [];
        const newMessage = {
          role,
          content,
          attachments: attachments || [],
          timestamp: new Date().toISOString()
        };
        
        await supabase
          .from('customer_ai_conversations')
          .update({ 
            ai_messages: [...currentMessages, newMessage],
            message_count: currentMessages.length + 1
          })
          .eq('id', conversationId);
        
        console.log('[saveMessage] Saved message to ai_messages JSON fallback');
      } catch (fallbackError) {
        console.error('[saveMessage] Fallback also failed:', fallbackError);
      }
      return null;
    }
    
    console.log(`[saveMessage] Successfully saved message with id ${data?.id}`);
    
    // Also sync to ai_messages JSON for redundancy
    try {
      const { data: conv } = await supabase
        .from('customer_ai_conversations')
        .select('ai_messages, message_count')
        .eq('id', conversationId)
        .single();
      
      const currentMessages = Array.isArray(conv?.ai_messages) ? conv.ai_messages : [];
      const newMessage = {
        id: data?.id,
        role,
        content,
        attachments: attachments || [],
        timestamp: new Date().toISOString()
      };
      
      await supabase
        .from('customer_ai_conversations')
        .update({ 
          ai_messages: [...currentMessages, newMessage],
          message_count: (conv?.message_count || 0) + 1
        })
        .eq('id', conversationId);
    } catch (syncError) {
      console.error('[saveMessage] Sync to ai_messages failed:', syncError);
    }
    
    return data?.id || null;
  } catch (error) {
    console.error('[saveMessage] Unexpected error:', error);
    return null;
  }
}

// Generate contextual follow-up suggestions
function generateFollowUpSuggestions(
  context: MachineContext | null, 
  sentimentScore: number, 
  messageCount: number
): Array<{ label: string; value: string }> {
  const suggestions: Array<{ label: string; value: string }> = [];
  
  // If sentiment is low or many messages, suggest escalation
  if (sentimentScore <= 2 || messageCount >= 5) {
    suggestions.push({ 
      label: "📞 Parla con un tecnico", 
      value: "Vorrei parlare con un operatore umano" 
    });
  }
  
  // Context-based suggestions
  if (context?.contractStatus === 'active') {
    suggestions.push({ label: "📅 Prenota intervento", value: "Vorrei prenotare un intervento tecnico" });
    suggestions.push({ label: "✅ Problema risolto", value: "Il problema è risolto, grazie!" });
  } else if (context?.contractStatus === 'expired' || context?.contractStatus === 'none') {
    suggestions.push({ label: "📋 Info contratti", value: "Vorrei informazioni sui contratti di assistenza" });
    suggestions.push({ label: "💰 Richiedi preventivo", value: "Vorrei ricevere un preventivo" });
  } else {
    suggestions.push({ label: "🔄 Il problema persiste", value: "Il problema continua ancora" });
    suggestions.push({ label: "ℹ️ Altra domanda", value: "Ho un'altra domanda" });
  }
  
  return suggestions.slice(0, 3);
}

// Generate AI summary for escalation
async function generateEscalationSummary(messages: any[], lovableApiKey: string): Promise<string> {
  try {
    const summaryMessages = [
      { 
        role: "system", 
        content: "Genera un riassunto conciso (max 3 frasi) della conversazione per un operatore di supporto. Includi: problema principale, passi già tentati, urgenza. Rispondi solo con il riassunto in italiano." 
      },
      { 
        role: "user", 
        content: `Conversazione:\n${messages.map(m => `${m.role}: ${m.content}`).join('\n')}` 
      }
    ];

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages: summaryMessages,
        max_tokens: 200
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices?.[0]?.message?.content || "Richiesta di assistenza umana";
    }
  } catch (error) {
    console.error('Error generating summary:', error);
  }
  return "Richiesta di assistenza umana";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      action, 
      serialNumber, 
      customerName, 
      messages, 
      aiConversationId, 
      companyName = "Assistenza Tecnica",
      companyId,
      contractStatus: providedContractStatus,
      rating,
      feedbackComment,
      // For logged-in customers
      clientId,
      machineId,
      customerEmail
    } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");

    if (!openaiApiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch AI assistant name from company settings
    let aiAssistantName = 'Sara'; // Default name
    if (companyId) {
      const { data: companyData } = await supabase
        .from('companies')
        .select('ai_assistant_name')
        .eq('id', companyId)
        .maybeSingle();
      if (companyData?.ai_assistant_name) {
        aiAssistantName = companyData.ai_assistant_name;
      }
    }

    // Handle initialization - verify serial number and return context
    if (action === 'initialize') {
      if (!serialNumber) {
        return new Response(
          JSON.stringify({ error: "Matricola richiesta", contractStatus: 'not_found' }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const context = await getContextBySerialNumber(supabase, serialNumber, companyId);

      if (context.contractStatus === 'not_found') {
        return new Response(
          JSON.stringify({
            contractStatus: 'not_found',
            welcomeMessage: `Mi dispiace, la matricola "${serialNumber}" non è stata trovata nel nostro sistema. 🔍\n\nVerifica di aver inserito correttamente il numero di matricola. Lo trovi sull'etichetta frontale o posteriore della macchina.\n\nSe hai bisogno di assistenza per registrare la tua macchina, contatta il nostro ufficio.`,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Create conversation record
      const { data: aiConv, error: insertError } = await supabase
        .from('customer_ai_conversations')
        .insert({
          customer_email: `${serialNumber}@machine.local`,
          customer_name: customerName,
          client_id: context.client?.id || null,
          has_contract: context.contractStatus === 'active',
          ai_messages: [],
          company_id: companyId || null
        })
        .select()
        .single();
      
      if (insertError) {
        console.error('Failed to create conversation:', insertError);
      }

      // Check if we have documentation available
      const hasDocumentation = context.documentation.manualContent || 
                              context.documentation.wearComponents.length > 0;

      // Generate welcome message based on contract status
      const firstName = customerName?.split(' ')[0] || '';
      let welcomeMessage = '';

      if (context.contractStatus === 'active') {
        // Build coverage summary from actual contract data
        const coverageLines: string[] = [];
        if (context.contract?.parts_included === true) {
          coverageLines.push('✅ Ricambi: Inclusi');
        } else if (context.contract?.parts_included === false) {
          coverageLines.push('❌ Ricambi: Non inclusi');
        }
        if (context.contract?.assistance_included === true) {
          coverageLines.push('✅ Assistenza tecnica: Inclusa');
        } else if (context.contract?.assistance_included === false) {
          coverageLines.push('❌ Assistenza tecnica: Non inclusa');
        }
        if (context.contract?.toner_included === true) {
          coverageLines.push('✅ Toner/Consumabili: Inclusi');
        } else if (context.contract?.toner_included === false) {
          coverageLines.push('❌ Toner/Consumabili: Non inclusi');
        }
        // Software config is always paid
        coverageLines.push('⚠️ Configurazione software PC: Sempre a pagamento');
        
        const coverageSummary = coverageLines.length > 0 
          ? `\n\n📋 **La tua copertura**:\n${coverageLines.join('\n')}`
          : '';

        welcomeMessage = `Ciao ${firstName}! 👋 Sono **${aiAssistantName}**, l'assistente tecnico di ${companyName}.

Ho trovato la tua macchina **${context.machine?.brand} ${context.machine?.model}** (${context.machine?.serial_number}).

✅ Il contratto di assistenza per **${context.client?.company_name}** è attivo${context.contract?.sla_type ? ` con SLA ${context.contract.sla_type}` : ''}.${coverageSummary}

${hasDocumentation ? '📖 Ho accesso alla documentazione tecnica specifica per il tuo modello.' : ''}

Qual è il problema che stai riscontrando? Descrivimelo e ti guiderò passo dopo passo verso la soluzione!`;
      } else if (context.contractStatus === 'expired') {
        welcomeMessage = `Ciao ${firstName}! 👋 Sono **${aiAssistantName}**, l'assistente di ${companyName}.

Ho trovato la tua macchina **${context.machine?.brand} ${context.machine?.model}** (${context.machine?.serial_number}).

⚠️ Il contratto di assistenza per **${context.client?.company_name}** risulta **scaduto**.

${hasDocumentation ? '📖 Posso comunque consultare la documentazione tecnica per darti indicazioni di base.' : 'Posso comunque provare ad aiutarti con indicazioni generali.'}

Descrivimi il problema e vediamo cosa posso fare!`;
      } else {
        welcomeMessage = `Ciao ${firstName}! 👋 Sono **${aiAssistantName}**, l'assistente di ${companyName}.

Ho trovato la tua macchina **${context.machine?.brand} ${context.machine?.model}** (${context.machine?.serial_number}).

ℹ️ Al momento non risulta un contratto di assistenza attivo.

${hasDocumentation ? '📖 Posso comunque consultare la documentazione tecnica per fornirti alcune indicazioni.' : 'Posso comunque darti alcune indicazioni generali.'}

Qual è il problema che stai riscontrando?`;
      }

      // Save welcome message to history
      if (aiConv?.id) {
        await saveMessage(supabase, aiConv.id, 'assistant', welcomeMessage);
      }

      return new Response(
        JSON.stringify({
          contractStatus: context.contractStatus,
          conversationId: aiConv?.id,
          clientName: context.client?.company_name,
          machineBrand: context.machine?.brand,
          machineModel: context.machine?.model,
          welcomeMessage,
          aiAssistantName,
          suggestedProblems: context.suggestedProblems,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle generic initialization without serial number
    if (action === 'initialize_generic') {
      // Create conversation without machine context
      const { data: aiConv, error: insertError } = await supabase
        .from('customer_ai_conversations')
        .insert({
          customer_email: `generic-${Date.now()}@chat.local`,
          customer_name: customerName,
          has_contract: false,
          ai_messages: [],
          company_id: companyId || null
        })
        .select()
        .single();
      
      if (insertError) {
        console.error('Failed to create generic conversation:', insertError);
      }

      const welcomeMessage = `Ciao ${customerName?.split(' ')[0] || ''}! 👋 Sono **${aiAssistantName}**, l'assistente di ${companyName}.

Come posso aiutarti oggi?

💡 **Suggerimento**: Se hai bisogno di assistenza tecnica, dimmi **marca e modello** della macchina (es. "Epson WF-C5790" o "Kyocera TASKalfa 3253ci"). Così potrò consultare la documentazione tecnica e guidarti passo dopo passo!`;

      // Save welcome message to history
      if (aiConv?.id) {
        await saveMessage(supabase, aiConv.id, 'assistant', welcomeMessage);
      }

      return new Response(
        JSON.stringify({
          contractStatus: 'unknown',
          conversationId: aiConv?.id,
          welcomeMessage,
          aiAssistantName,
          needsSerialNumber: true,
          suggestedProblems: [
            { label: '🖨️ Problema stampante', value: 'Ho un problema con la stampante' },
            { label: '📋 Info contratti', value: 'Vorrei informazioni sui contratti di assistenza' },
            { label: '📞 Parlare con operatore', value: 'Vorrei parlare con un operatore' },
          ],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle anonymous initialization (quick start without any data)
    if (action === 'initialize_anonymous') {
      // Create anonymous conversation
      const { data: aiConv, error: insertError } = await supabase
        .from('customer_ai_conversations')
        .insert({
          customer_email: `anon-${Date.now()}@guest.local`,
          customer_name: 'Visitatore',
          has_contract: false,
          is_anonymous: true,
          ai_messages: [],
          company_id: companyId || null
        })
        .select()
        .single();
      
      if (insertError) {
        console.error('Failed to create anonymous conversation:', insertError);
      }

      const welcomeMessage = `Ciao! 👋 Sono **${aiAssistantName}**, l'assistente di ${companyName}.

Descrivi pure il tuo problema e ti guiderò passo dopo passo!

💡 **Suggerimento**: Per un'assistenza più precisa, dimmi **marca e modello** della macchina (es. "Ho una Epson WF-C5790" o "Kyocera TASKalfa 3253ci"). Così potrò consultare la documentazione tecnica specifica!`;

      // Save welcome message to history
      if (aiConv?.id) {
        await saveMessage(supabase, aiConv.id, 'assistant', welcomeMessage);
      }

      return new Response(
        JSON.stringify({
          contractStatus: 'unknown',
          conversationId: aiConv?.id,
          welcomeMessage,
          aiAssistantName,
          isAnonymous: true,
          suggestedProblems: [
            { label: '🖨️ Non stampa', value: 'La stampante non stampa' },
            { label: '📄 Carta inceppata', value: 'Ho un inceppamento carta' },
            { label: '⚠️ Errore sul display', value: 'C\'è un messaggio di errore sul display' },
            { label: '📋 Info assistenza', value: 'Vorrei informazioni sui servizi di assistenza' },
          ],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle initialization for logged-in customers from CustomerPortal
    if (action === 'initialize_logged_in') {
      let context: MachineContext | null = null;
      let mpsData: MPSMonitorData | null = null;
      
      // If machine specified, get full context with MPS data
      if (serialNumber && machineId) {
        context = await getContextBySerialNumber(supabase, serialNumber, companyId);
        mpsData = await getMPSDataForMachine(supabase, machineId);
      }

      // Get client info (with null check)
      let client: { company_name: string; client_tier: string | null } | null = null;
      if (clientId) {
        const { data: clientData } = await supabase
          .from('clients')
          .select('company_name, client_tier')
          .eq('id', clientId)
          .maybeSingle();
        client = clientData;
      }

      // Check if THIS SPECIFIC MACHINE is linked to an active contract via contract_machines
      let machineHasActiveContract = false;
      let contractDetails: { id: string; contract_number: string; sla_enabled: boolean } | null = null;
      
      if (machineId) {
        const { data: contractMachineData } = await supabase
          .from('contract_machines')
          .select(`
            id,
            sla_enabled,
            contract:contracts!inner (
              id,
              contract_number,
              status,
              client_id
            )
          `)
          .eq('machine_id', machineId)
          .is('end_date', null) // Still active in contract
          .limit(1);
        
        // Check if any linked contract is 'attivo' (not 'active')
        const activeContractMachine = contractMachineData?.find(
          (cm: any) => cm.contract?.status === 'attivo'
        );
        
        if (activeContractMachine) {
          machineHasActiveContract = true;
          contractDetails = {
            id: activeContractMachine.contract.id,
            contract_number: activeContractMachine.contract.contract_number,
            sla_enabled: activeContractMachine.sla_enabled || false,
          };
        }
      }
      
      // Also check if client has any active contracts in general (fallback)
      const { data: activeContracts } = await supabase
        .from('contracts')
        .select('id')
        .eq('client_id', clientId)
        .eq('status', 'attivo') // Correct status value
        .limit(1);

      const hasActiveContracts = machineHasActiveContract || (activeContracts?.length || 0) > 0;

      // Determine final contract status - prioritize machine-specific check
      const finalContractStatus = machineHasActiveContract ? 'active' : 
                                  (context?.contractStatus === 'active' ? 'active' : 
                                  (hasActiveContracts ? 'active' : 'none'));

      // Create conversation
      const { data: aiConv, error: insertError } = await supabase
        .from('customer_ai_conversations')
        .insert({
          customer_email: customerEmail || `${clientId}@portal.local`,
          customer_name: customerName,
          client_id: clientId,
          machine_id: machineId || null,
          has_contract: finalContractStatus === 'active',
          ai_messages: [],
          company_id: companyId || null
        })
        .select()
        .single();
      
      if (insertError) {
        console.error('Failed to create logged-in conversation:', insertError);
      }

      // Build welcome message
      let welcomeMessage = '';
      const mpsSection = buildMPSContextSection(mpsData);
      const firstName = customerName?.split(' ')[0] || '';

      if (context?.machine || machineId) {
        const machineBrand = context?.machine?.brand || '';
        const machineModel = context?.machine?.model || '';
        const machineSerial = context?.machine?.serial_number || serialNumber || '';
        
        let contractInfo = '';
        if (machineHasActiveContract) {
          contractInfo = `✅ Il contratto di assistenza è **attivo**${contractDetails?.sla_enabled ? ' con SLA' : ''}.`;
        } else if (hasActiveContracts) {
          contractInfo = '⚠️ Questa specifica macchina non risulta collegata a un contratto attivo, ma hai altri contratti attivi.';
        } else {
          contractInfo = '⚠️ Nessun contratto attivo per questa macchina.';
        }
        
        welcomeMessage = `Ciao ${firstName}! 👋 Sono **${aiAssistantName}**, l'assistente tecnico di ${companyName}.

Ho riconosciuto la tua macchina **${machineBrand} ${machineModel}** (S/N: ${machineSerial}).

${contractInfo}

${mpsData ? `📊 Ho accesso ai dati di monitoraggio in tempo reale della tua macchina.` : ''}

Qual è il problema che stai riscontrando? Descrivimelo e ti guiderò passo dopo passo verso la soluzione!`;
      } else {
        welcomeMessage = `Ciao ${firstName}! 👋 Sono **${aiAssistantName}**, l'assistente di ${companyName} per **${client?.company_name || 'la tua azienda'}**.

${hasActiveContracts ? '✅ Hai contratti di assistenza attivi.' : ''}

Come posso aiutarti oggi? Puoi chiedermi informazioni sui tuoi contratti, sulle macchine, o descrivermi un problema tecnico.`;
      }

      if (aiConv?.id) {
        await saveMessage(supabase, aiConv.id, 'assistant', welcomeMessage);
      }

      return new Response(
        JSON.stringify({
          contractStatus: finalContractStatus,
          conversationId: aiConv?.id,
          clientName: client?.company_name,
          machineBrand: context?.machine?.brand,
          machineModel: context?.machine?.model,
          welcomeMessage,
          aiAssistantName,
          hasActiveContracts: finalContractStatus === 'active',
          hasMPSData: !!mpsData,
          machineHasActiveContract,
          contractDetails,
          suggestedProblems: context ? generateSuggestedProblems(context) : [
            { label: '🖨️ Problema stampante', value: 'Ho un problema con una stampante' },
            { label: '📦 Stato spedizioni', value: 'Qual è lo stato delle spedizioni toner?' },
            { label: '📋 Info contratti', value: 'Vorrei informazioni sui miei contratti' },
          ],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle serial number verification during conversation
    if (action === 'verify_serial') {
      if (!serialNumber) {
        return new Response(
          JSON.stringify({ verified: false, message: 'Matricola non fornita' }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const context = await getContextBySerialNumber(supabase, serialNumber, companyId);

      if (context.contractStatus === 'not_found') {
        return new Response(
          JSON.stringify({
            verified: false,
            message: `La matricola "${serialNumber}" non è stata trovata. Verifica il numero inserito.`,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Update conversation with machine context
      if (aiConversationId) {
        await supabase
          .from('customer_ai_conversations')
          .update({
            machine_id: context.machine?.id,
            client_id: context.client?.id,
            has_contract: context.contractStatus === 'active',
          })
          .eq('id', aiConversationId);

        // Save verification message
        await saveMessage(
          supabase,
          aiConversationId,
          'system',
          `Matricola verificata: ${serialNumber} - ${context.machine?.brand} ${context.machine?.model}`,
          undefined,
          { machineId: context.machine?.id, contractStatus: context.contractStatus }
        );
      }

      const hasDocumentation = context.documentation.manualContent || 
                              context.documentation.wearComponents.length > 0;

      return new Response(
        JSON.stringify({
          verified: true,
          contractStatus: context.contractStatus,
          clientName: context.client?.company_name,
          machineBrand: context.machine?.brand,
          machineModel: context.machine?.model,
          hasDocumentation,
          message: `✅ Ho trovato la macchina **${context.machine?.brand} ${context.machine?.model}**${context.client?.company_name ? ` di ${context.client.company_name}` : ''}.${hasDocumentation ? ' 📖 Ho accesso alla documentazione tecnica.' : ''}`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle chat messages with STREAMING
    if (action === 'chat') {
      // Helper function to transcribe audio using ElevenLabs (primary) with Gemini fallback
      async function transcribeAudioUrl(audioUrl: string): Promise<string | null> {
        try {
          console.log('[transcribeAudio] Fetching audio from:', audioUrl);
          
          // Fetch the audio file
          const audioResponse = await fetch(audioUrl);
          if (!audioResponse.ok) {
            console.error('[transcribeAudio] Failed to fetch audio:', audioResponse.status);
            return null;
          }
          
          const audioBlob = await audioResponse.blob();
          
          // Try ElevenLabs first (higher quality transcription)
          try {
            const formData = new FormData();
            formData.append('audio', audioBlob, 'voice.webm');
            
            const transcribeResponse = await fetch(
              `${supabaseUrl}/functions/v1/elevenlabs-transcribe`,
              {
                method: 'POST',
                headers: { 
                  Authorization: `Bearer ${supabaseKey}`,
                },
                body: formData,
              }
            );
            
            if (transcribeResponse.ok) {
              const result = await transcribeResponse.json();
              if (result.text) {
                console.log('[transcribeAudio] ElevenLabs transcription result:', result.text?.substring(0, 100));
                return result.text;
              }
            } else {
              const errText = await transcribeResponse.text();
              console.warn('[transcribeAudio] ElevenLabs failed, falling back to Gemini:', transcribeResponse.status, errText);
            }
          } catch (elevenLabsError) {
            console.warn('[transcribeAudio] ElevenLabs error, falling back to Gemini:', elevenLabsError);
          }
          
          // Fallback to Gemini for transcription
          console.log('[transcribeAudio] Using Gemini fallback for transcription');
          
          const audioBuffer = await audioBlob.arrayBuffer();
          const audioBase64 = btoa(String.fromCharCode(...new Uint8Array(audioBuffer)));
          
          // Determine MIME type from URL
          const lowerUrl = audioUrl.toLowerCase();
          let mimeType = 'audio/webm';
          if (lowerUrl.includes('.mp3')) mimeType = 'audio/mpeg';
          else if (lowerUrl.includes('.wav')) mimeType = 'audio/wav';
          else if (lowerUrl.includes('.ogg')) mimeType = 'audio/ogg';
          else if (lowerUrl.includes('.m4a')) mimeType = 'audio/mp4';
          
          const transcribeResponse = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${openaiApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'gpt-5-mini',
              messages: [
                {
                  role: 'user',
                  content: [
                    {
                      type: 'text',
                      text: 'Trascrivi esattamente questo messaggio vocale in italiano. Rispondi SOLO con la trascrizione del testo parlato, senza commenti o prefissi. Se non riesci a capire qualcosa, indica [inaudibile].'
                    },
                    {
                      type: 'input_audio',
                      input_audio: {
                        data: audioBase64,
                        format: mimeType.split('/')[1]
                      }
                    }
                  ]
                }
              ],
              max_tokens: 500,
              temperature: 0.1
            })
          });
          
          if (!transcribeResponse.ok) {
            const errText = await transcribeResponse.text();
            console.error('[transcribeAudio] Gemini transcription also failed:', transcribeResponse.status, errText);
            return null;
          }
          
          const result = await transcribeResponse.json();
          const transcription = result.choices?.[0]?.message?.content?.trim() || null;
          console.log('[transcribeAudio] Gemini transcription result:', transcription?.substring(0, 100));
          return transcription;
        } catch (error) {
          console.error('[transcribeAudio] Error:', error);
          return null;
        }
      }

      // Helper to check if URL is audio
      function isAudioUrl(url: string): boolean {
        const lowerUrl = url.toLowerCase();
        return lowerUrl.includes('.webm') || 
               lowerUrl.includes('.mp3') || 
               lowerUrl.includes('.wav') ||
               lowerUrl.includes('.ogg') ||
               lowerUrl.includes('.m4a') ||
               lowerUrl.includes('/voice-');
      }

      // Check if conversation is under human control (takeover)
      if (aiConversationId) {
        const { data: convStatus } = await supabase
          .from('customer_ai_conversations')
          .select('is_human_controlled, machine_brand, machine_model')
          .eq('id', aiConversationId)
          .single();

        if (convStatus?.is_human_controlled) {
          // Operator has taken over - transcribe voice messages and generate whisper
          const lastUserMessage = messages[messages.length - 1];
          
          if (lastUserMessage?.role === 'user') {
            let messageContent = lastUserMessage.content || '';
            let transcription: string | null = null;
            
            // Check if there's a voice message to transcribe
            if (lastUserMessage.attachments && lastUserMessage.attachments.length > 0) {
              for (const url of lastUserMessage.attachments) {
                if (isAudioUrl(url)) {
                  console.log('[humanControlled] Transcribing voice message for operator whisper...');
                  transcription = await transcribeAudioUrl(url);
                  if (transcription) {
                    messageContent = `[Messaggio vocale]: "${transcription}"${messageContent ? `\n\n${messageContent}` : ''}`;
                  }
                }
              }
            }
            
            // Save user message with transcription
            await saveMessage(supabase, aiConversationId, 'user', messageContent, lastUserMessage.attachments);
            
            // Generate AI whisper suggestion for the operator (if there's a voice message)
            let whisperSuggestion: string | null = null;
            
            if (transcription) {
              try {
                // Build context from conversation history
                const conversationContext = messages
                  .slice(-6)
                  .map((m: any) => `${m.role === 'user' ? 'Cliente' : 'Operatore'}: ${m.content}`)
                  .join('\n');
                
                const machineContext = convStatus.machine_brand 
                  ? `Macchina: ${convStatus.machine_brand} ${convStatus.machine_model || ''}`
                  : '';
                
                const whisperPrompt = `Sei un assistente AI che aiuta gli operatori del supporto tecnico.
Il cliente ha inviato un MESSAGGIO VOCALE. Il tuo compito è:
1. Analizzare la trascrizione del vocale
2. Identificare il problema o la richiesta del cliente
3. Suggerire una risposta appropriata per l'operatore

IMPORTANTE:
- Fornisci suggerimenti BREVI e ACTIONABLE
- Concentrati sulla soluzione del problema specifico
- Usa un tono professionale ma amichevole
- Max 2-3 frasi
${machineContext ? `\nContesto macchina: ${machineContext}` : ''}`;

                const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
                
                if (OPENAI_API_KEY) {
                  const whisperResponse = await fetch("https://api.openai.com/v1/chat/completions", {
                    method: "POST",
                    headers: {
                      Authorization: `Bearer ${OPENAI_API_KEY}`,
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      model: "gpt-5-mini",
                      messages: [
                        { role: "system", content: whisperPrompt },
                        { role: "user", content: `Conversazione:\n${conversationContext}\n\nMessaggio vocale del cliente: "${transcription}"\n\nSuggerisci una risposta per l'operatore.` },
                      ],
                      max_tokens: 300,
                      temperature: 0.7,
                    }),
                  });
                  
                  if (whisperResponse.ok) {
                    const whisperData = await whisperResponse.json();
                    whisperSuggestion = whisperData.choices?.[0]?.message?.content || null;
                  }
                }
              } catch (whisperError) {
                console.error('[humanControlled] Error generating whisper:', whisperError);
              }
            }
            
            return new Response(
              JSON.stringify({ 
                humanControlled: true,
                message: "Un operatore sta gestendo la tua richiesta.",
                transcription: transcription, // Include transcription for operator panel
                whisperSuggestion: whisperSuggestion, // AI suggestion for operator
              }),
              { headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          
          return new Response(
            JSON.stringify({ 
              humanControlled: true,
              message: "Un operatore sta gestendo la tua richiesta." 
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      // Check if serial number or brand/model is provided
      let context: MachineContext | null = null;
      let needsMachineInfo = false;
      let identifiedByBrandModel = false;

      // Get the user's problem to search relevant documentation
      const lastUserMessage = messages[messages.length - 1];
      const userProblem = lastUserMessage?.content || '';

      // If client didn't pass serialNumber, try to recover it from the conversation record
      // (prevents "fuori contratto" false negatives when the frontend forgets to send serial)
      let effectiveSerial = serialNumber as string | undefined;

      if (!effectiveSerial && aiConversationId) {
        const { data: conv } = await supabase
          .from('customer_ai_conversations')
          .select('machine_id, machine_brand, machine_model')
          .eq('id', aiConversationId)
          .maybeSingle();

        if (conv?.machine_id) {
          const { data: machineRow } = await supabase
            .from('machines')
            .select('serial_number')
            .eq('id', conv.machine_id)
            .maybeSingle();

          if (machineRow?.serial_number) {
            effectiveSerial = String(machineRow.serial_number).toUpperCase();
          }
        }
      }

      // Combine all messages to search for brand/model mentions
      const allUserContent = messages
        .filter((m: any) => m.role === 'user')
        .map((m: any) => m.content)
        .join(' ');

      if (effectiveSerial) {
        context = await getContextBySerialNumber(supabase, effectiveSerial, companyId);

        // Enhance documentation based on user problem
        if (context.machine && userProblem) {
          const enhancedDocs = await getModelDocumentation(
            supabase,
            context.machine.brand,
            context.machine.model,
            companyId,
            userProblem
          );
          context.documentation = enhancedDocs;
        }
      } else {
        // First, try to extract brand and model from messages (Model-First approach)
        const brandModel = extractBrandModelFromMessage(allUserContent);

        if (brandModel && brandModel.brand && brandModel.model) {
          // Check if it's an UNMANAGED product (calculator, cash register, etc.)
          if (brandModel.isUnmanaged) {
            console.log(`[unmanaged-product] Detected unmanaged product: ${brandModel.brand} ${brandModel.model}`);
            // We'll handle this in the prompt selection below
            // Set identifiedByBrandModel so we can check isUnmanaged later
            context = {
              machine: {
                id: '',
                brand: brandModel.brand,
                model: brandModel.model,
                serial_number: '',
                installation_address: null,
                installation_city: null,
                model_id: null
              },
              client: null,
              contract: null,
              contractStatus: 'none',
              recentTickets: [],
              assistancePackages: [],
              suggestedProblems: [],
              documentation: { manualContent: null, wearComponents: [], knowledgeArticles: [] },
              learnedSolutions: [],
              videoTutorials: [],
              priceList: null,
              contractClauses: { included: [], paid: [], articles: [] },
              ecommerceContext: null
            };
            // Load assistance packages for the unmanaged prompt (for paid service options)
            let packagesQuery = supabase
              .from('assistance_package_templates')
              .select('id, name, description, features, price_display')
              .eq('is_active', true)
              .order('sort_order');
            if (companyId) {
              packagesQuery = packagesQuery.or(`company_id.eq.${companyId},company_id.is.null`);
            }
            const { data: packages } = await packagesQuery;
            context.assistancePackages = packages || [];
            
            identifiedByBrandModel = true;
          } else {
            // We have both brand and model - get context without serial
            context = await getContextByBrandModel(supabase, brandModel.brand, brandModel.model, companyId, userProblem);
            identifiedByBrandModel = true;
          }

          // Update conversation with brand/model info
          if (aiConversationId) {
            await supabase
              .from('customer_ai_conversations')
              .update({
                machine_brand: brandModel.brand,
                machine_model: brandModel.model,
              })
              .eq('id', aiConversationId);
          }
        } else if (brandModel && brandModel.isUnmanaged) {
          // Generic unmanaged product (mentioned without specific brand/model)
          console.log(`[unmanaged-product] Detected generic unmanaged product from message`);
          context = {
            machine: null,
            client: null,
            contract: null,
            contractStatus: 'none',
            recentTickets: [],
            assistancePackages: [],
            suggestedProblems: [],
            documentation: { manualContent: null, wearComponents: [], knowledgeArticles: [] },
            learnedSolutions: [],
            videoTutorials: [],
            priceList: null,
            contractClauses: { included: [], paid: [], articles: [] },
            ecommerceContext: null
          };
          // Load assistance packages
          let packagesQuery = supabase
            .from('assistance_package_templates')
            .select('id, name, description, features, price_display')
            .eq('is_active', true)
            .order('sort_order');
          if (companyId) {
            packagesQuery = packagesQuery.or(`company_id.eq.${companyId},company_id.is.null`);
          }
          const { data: packages } = await packagesQuery;
          context.assistancePackages = packages || [];
          
          identifiedByBrandModel = true;
        } else {
          // Try to extract serial number from the latest user message
          if (lastUserMessage?.content) {
            const potentialSerial = extractSerialFromMessage(lastUserMessage.content);
            if (potentialSerial) {
              context = await getContextBySerialNumber(supabase, potentialSerial, companyId);
              if (context && context.contractStatus !== 'not_found') {
                // Found a valid serial! Update conversation
                if (aiConversationId) {
                  await supabase
                    .from('customer_ai_conversations')
                    .update({
                      machine_id: context.machine?.id,
                      client_id: context.client?.id,
                      has_contract: context.contractStatus === 'active',
                    })
                    .eq('id', aiConversationId);
                }
              } else {
                context = null;
              }
            }
          }
        }

        if (!context) {
          needsMachineInfo = true;
        }
      }
      
      // Track if we detected an unmanaged product
      const detectedUnmanagedProduct = isUnmanagedProduct(allUserContent, context?.machine?.model);
      
      let systemPrompt: string;

      // If the frontend already verified contract status during initialization,
      // prefer that signal to avoid false negatives caused by data/linking inconsistencies.
      const effectiveContractStatus: ContractStatus =
        !context ? (providedContractStatus || 'unknown') :
        context.contractStatus === 'not_found'
          ? 'not_found'
          : (providedContractStatus === 'active' ? 'active' : context.contractStatus);

      if (detectedUnmanagedProduct) {
        // UNMANAGED PRODUCT - use the special prompt that blocks technical assistance
        console.log(`[unmanaged-product] Using unmanaged product prompt for: ${context?.machine?.brand || 'unknown'} ${context?.machine?.model || 'unknown'}`);
        systemPrompt = buildUnmanagedProductPrompt(
          context?.machine?.brand || '',
          context?.machine?.model || '',
          companyName,
          aiAssistantName,
          context?.assistancePackages || []
        );
      } else if (needsMachineInfo || !context) {
        // Generic prompt when no machine context - asks for brand/model
        systemPrompt = buildGenericPrompt(companyName, true, aiAssistantName);
      } else if (identifiedByBrandModel) {
        // We have brand/model but no serial - use brand/model prompt
        systemPrompt = buildBrandModelPrompt(context, companyName, aiAssistantName);
      } else if (effectiveContractStatus === 'active') {
        systemPrompt = buildTechnicalPrompt(context, companyName, aiAssistantName);
      } else if (effectiveContractStatus === 'not_found') {
        systemPrompt = buildNotFoundPrompt(companyName, aiAssistantName);
      } else {
        systemPrompt = buildCommercialPrompt(context, companyName, aiAssistantName);
      }

      // Inject AI Policies based on context
      // Auto-detect companyId from context if not provided in request
      const effectiveCompanyId = companyId || context?.client?.company_id;
      
      if (effectiveCompanyId) {
        const contractType = context?.contract?.contract_type;
        const policyContractStatus = effectiveContractStatus === 'active' ? 'attivo' : effectiveContractStatus === 'expired' ? 'scaduto' : 'none';
        const machineBrand = context?.machine?.brand;
        const machineModel = context?.machine?.model;
        const machineSerial = context?.machine?.serial_number;
        
        // Detailed logging for policy debugging
        console.log(`[policies] Checking policies for companyId=${effectiveCompanyId}${!companyId ? ' (auto-detected from client)' : ''} contractType=${contractType} contractStatus=${policyContractStatus} brand=${machineBrand} model=${machineModel} serial=${machineSerial}`);
        
        const applicablePolicies = await getApplicablePolicies(
          supabase,
          effectiveCompanyId,
          contractType,
          policyContractStatus,
          machineBrand,
          machineModel,
          machineSerial
        );
        
        if (applicablePolicies.length > 0) {
          const policiesSection = buildPoliciesSection(applicablePolicies);
          systemPrompt += policiesSection;
          console.log(`[policies] ✅ Applied ${applicablePolicies.length} policies:`, applicablePolicies.map(p => `"${p.name}" (${p.policy_type})`).join(', '));
          // Log first 500 chars of policy content for debugging
          applicablePolicies.forEach(p => {
            console.log(`[policies] Policy "${p.name}" content preview: ${p.policy_content.substring(0, 200)}...`);
          });
        } else {
          console.log(`[policies] ⚠️ No applicable policies found for this context`);
        }

        // Inject AI Gift Authorizations based on context
        const clientTier = context?.client?.tier;
        const clientId = context?.client?.id;
        
        console.log(`[gifts] Checking gift authorizations for companyId=${effectiveCompanyId} contractStatus=${policyContractStatus} clientTier=${clientTier}`);
        
        const applicableGifts = await getApplicableGifts(
          supabase,
          effectiveCompanyId,
          contractType,
          policyContractStatus,
          clientTier,
          clientId
        );
        
        if (applicableGifts.length > 0) {
          const giftsSection = buildGiftsSection(applicableGifts);
          systemPrompt += giftsSection;
          console.log(`[gifts] ✅ Applied ${applicableGifts.length} gift authorizations:`, applicableGifts.map(g => `"${g.name}" (${g.gift_type})`).join(', '));
        } else {
          console.log(`[gifts] ⚠️ No applicable gift authorizations found for this context`);
        }
      } else {
        console.log(`[policies] ⚠️ No companyId provided and could not auto-detect from client, skipping policy injection`);
      }

      // Inject MPS Monitor context (toner levels, estimated exhaustion, shipments)
      // This ensures the model can answer "spedizione toner" / "inchiostri" questions using real data.
      if (context?.machine?.id) {
        const mpsData = await getMPSDataForMachine(supabase, context.machine.id);
        const mpsSection = buildMPSContextSection(mpsData);
        if (mpsSection) {
          systemPrompt += `\n\n${mpsSection}\n\n## Istruzioni MPS\n- Se l'utente chiede di toner/inchiostri/scorte/spedizioni/tracking, rispondi usando ESCLUSIVAMENTE i dati della sezione MPS sopra (livelli %, ultimo update, ordini e stato).\n- Se manca un dato (es. tracking), dillo chiaramente e proponi cosa fare (es. attendere aggiornamento o richiesta supporto).`;
        }
      }

      // Check for audio attachments in user messages and transcribe them
      // (transcribeAudioUrl and isAudioUrl are defined earlier in the chat action block)
      for (const m of messages) {
        if (m.role === 'user' && m.attachments && m.attachments.length > 0) {
          for (const url of m.attachments) {
            if (isAudioUrl(url)) {
              console.log('[chat] Found audio attachment, transcribing...');
              const transcription = await transcribeAudioUrl(url);
              if (transcription) {
                // Prepend transcription to message content
                const originalContent = m.content || '';
                m.content = `[Messaggio vocale]: "${transcription}"${originalContent ? `\n\n${originalContent}` : ''}`;
                console.log('[chat] Added transcription to message');
              }
            }
          }
        }
      }

      // Build messages array with potential image attachments
      const aiMessages: any[] = [{ role: "system", content: systemPrompt }];

      for (const m of messages) {
        if (m.attachments && m.attachments.length > 0) {
          // Filter out audio attachments (already transcribed), keep images
          const imageAttachments = m.attachments.filter((url: string) => !isAudioUrl(url));
          
          if (imageAttachments.length > 0) {
            // Multimodal message with images
            const content: any[] = [{ type: "text", text: m.content || "Vedi le immagini allegate:" }];
            for (const url of imageAttachments) {
              content.push({ type: "image_url", image_url: { url } });
            }
            aiMessages.push({ role: m.role, content });
          } else {
            // Only text (audio was transcribed)
            aiMessages.push({ role: m.role, content: m.content });
          }
        } else {
          aiMessages.push({ role: m.role, content: m.content });
        }
      }

      // Save user message to history
      if (aiConversationId && lastUserMessage) {
        await saveMessage(
          supabase, 
          aiConversationId, 
          'user', 
          lastUserMessage.content,
          lastUserMessage.attachments
        );
      }

      // Make streaming request to AI
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-5-mini",
          messages: aiMessages,
          stream: true,
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: "Limite richieste raggiunto. Riprova tra qualche secondo." }),
            { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        if (response.status === 402) {
          return new Response(
            JSON.stringify({ error: "Servizio temporaneamente non disponibile." }),
            { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const errorText = await response.text();
        console.error("AI gateway error:", response.status, errorText);
        throw new Error(`AI gateway error: ${response.status}`);
      }

      // For streaming, we need to intercept and save the full response
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("No response body");
      }

      let fullContent = "";
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();
      
      // Track sources used from context
      const sourcesUsed: string[] = [];
      const sourcesData: Array<{ type: string; title: string; excerpt?: string; page?: number; solutionId?: string }> = [];
      
      // Collect sources from context
      if (context?.documentation.manualContent) {
        sourcesData.push({ type: 'manual', title: 'Manuale di Servizio', excerpt: 'Documentazione tecnica ufficiale' });
      }
      if (context?.documentation.knowledgeArticles.length) {
        for (const art of context.documentation.knowledgeArticles.slice(0, 2)) {
          sourcesData.push({ type: 'kb', title: art.title, excerpt: art.content.substring(0, 100) });
        }
      }
      if (context?.learnedSolutions.length) {
        for (const sol of context.learnedSolutions.slice(0, 2)) {
          sourcesData.push({ type: 'learned_solution', title: `Soluzione #${sol.id.substring(0, 8)}`, excerpt: sol.solution_summary.substring(0, 100), solutionId: sol.id });
          sourcesUsed.push(sol.id);
        }
      }
      
      // Calculate sentiment from messages
      const sentimentScore = analyzeSentiment(messages);
      const messageCount = messages.length;

      const stream = new ReadableStream({
        async start(controller) {
          try {
            // Send status event for searching
            if (context?.documentation.manualContent || context?.learnedSolutions.length) {
              const statusEvent = `data: {"status":"searching_manual"}\n\n`;
              controller.enqueue(encoder.encode(statusEvent));
              await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            // Update to generating status
            const genStatus = `data: {"status":"generating"}\n\n`;
            controller.enqueue(encoder.encode(genStatus));
            
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              
              const chunk = decoder.decode(value, { stream: true });
              controller.enqueue(value);
              
              // Parse SSE to extract content
              const lines = chunk.split('\n');
              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  const jsonStr = line.slice(6).trim();
                  if (jsonStr && jsonStr !== '[DONE]') {
                    try {
                      const parsed = JSON.parse(jsonStr);
                      const content = parsed.choices?.[0]?.delta?.content;
                      if (content) {
                        fullContent += content;
                      }
                    } catch {
                      // Ignore parse errors
                    }
                  }
                }
              }
            }
            
            // After streaming is complete, send sources if available
            if (sourcesData.length > 0) {
              const sourcesEvent = `data: {"sources":${JSON.stringify(sourcesData)}}\n\n`;
              controller.enqueue(encoder.encode(sourcesEvent));
            }
            
            // Generate follow-up suggestions
            const followUps = generateFollowUpSuggestions(context, sentimentScore, messageCount);
            if (followUps.length > 0) {
              const followUpEvent = `data: {"follow_ups":${JSON.stringify(followUps)}}\n\n`;
              controller.enqueue(encoder.encode(followUpEvent));
            }
            
            // Save complete AI response to history with sources
            if (aiConversationId && fullContent) {
              await saveMessage(supabase, aiConversationId, 'assistant', fullContent, undefined, undefined, sourcesUsed);
              
              // Update conversation with sentiment and message count
              await supabase
                .from('customer_ai_conversations')
                .update({ 
                  updated_at: new Date().toISOString(),
                  sentiment_score: sentimentScore,
                  message_count: messageCount
                })
                .eq('id', aiConversationId);
            }
            
            controller.close();
          } catch (error) {
            console.error('Stream error:', error);
            controller.error(error);
          }
        }
      });

      return new Response(stream, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" }
      });
    }

    // Handle escalation with notification, summary, and department routing
    if (action === 'escalate') {
      let escalationSummary = "Richiesta di assistenza umana";
      
      // Classify department based on conversation content
      const departmentClassification = messages && messages.length > 0 
        ? classifyDepartment(messages) 
        : { department: 'support' as DepartmentType, confidence: 0.5, keywords: [] };
      
      // Allow explicit department override from request body
      const requestedDepartment = body.department as DepartmentType | undefined;
      const finalDepartment = requestedDepartment || departmentClassification.department;
      
      // Generate AI summary if we have messages
      if (messages && messages.length > 0) {
        escalationSummary = await generateEscalationSummary(messages, lovableApiKey);
      }

      // Update conversation to mark as escalated with department
      if (aiConversationId) {
        await supabase
          .from('customer_ai_conversations')
          .update({
            escalated: true,
            escalated_at: new Date().toISOString(),
            escalation_summary: escalationSummary,
            escalation_reason: 'customer_request'
          })
          .eq('id', aiConversationId);

        // Get conversation details for notification
        const { data: convData } = await supabase
          .from('customer_ai_conversations')
          .select('client_id, customer_name, company_id, machine_id')
          .eq('id', aiConversationId)
          .single();

        const effectiveCompanyId = convData?.company_id || companyId;

        // Department-specific notification title and emoji
        const deptEmoji: Record<DepartmentType, string> = {
          tecnico: '🔧',
          amministrativo: '💰',
          logistica: '📦',
          commerciale: '📋',
          support: '🎧',
        };

        // Create notification for the specific department
        if (effectiveCompanyId) {
          await supabase.from('notifications').insert({
            company_id: effectiveCompanyId,
            type: 'system',
            title: `${deptEmoji[finalDepartment]} Richiesta per ${DEPARTMENT_NAMES[finalDepartment]}`,
            message: `Cliente ${customerName || convData?.customer_name || 'Sconosciuto'} richiede assistenza ${DEPARTMENT_DESCRIPTIONS[finalDepartment]}. ${escalationSummary}`,
            reference_type: 'customer_ai_conversation',
            reference_id: aiConversationId
          });
        }

        // Create chat support ticket with correct department if client is identified
        if (convData?.client_id) {
          // First create a conversation for the support ticket
          const { data: supportConv } = await supabase
            .from('conversations')
            .insert({
              conversation_type: 'support',
              is_open: true,
              company_id: effectiveCompanyId
            })
            .select()
            .single();

          if (supportConv) {
            await supabase.from('chat_support_tickets').insert({
              company_id: effectiveCompanyId,
              conversation_id: supportConv.id,
              client_id: convData.client_id,
              machine_id: convData.machine_id,
              customer_name: customerName || convData.customer_name,
              subject: `[${DEPARTMENT_NAMES[finalDepartment]}] ${escalationSummary.substring(0, 80)}`,
              status: 'open',
              priority: finalDepartment === 'tecnico' ? 'high' : 'medium',
              department: finalDepartment,
              tags: departmentClassification.keywords.length > 0 
                ? departmentClassification.keywords.slice(0, 5) 
                : null
            });
          }
        }

        // Save escalation message to history with department info
        await saveMessage(
          supabase, 
          aiConversationId, 
          'system', 
          `Escalation a ${DEPARTMENT_NAMES[finalDepartment]}: ${escalationSummary}`,
          undefined,
          { 
            reason: 'customer_request',
            department: finalDepartment,
            departmentConfidence: departmentClassification.confidence,
            matchedKeywords: departmentClassification.keywords
          }
        );
      }

      // Build department-specific response message
      const departmentResponses: Record<DepartmentType, string> = {
        tecnico: `Ho inoltrato la tua richiesta al **${DEPARTMENT_NAMES.tecnico}**. 🔧

Un tecnico ti contatterà al più presto per organizzare l'intervento. Nel frattempo, se hai altre informazioni utili sul problema, puoi continuare a scrivere qui.`,
        amministrativo: `Ho inoltrato la tua richiesta all'**${DEPARTMENT_NAMES.amministrativo}**. 💰

Un operatore del reparto contabilità ti contatterà per assisterti con la tua richiesta riguardante fatture/pagamenti.`,
        logistica: `Ho inoltrato la tua richiesta al **${DEPARTMENT_NAMES.logistica}**. 📦

Un operatore ti contatterà per aggiornamenti sulla spedizione o per organizzare l'invio dei materiali richiesti.`,
        commerciale: `Ho inoltrato la tua richiesta all'**${DEPARTMENT_NAMES.commerciale}**. 📋

Un consulente commerciale ti contatterà per discutere della tua richiesta riguardante contratti o preventivi.`,
        support: `Ho inoltrato la tua richiesta al **Supporto Clienti**. 📞

Un operatore ti contatterà al più presto. Nel frattempo, puoi continuare a scrivere qui se hai altre informazioni.`,
      };

      return new Response(
        JSON.stringify({
          message: `${departmentResponses[finalDepartment]}

Grazie per la pazienza!`,
          escalationSummary,
          department: finalDepartment,
          departmentName: DEPARTMENT_NAMES[finalDepartment],
          confidence: departmentClassification.confidence
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle per-message rating with feedback loop to ai_learned_solutions
    if (action === 'rate_message') {
      const { messageId } = await req.json().catch(() => ({}));
      
      if (messageId && rating) {
        // Update message rating
        const { data: message } = await supabase
          .from('customer_ai_messages')
          .update({ rating })
          .eq('id', messageId)
          .select('used_solution_id, sources_used')
          .single();

        // If message used a learned solution, update its success/failure count
        if (message?.used_solution_id) {
          if (rating === 'positive') {
            await supabase.rpc('increment_solution_success', { p_solution_id: message.used_solution_id });
          } else if (rating === 'negative') {
            await supabase.rpc('increment_solution_failure', { p_solution_id: message.used_solution_id });
          }
        }
      }

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle feedback/rating with granular fields
    if (action === 'feedback') {
      const { clarityRating, usefulnessRating, wouldRecommend } = body;
      
      if (aiConversationId) {
        const updateData: Record<string, any> = {
          resolution_rating: rating,
          feedback_comment: feedbackComment,
          updated_at: new Date().toISOString(),
          feedback_submitted_at: new Date().toISOString()
        };

        // Add granular ratings if provided
        if (typeof clarityRating === 'number') {
          updateData.clarity_rating = clarityRating;
        }
        if (typeof usefulnessRating === 'number') {
          updateData.usefulness_rating = usefulnessRating;
        }
        if (typeof wouldRecommend === 'boolean') {
          updateData.would_recommend = wouldRecommend;
        }

        // If positive feedback, mark as resolved by AI
        if (rating === 'positive') {
          updateData.resolved_by_ai = true;
          updateData.resolved_at = new Date().toISOString();
        }

        await supabase
          .from('customer_ai_conversations')
          .update(updateData)
          .eq('id', aiConversationId);

        // Save feedback as system message with all details
        const feedbackDetails = [
          rating === 'positive' ? '👍' : '👎',
          clarityRating ? `Chiarezza: ${clarityRating}/5` : null,
          usefulnessRating ? `Utilità: ${usefulnessRating}/5` : null,
          wouldRecommend !== undefined ? (wouldRecommend ? 'Consiglierebbe ✓' : 'Non consiglierebbe ✗') : null,
          feedbackComment ? `"${feedbackComment}"` : null
        ].filter(Boolean).join(' | ');

        await saveMessage(
          supabase,
          aiConversationId,
          'system',
          `Feedback ricevuto: ${feedbackDetails}`,
          undefined,
          { rating, feedbackComment, clarityRating, usefulnessRating, wouldRecommend }
        );
      }

      return new Response(
        JSON.stringify({ success: true, message: "Grazie per il feedback!" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle loading conversation history
    if (action === 'load_history') {
      if (!aiConversationId) {
        return new Response(
          JSON.stringify({ messages: [] }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: historyMessages } = await supabase
        .from('customer_ai_messages')
        .select('id, role, content, attachments, created_at')
        .eq('conversation_id', aiConversationId)
        .neq('role', 'system')
        .order('created_at', { ascending: true });

      return new Response(
        JSON.stringify({ 
          messages: historyMessages?.map(m => ({
            id: m.id,
            role: m.role,
            content: m.content,
            attachments: m.attachments,
            timestamp: m.created_at
          })) || []
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle AI quote generation - creates tracked quote and returns it
    if (action === 'generate_quote') {
      const { 
        oggetto, 
        tipoIntervento, 
        oreStimate, 
        sendEmail = true 
      } = body;

      if (!oggetto || !tipoIntervento || !oreStimate) {
        return new Response(
          JSON.stringify({ error: "Dati preventivo mancanti" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get conversation and context data
      let clientId = null;
      let machineId = null;
      let customerName = null;
      let customerEmail = null;
      let effectiveCompanyId = companyId;

      if (aiConversationId) {
        const { data: convData } = await supabase
          .from('customer_ai_conversations')
          .select('client_id, machine_id, customer_name, company_id')
          .eq('id', aiConversationId)
          .single();

        if (convData) {
          clientId = convData.client_id;
          machineId = convData.machine_id;
          customerName = convData.customer_name;
          effectiveCompanyId = convData.company_id || companyId;
        }

        // Get client email if we have client
        if (clientId) {
          const { data: clientData } = await supabase
            .from('clients')
            .select('email, company_name, decision_maker_email')
            .eq('id', clientId)
            .single();

          if (clientData) {
            customerEmail = clientData.decision_maker_email || clientData.email;
            if (!customerName) customerName = clientData.company_name;
          }
        }
      }

      // Call ai-quote-manager to create the quote
      const quoteResponse = await supabase.functions.invoke('ai-quote-manager', {
        body: {
          conversationId: aiConversationId,
          clientId,
          machineId,
          companyId: effectiveCompanyId,
          customerName,
          customerEmail,
          oggetto,
          tipoIntervento,
          oreStimate,
        }
      });

      if (quoteResponse.error) {
        console.error('Quote creation failed:', quoteResponse.error);
        return new Response(
          JSON.stringify({ error: "Errore nella creazione del preventivo" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const quoteData = quoteResponse.data;

      // Mark quote as sent if email requested
      if (sendEmail && quoteData.quote?.id) {
        await supabase.functions.invoke('ai-quote-manager', {
          body: {
            quoteId: quoteData.quote.id,
            sendEmail: !!customerEmail
          },
          headers: { 'x-action': 'send' }
        });
      }

      // Save quote message to conversation
      if (aiConversationId) {
        const quoteMessage = `📋 **PREVENTIVO GENERATO**

Ho creato il preventivo **${quoteData.quote.quoteNumber}** per te:

**Oggetto**: ${oggetto}
**Tipo intervento**: ${quoteData.quote.tipoIntervento === 'remoto' ? 'Remoto' : quoteData.quote.tipoIntervento === 'onsite' ? 'On-Site' : 'Laboratorio'}
**Ore stimate**: ${oreStimate}
**Totale IVA inclusa**: €${quoteData.quote.totale.toFixed(2)}

${customerEmail ? '📧 Ti ho inviato il preventivo via email.' : ''}

👉 **Per accettare**: [Visualizza e Accetta Preventivo](${quoteData.quote.acceptUrl})

Il preventivo è valido per 30 giorni. Una volta accettato, potrai scegliere la data preferita per l'intervento.`;

        await saveMessage(supabase, aiConversationId, 'assistant', quoteMessage);
      }

      return new Response(
        JSON.stringify({
          success: true,
          quote: quoteData.quote,
          machineInfo: quoteData.machineInfo,
          message: `Preventivo ${quoteData.quote.quoteNumber} creato con successo!`
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Azione non valida" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Customer support AI error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Errore del servizio" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
