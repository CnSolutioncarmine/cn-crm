-- Aggiorna il check constraint per includere macro_category
ALTER TABLE public.price_list_markup_rules 
DROP CONSTRAINT IF EXISTS price_list_markup_rules_rule_type_check;

ALTER TABLE public.price_list_markup_rules 
ADD CONSTRAINT price_list_markup_rules_rule_type_check 
CHECK (rule_type IN ('macro_category', 'category', 'subgroup', 'brand', 'sku'));