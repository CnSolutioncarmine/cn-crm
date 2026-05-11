-- Add dedicated columns for PIM descriptions
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS short_description TEXT,
ADD COLUMN IF NOT EXISTS detailed_description TEXT;

-- Add comments for documentation
COMMENT ON COLUMN products.short_description IS 'Short description from PIM (120 chars max, concatenation of description 1, 2, 3 italian)';
COMMENT ON COLUMN products.detailed_description IS 'Detailed description from PIM (italian)';