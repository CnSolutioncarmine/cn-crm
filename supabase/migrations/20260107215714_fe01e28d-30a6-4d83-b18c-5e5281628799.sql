-- Add technical datasheet and brochure fields to products
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS technical_specs TEXT,
ADD COLUMN IF NOT EXISTS brochure_url TEXT,
ADD COLUMN IF NOT EXISTS datasheet_url TEXT;

-- Create storage bucket for product documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-documents', 'product-documents', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to product documents
CREATE POLICY "Public read access for product documents"
ON storage.objects FOR SELECT
USING (bucket_id = 'product-documents');

-- Allow authenticated users to upload product documents
CREATE POLICY "Authenticated users can upload product documents"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'product-documents' AND auth.role() = 'authenticated');

-- Allow authenticated users to delete product documents
CREATE POLICY "Authenticated users can delete product documents"
ON storage.objects FOR DELETE
USING (bucket_id = 'product-documents' AND auth.role() = 'authenticated');

-- Add document attachment fields to rental_quote_items
ALTER TABLE public.rental_quote_items
ADD COLUMN IF NOT EXISTS attach_brochure BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS attach_datasheet BOOLEAN DEFAULT false;

-- Add document attachment fields to sales_quote_items  
ALTER TABLE public.sales_quote_items
ADD COLUMN IF NOT EXISTS attach_brochure BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS attach_datasheet BOOLEAN DEFAULT false;