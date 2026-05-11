import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';

interface Product {
  id: string;
  sku?: string | null;
  brand?: string | null;
  product_category?: string | null;
  purchase_price?: number | null;
  recommended_sale_price?: number | null;
  technical_specs?: unknown;
}

interface MarkupRule {
  rule_type: string;
  rule_value: string;
  markup_percent: number;
  discount_percent: number;
  priority: number;
}

function parseSpecsFields(specs: unknown): { subgroup: string | null; groupName: string | null; categoryName: string | null } {
  const result = { subgroup: null as string | null, groupName: null as string | null, categoryName: null as string | null };
  if (!specs) return result;
  try {
    let parsed: Record<string, unknown>;
    if (typeof specs === 'string') {
      parsed = JSON.parse(specs);
    } else if (typeof specs === 'object' && specs !== null) {
      parsed = specs as Record<string, unknown>;
    } else {
      return result;
    }
    result.subgroup = (parsed?.subgroup_name as string) || null;
    result.groupName = (parsed?.group_name as string) || null;
    result.categoryName = (parsed?.category_name as string) || null;
    return result;
  } catch {
    if (typeof specs === 'string') {
      const subMatch = specs.match(/"subgroup_name":"([^"]+)"/);
      const grpMatch = specs.match(/"group_name":"([^"]+)"/);
      const catMatch = specs.match(/"category_name":"([^"]+)"/);
      result.subgroup = subMatch ? subMatch[1] : null;
      result.groupName = grpMatch ? grpMatch[1] : null;
      result.categoryName = catMatch ? catMatch[1] : null;
    }
    return result;
  }
}

export function useCalculatedSalePrice(product: Product | null) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['calculated-sale-price', product?.id, currentCompany?.id],
    queryFn: async () => {
      if (!product || !currentCompany?.id) return null;

      // Prodotti manuali (SKU: RISMA*) - restituisci il prezzo salvato senza ricalcolo
      if (product.sku && product.sku.toUpperCase().startsWith('RISMA')) {
        const salePrice = Number(product.recommended_sale_price) || 0;
        return salePrice > 0 ? {
          priceExVat: salePrice,
          markupPercent: 0,
          ruleType: 'manual',
          ruleValue: null,
        } : null;
      }

      const purchasePrice = Number(product.purchase_price) || 0;
      if (purchasePrice <= 0) return null;

      // 1. Get default e-commerce price list
      const { data: defaultPriceList } = await supabase
        .from('price_lists')
        .select('id')
        .eq('company_id', currentCompany.id)
        .eq('is_active', true)
        .eq('applies_to_ecommerce', true)
        .eq('is_default', true)
        .limit(1)
        .single();

      if (!defaultPriceList) {
        // No price list configured, use 30% default
        return {
          priceExVat: purchasePrice * 1.30,
          markupPercent: 30,
          ruleType: 'default',
          ruleValue: null,
        };
      }

      // 2. Get markup rules
      const { data: rules } = await supabase
        .from('price_list_markup_rules')
        .select('rule_type, rule_value, markup_percent, discount_percent, priority')
        .eq('price_list_id', defaultPriceList.id)
        .eq('is_active', true)
        .order('priority', { ascending: false });

      if (!rules || rules.length === 0) {
        return {
          priceExVat: purchasePrice * 1.30,
          markupPercent: 30,
          ruleType: 'default',
          ruleValue: null,
        };
      }

      const { subgroup, groupName, categoryName } = parseSpecsFields(product.technical_specs ?? null);

      // Apply rules - two-pass: first match on supplier data (technical_specs), then fallback to product_category
      let matchedRule: MarkupRule | null = null;
      
      // Pass 1: Match on supplier data (technical_specs) - higher priority
      for (const rule of rules as MarkupRule[]) {
        let matches = false;
        const rv = rule.rule_value.toLowerCase();

        if (rule.rule_type === 'sku' && rule.rule_value === product.sku) {
          matches = true;
        } else if (rule.rule_type === 'brand' && product.brand && 
                   rv === product.brand.toLowerCase()) {
          matches = true;
        } else if (rule.rule_type === 'subgroup' && 
                   ((subgroup && rv === subgroup.toLowerCase()) ||
                    (groupName && rv === groupName.toLowerCase()))) {
          matches = true;
        } else if (rule.rule_type === 'category' && 
                   categoryName && rv === categoryName.toLowerCase()) {
          matches = true;
        } else if (rule.rule_type === 'macro_category' && rule.rule_value === '__ALL__') {
          matches = true;
        }

        if (matches) {
          matchedRule = rule;
          break;
        }
      }

      // Pass 2: Fallback to product_category if no match found
      if (!matchedRule && product.product_category) {
        for (const rule of rules as MarkupRule[]) {
          if (rule.rule_type === 'category' && 
              rule.rule_value.toLowerCase() === product.product_category.toLowerCase()) {
            matchedRule = rule;
            break;
          }
        }
      }

      if (matchedRule) {
        const basePrice = purchasePrice * (1 + matchedRule.markup_percent / 100);
        const finalPrice = basePrice * (1 - (matchedRule.discount_percent || 0) / 100);
        return {
          priceExVat: Math.round(finalPrice * 100) / 100,
          markupPercent: matchedRule.markup_percent,
          ruleType: matchedRule.rule_type,
          ruleValue: matchedRule.rule_value,
        };
      }

      // Default 30%
      return {
        priceExVat: purchasePrice * 1.30,
        markupPercent: 30,
        ruleType: 'default',
        ruleValue: null,
      };
    },
    enabled: !!product?.id && !!currentCompany?.id,
    staleTime: 5 * 60 * 1000, // 5 min
  });
}
