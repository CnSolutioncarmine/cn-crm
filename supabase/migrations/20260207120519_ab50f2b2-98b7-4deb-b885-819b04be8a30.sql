-- Script 3 (continuazione): Trigger rimanenti con DROP IF EXISTS

-- Drop and recreate remaining triggers
DROP TRIGGER IF EXISTS update_ecommerce_orders_updated_at ON public.ecommerce_orders;
CREATE TRIGGER update_ecommerce_orders_updated_at BEFORE UPDATE ON public.ecommerce_orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_ecommerce_notifications_updated_at ON public.ecommerce_notifications;
CREATE TRIGGER update_ecommerce_notifications_updated_at BEFORE UPDATE ON public.ecommerce_notifications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Ensure single default payment method for ecommerce
CREATE OR REPLACE FUNCTION public.ensure_single_default_ecommerce_payment_method()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE public.ecommerce_payment_methods
    SET is_default = false
    WHERE user_id = NEW.user_id AND id != NEW.id AND is_default = true;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS ensure_single_default_ecommerce_payment ON public.ecommerce_payment_methods;
CREATE TRIGGER ensure_single_default_ecommerce_payment
  BEFORE INSERT OR UPDATE ON public.ecommerce_payment_methods
  FOR EACH ROW EXECUTE FUNCTION public.ensure_single_default_ecommerce_payment_method();