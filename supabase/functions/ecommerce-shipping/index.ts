import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ShippingMethod {
  id: string;
  name: string;
  carrier: string;
  description: string | null;
  base_cost: number;
  cost_per_kg: number;
  free_above: number | null;
  min_weight_kg: number | null;
  max_weight_kg: number | null;
  delivery_days_min: number | null;
  delivery_days_max: number | null;
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
}

interface ShippingZone {
  id: string;
  name: string;
  provinces: string[] | null;
  regions: string[] | null;
  cap_ranges: { from: string; to: string }[] | null;
  extra_cost: number;
  is_active: boolean;
}

interface CartItem {
  weight_kg?: number;
  quantity: number;
  price: number;
}

interface ShippingRequest {
  company_id: string;
  cart_items: CartItem[];
  postal_code?: string;
  province?: string;
}

// Check if postal code falls within a CAP range
function isInCapRange(postalCode: string, ranges: { from: string; to: string }[]): boolean {
  const code = parseInt(postalCode);
  return ranges.some(range => {
    const from = parseInt(range.from);
    const to = parseInt(range.to);
    return code >= from && code <= to;
  });
}

// Find applicable zone for customer location
function findZone(
  postalCode: string | undefined,
  province: string | undefined,
  zones: ShippingZone[]
): ShippingZone | null {
  const activeZones = zones.filter(z => z.is_active);
  
  for (const zone of activeZones) {
    // Check postal code ranges
    if (postalCode && zone.cap_ranges && zone.cap_ranges.length > 0) {
      if (isInCapRange(postalCode, zone.cap_ranges)) {
        return zone;
      }
    }
    
    // Check province
    if (province && zone.provinces && zone.provinces.length > 0) {
      if (zone.provinces.includes(province.toUpperCase())) {
        return zone;
      }
    }
  }
  
  return null;
}

