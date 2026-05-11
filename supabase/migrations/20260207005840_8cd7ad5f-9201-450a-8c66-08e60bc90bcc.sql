-- Add missing category values to product_category ENUM
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'arredamento_complementi';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'disegno_didattica';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'servizi_generali';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'archivio';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'blocchi_quaderni';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'spedizione';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'comunicazione_visiva';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'promotional';