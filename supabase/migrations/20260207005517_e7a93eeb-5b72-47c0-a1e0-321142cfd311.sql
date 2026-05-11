-- Add new values to product_category ENUM
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'arredamento';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'carta';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'distruggi_documenti';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'espositori';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'igiene_pulizia';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'imballaggio';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'macchine_ufficio';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'organizzazione';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'protezione_sicurezza';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'registro_modulistica';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'scrittura';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'sistemi_archiviazione';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'tecnologia';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'toner_cartucce';
ALTER TYPE product_category ADD VALUE IF NOT EXISTS 'etichette';