// Calculate shipping cost for a method
function calculateShippingCost(
  method: ShippingMethod,
  cartTotal: number,
  totalWeight: number,
  zone: ShippingZone | null,
  globalFreeThreshold: number | null
): { cost: number; isFree: boolean; reason?: string } {
  // Check global free shipping threshold
  if (globalFreeThreshold && cartTotal >= globalFreeThreshold) {
    return { cost: 0, isFree: true, reason: `Spedizione gratuita sopra €${globalFreeThreshold}` };
  }
  
  // Check method-specific free threshold
  if (method.free_above && cartTotal >= method.free_above) {
    return { cost: 0, isFree: true, reason: `Spedizione gratuita sopra €${method.free_above}` };
  }
  
  // Calculate base cost
  let cost = method.base_cost;
  
  // Add weight-based cost
  if (method.cost_per_kg > 0 && totalWeight > 0) {
    cost += totalWeight * method.cost_per_kg;
  }
  
  // Add zone surcharge
  if (zone) {
    cost += zone.extra_cost;
  }
  
  return { cost: Math.round(cost * 100) / 100, isFree: false };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    // Parse request body
    const body: ShippingRequest = await req.json();
    const { company_id, cart_items, postal_code, province } = body;

    if (!company_id) {
      return new Response(
        JSON.stringify({ error: 'company_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!cart_items || cart_items.length === 0) {
      return new Response(
        JSON.stringify({ error: 'cart_items is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get ecommerce settings
    const { data: settings } = await supabase
      .from('ecommerce_settings')
      .select('free_shipping_threshold, default_shipping_cost')
      .eq('company_id', company_id)
      .eq('is_active', true)
      .single();

    // Get shipping methods
    const { data: methods, error: methodsError } = await supabase
      .from('ecommerce_shipping_methods')
      .select('*')
      .eq('company_id', company_id)
      .eq('is_active', true)
      .order('sort_order');

    if (methodsError) {
      throw new Error(`Failed to fetch shipping methods: ${methodsError.message}`);
    }

    // Get shipping zones
    const { data: zones } = await supabase
      .from('ecommerce_shipping_zones')
      .select('*')
      .eq('company_id', company_id)
      .eq('is_active', true);

    // Get shipping cost tiers (customer_delivery and floor_delivery)
    const { data: costTiers } = await supabase
      .from('ecommerce_shipping_cost_tiers')
      .select('*')
      .eq('company_id', company_id)
      .eq('is_active', true)
      .order('sort_order');

    const customerDeliveryTiers = (costTiers || []).filter(t => t.tier_type === 'customer_delivery');
    const floorDeliveryTiers = (costTiers || []).filter(t => t.tier_type === 'floor_delivery');

    // Calculate cart totals
    const cartTotal = cart_items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const totalWeight = cart_items.reduce((sum, item) => sum + ((item.weight_kg || 0) * item.quantity), 0);

    // Find applicable zone
    const applicableZone = findZone(postal_code, province, zones || []);

    // Helper: find matching tier sell_price for a value
    function findTierSellPrice(tiers: any[], value: number): number | null {
      const sorted = [...tiers].sort((a, b) => a.sort_order - b.sort_order);
      for (const tier of sorted) {
        const inMin = value >= tier.min_value;
        const inMax = tier.max_value === null || value <= tier.max_value;
        if (inMin && inMax) return tier.sell_price ?? tier.cost;
      }
      return null;
    }

    // Calculate customer delivery sell price from tiers (based on cart total)
    const customerDeliverySellPrice = findTierSellPrice(customerDeliveryTiers, cartTotal);
    
    // Calculate floor delivery surcharge from tiers (based on weight)
    const floorDeliverySellPrice = totalWeight > 0 ? findTierSellPrice(floorDeliveryTiers, totalWeight) : null;

    // Check free shipping
    const isFreeShipping = settings?.free_shipping_threshold && cartTotal >= settings.free_shipping_threshold;

    // Build shipping options from tiers if available
    const shippingOptions: any[] = [];

    if (customerDeliverySellPrice !== null) {
      shippingOptions.push({
        id: 'customer_delivery',
        name: 'Consegna al Cliente Finale',
        carrier: 'Standard',
        description: null,
        cost: isFreeShipping ? 0 : customerDeliverySellPrice,
        is_free: !!isFreeShipping,
        free_reason: isFreeShipping ? `Spedizione gratuita sopra €${settings.free_shipping_threshold}` : undefined,
        delivery_estimate: '3-5 giorni lavorativi',
        is_default: true,
      });
    }

    // Also calculate from legacy shipping methods if configured
    const legacyOptions = (methods || [])
      .filter((method: ShippingMethod) => {
        if (method.min_weight_kg && totalWeight < method.min_weight_kg) return false;
        if (method.max_weight_kg && totalWeight > method.max_weight_kg) return false;
        return true;
      })
      .map((method: ShippingMethod) => {
        const { cost, isFree, reason } = calculateShippingCost(
          method,
          cartTotal,
          totalWeight,
          applicableZone,
          settings?.free_shipping_threshold
        );

        return {
          id: method.id,
          name: method.name,
          carrier: method.carrier,
          description: method.description,
          cost,
          is_free: isFree,
          free_reason: reason,
          delivery_estimate: method.delivery_days_min && method.delivery_days_max
            ? `${method.delivery_days_min}-${method.delivery_days_max} giorni lavorativi`
            : method.delivery_days_min
              ? `${method.delivery_days_min}+ giorni lavorativi`
              : null,
          is_default: method.is_default,
        };
      });

    shippingOptions.push(...legacyOptions);
    shippingOptions.sort((a, b) => a.cost - b.cost);

    // If no options available, use default shipping cost
    if (shippingOptions.length === 0 && settings?.default_shipping_cost) {
      shippingOptions.push({
        id: 'default',
        name: 'Spedizione Standard',
        carrier: 'Standard',
        description: null,
        cost: isFreeShipping ? 0 : settings.default_shipping_cost,
        is_free: !!isFreeShipping,
        free_reason: isFreeShipping ? `Spedizione gratuita sopra €${settings.free_shipping_threshold}` : undefined,
        delivery_estimate: '3-5 giorni lavorativi',
        is_default: true,
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        cart_summary: {
          total: Math.round(cartTotal * 100) / 100,
          weight_kg: Math.round(totalWeight * 100) / 100,
          items_count: cart_items.reduce((sum, item) => sum + item.quantity, 0),
        },
        zone: applicableZone ? {
          name: applicableZone.name,
          extra_cost: applicableZone.extra_cost,
        } : null,
        shipping_options: shippingOptions,
        floor_delivery: floorDeliverySellPrice !== null ? {
          cost: floorDeliverySellPrice,
          weight_kg: Math.round(totalWeight * 100) / 100,
          label: 'Consegna al Piano',
        } : null,
        free_shipping_threshold: settings?.free_shipping_threshold,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Shipping calculation error:', errorMessage);
    
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
