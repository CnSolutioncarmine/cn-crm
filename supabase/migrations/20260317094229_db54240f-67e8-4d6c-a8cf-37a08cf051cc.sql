
-- Add model_id column to rental_quote_items
ALTER TABLE public.rental_quote_items ADD COLUMN model_id uuid REFERENCES public.machine_models(id) ON DELETE SET NULL;

-- Add model_id column to sales_quote_items  
ALTER TABLE public.sales_quote_items ADD COLUMN model_id uuid REFERENCES public.machine_models(id) ON DELETE SET NULL;
