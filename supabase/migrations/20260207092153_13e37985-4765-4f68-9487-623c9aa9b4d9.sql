-- Aggiungi colonna per distinguere prodotti manuali da sincronizzati
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_manual boolean DEFAULT false;

-- Aggiungi colonna stock_quantity se non esiste già
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_quantity integer DEFAULT 0;

-- Crea indice per query efficienti sui prodotti manuali
CREATE INDEX IF NOT EXISTS idx_products_is_manual ON products(is_manual) WHERE is_manual = true;

-- Commenti per documentazione
COMMENT ON COLUMN products.is_manual IS 'True se il prodotto è stato creato manualmente nel CRM, false se importato da fornitore';
COMMENT ON COLUMN products.stock_quantity IS 'Quantità disponibile in magazzino';

-- Crea bucket per le immagini prodotti se non esiste
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

-- Policy per permettere upload da utenti autenticati
CREATE POLICY "Authenticated users can upload product images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'product-images' AND auth.role() = 'authenticated');

-- Policy per permettere lettura pubblica delle immagini
CREATE POLICY "Public read access for product images"
ON storage.objects FOR SELECT
USING (bucket_id = 'product-images');

-- Policy per permettere update/delete agli utenti autenticati
CREATE POLICY "Authenticated users can update product images"
ON storage.objects FOR UPDATE
USING (bucket_id = 'product-images' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete product images"
ON storage.objects FOR DELETE
USING (bucket_id = 'product-images' AND auth.role() = 'authenticated');