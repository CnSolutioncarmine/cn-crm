-- Rimuovi vincoli esistenti sulle categorie
ALTER TABLE website_quote_items 
DROP CONSTRAINT IF EXISTS website_quote_items_category_check;

ALTER TABLE website_service_catalog 
DROP CONSTRAINT IF EXISTS website_service_catalog_category_check;

-- Ricrea vincoli con le nuove categorie (ads, social, email)
ALTER TABLE website_quote_items 
ADD CONSTRAINT website_quote_items_category_check 
CHECK (category = ANY (ARRAY[
  'sviluppo'::text, 'hosting'::text, 'dominio'::text, 'seo'::text, 'manutenzione'::text, 
  'marketing'::text, 'ads'::text, 'social'::text, 'email'::text, 
  'grafica'::text, 'contenuti'::text, 'formazione'::text, 'extra'::text
]));

ALTER TABLE website_service_catalog 
ADD CONSTRAINT website_service_catalog_category_check 
CHECK (category = ANY (ARRAY[
  'sviluppo'::text, 'hosting'::text, 'dominio'::text, 'seo'::text, 'manutenzione'::text, 
  'marketing'::text, 'ads'::text, 'social'::text, 'email'::text, 
  'grafica'::text, 'contenuti'::text, 'formazione'::text, 'extra'::text
]));