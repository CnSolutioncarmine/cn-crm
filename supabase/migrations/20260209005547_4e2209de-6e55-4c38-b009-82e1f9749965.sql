-- Add SEO metadata columns to products
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS seo_description TEXT,
ADD COLUMN IF NOT EXISTS seo_title TEXT,
ADD COLUMN IF NOT EXISTS seo_keywords TEXT[],
ADD COLUMN IF NOT EXISTS seo_enhanced_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS seo_enhancement_pending BOOLEAN DEFAULT false;

-- Create function to mark product for SEO enhancement
CREATE OR REPLACE FUNCTION mark_product_for_seo_enhancement()
RETURNS TRIGGER AS $$
BEGIN
  -- Mark for SEO enhancement if description changed or new product with description
  IF (TG_OP = 'INSERT' AND NEW.description IS NOT NULL AND NEW.description != '') OR
     (TG_OP = 'UPDATE' AND NEW.description IS DISTINCT FROM OLD.description AND NEW.description IS NOT NULL AND NEW.description != '') THEN
    NEW.seo_enhancement_pending := true;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for auto-marking products
DROP TRIGGER IF EXISTS trigger_mark_seo_enhancement ON products;
CREATE TRIGGER trigger_mark_seo_enhancement
BEFORE INSERT OR UPDATE ON products
FOR EACH ROW EXECUTE FUNCTION mark_product_for_seo_enhancement();

-- Create index for pending SEO enhancements
CREATE INDEX IF NOT EXISTS idx_products_seo_pending 
ON products(company_id, seo_enhancement_pending) 
WHERE seo_enhancement_pending = true;