-- Add separate e-commerce default flag
ALTER TABLE public.client_payment_methods
ADD COLUMN is_ecommerce_default BOOLEAN DEFAULT false;

-- Create trigger to ensure only one e-commerce default per client
CREATE OR REPLACE FUNCTION public.ensure_single_ecommerce_default_payment()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_ecommerce_default = true THEN
    UPDATE public.client_payment_methods
    SET is_ecommerce_default = false
    WHERE client_id = NEW.client_id
      AND id != NEW.id
      AND is_ecommerce_default = true;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER ensure_single_ecommerce_default
BEFORE INSERT OR UPDATE ON public.client_payment_methods
FOR EACH ROW
EXECUTE FUNCTION public.ensure_single_ecommerce_default_payment();

-- Add column to clients for e-commerce default reference
ALTER TABLE public.clients
ADD COLUMN ecommerce_default_payment_method_id UUID REFERENCES public.client_payment_methods(id) ON DELETE SET NULL;