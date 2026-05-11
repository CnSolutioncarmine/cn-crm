-- Aggiungi nuovi valori all'ENUM website_type
ALTER TYPE website_type ADD VALUE IF NOT EXISTS 'marketing';
ALTER TYPE website_type ADD VALUE IF NOT EXISTS 'ads';
ALTER TYPE website_type ADD VALUE IF NOT EXISTS 'social_media';
ALTER TYPE website_type ADD VALUE IF NOT EXISTS 'hosting';
ALTER TYPE website_type ADD VALUE IF NOT EXISTS 'dominio';
ALTER TYPE website_type ADD VALUE IF NOT EXISTS 'seo';
ALTER TYPE website_type ADD VALUE IF NOT EXISTS 'email_marketing';

-- Rendi opzionale pages_included per preventivi non-web
ALTER TABLE website_quotes ALTER COLUMN pages_included DROP NOT NULL;
ALTER TABLE website_quotes ALTER COLUMN pages_included DROP DEFAULT;