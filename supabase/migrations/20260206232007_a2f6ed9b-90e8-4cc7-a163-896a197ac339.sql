
-- Create storage bucket for product images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images', 
  'product-images', 
  true,
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to product images
CREATE POLICY "product_images_public_read"
ON storage.objects FOR SELECT
USING (bucket_id = 'product-images');

-- Allow service role to insert/update/delete (for edge functions)
CREATE POLICY "product_images_service_insert"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'product-images');

CREATE POLICY "product_images_service_update"
ON storage.objects FOR UPDATE
USING (bucket_id = 'product-images');

CREATE POLICY "product_images_service_delete"
ON storage.objects FOR DELETE
USING (bucket_id = 'product-images');

-- Add columns to products table for FTP sync
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS supplier_code TEXT,
ADD COLUMN IF NOT EXISTS supplier_name TEXT,
ADD COLUMN IF NOT EXISTS ftp_last_sync TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS image_urls TEXT[];

-- Create index for supplier_code lookup
CREATE INDEX IF NOT EXISTS idx_products_supplier_code ON public.products(supplier_code);

-- Add column for product categories sync
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS subcategory TEXT;
