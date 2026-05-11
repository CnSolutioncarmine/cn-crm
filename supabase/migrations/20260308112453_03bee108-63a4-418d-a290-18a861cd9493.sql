-- Add conguaglio fields and model_id to sales_commission_lines
ALTER TABLE sales_commission_lines 
ADD COLUMN IF NOT EXISTS conguaglio_copie_bw text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS conguaglio_copie_colore text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS conguaglio_eccedenze text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS model_id uuid REFERENCES machine_models(id);