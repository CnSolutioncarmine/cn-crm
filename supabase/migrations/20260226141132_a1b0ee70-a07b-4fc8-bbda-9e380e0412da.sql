
-- 1. Create new ECOM-STD price list
INSERT INTO public.price_lists (company_id, code, name, description, currency, is_default, is_active, applies_to_ecommerce)
VALUES (
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  'ECOM-STD',
  'Listino E-Commerce Standard',
  'Listino prezzi standard per e-commerce con regole di ricarico per macrocategoria e gruppo prodotto',
  'EUR',
  true,
  true,
  true
);

-- 2. Deactivate old default
UPDATE public.price_lists 
SET is_default = false 
WHERE id = 'fa9ad28a-46a7-4d2b-bca4-b32623dd950c';

-- 3. Insert 15 macro-category rules (priority 10)
INSERT INTO public.price_list_markup_rules (price_list_id, rule_type, rule_value, markup_percent, discount_percent, priority, is_active)
SELECT 
  pl.id,
  r.rule_type,
  r.rule_value,
  r.markup_percent,
  0,
  r.priority,
  true
FROM price_lists pl
CROSS JOIN (VALUES
  ('category', 'Spedizione', 70, 10),
  ('category', 'Servizi generali', 55, 10),
  ('category', 'Scrittura', 80, 10),
  ('category', 'Promotional', 65, 10),
  ('category', 'Organizzazione ufficio', 55, 10),
  ('category', 'Macchine per ufficio', 22, 10),
  ('category', 'Informatica', 30, 10),
  ('category', 'Igiene e pulizia', 25, 10),
  ('category', 'Disegno e didattica', 45, 10),
  ('category', 'Comunicazione visiva', 47, 10),
  ('category', 'Carta', 16, 10),
  ('category', 'Cancelleria', 47, 10),
  ('category', 'Blocchi e quaderni', 39, 10),
  ('category', 'Arredamento e complementi', 32, 10),
  ('category', 'Archivio', 55, 10)
) AS r(rule_type, rule_value, markup_percent, priority)
WHERE pl.code = 'ECOM-STD' AND pl.company_id = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

-- 4. Insert 3 subgroup rules (priority 20, higher than macro-categories)
INSERT INTO public.price_list_markup_rules (price_list_id, rule_type, rule_value, markup_percent, discount_percent, priority, is_active)
SELECT 
  pl.id,
  r.rule_type,
  r.rule_value,
  r.markup_percent,
  0,
  r.priority,
  true
FROM price_lists pl
CROSS JOIN (VALUES
  ('subgroup', 'Consumabili originali', 20, 20),
  ('subgroup', 'Consumabili compatibili', 40, 20),
  ('subgroup', 'Consumabili rigenerati', 40, 20)
) AS r(rule_type, rule_value, markup_percent, priority)
WHERE pl.code = 'ECOM-STD' AND pl.company_id = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';
