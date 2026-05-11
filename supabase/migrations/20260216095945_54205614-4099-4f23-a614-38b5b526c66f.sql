CREATE OR REPLACE FUNCTION public.bulk_update_product_attributes(
  p_company_id UUID,
  p_updates JSONB
) RETURNS INTEGER AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  UPDATE products p SET
    technical_specs = (item->>'technical_specs')::JSONB,
    image_url = COALESCE(NULLIF(item->>'image_url', ''), p.image_url),
    detailed_description = COALESCE(NULLIF(item->>'detailed_description', ''), p.detailed_description),
    short_description = COALESCE(NULLIF(item->>'short_description', ''), p.short_description)
  FROM jsonb_array_elements(p_updates) AS item
  WHERE p.company_id = p_company_id
    AND p.sku = item->>'sku';
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;