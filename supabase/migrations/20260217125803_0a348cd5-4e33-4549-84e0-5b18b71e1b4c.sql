
-- Table for order notes/history
CREATE TABLE public.ecommerce_order_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.ecommerce_orders(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  user_id UUID,
  note_type TEXT NOT NULL DEFAULT 'internal', -- 'internal', 'status_change', 'email_sent', 'item_change'
  content TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ecommerce_order_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view order notes"
  ON public.ecommerce_order_notes FOR SELECT
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company members can insert order notes"
  ON public.ecommerce_order_notes FOR INSERT
  TO authenticated
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

-- Index for fast lookup
CREATE INDEX idx_ecommerce_order_notes_order ON public.ecommerce_order_notes(order_id);

-- Trigger to auto-log status changes on ecommerce_orders
CREATE OR REPLACE FUNCTION public.log_ecommerce_order_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.order_status IS DISTINCT FROM NEW.order_status THEN
    INSERT INTO ecommerce_order_notes (order_id, company_id, user_id, note_type, content, metadata)
    VALUES (
      NEW.id, NEW.company_id, auth.uid(), 'status_change',
      'Stato ordine cambiato da "' || COALESCE(OLD.order_status, '-') || '" a "' || NEW.order_status || '"',
      jsonb_build_object('old_status', OLD.order_status, 'new_status', NEW.order_status)
    );
  END IF;
  
  IF OLD.tracking_number IS DISTINCT FROM NEW.tracking_number AND NEW.tracking_number IS NOT NULL THEN
    INSERT INTO ecommerce_order_notes (order_id, company_id, user_id, note_type, content, metadata)
    VALUES (
      NEW.id, NEW.company_id, auth.uid(), 'status_change',
      'Tracking aggiunto: ' || NEW.tracking_number,
      jsonb_build_object('tracking_number', NEW.tracking_number, 'tracking_url', NEW.tracking_url)
    );
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER log_ecommerce_order_changes
  AFTER UPDATE ON ecommerce_orders
  FOR EACH ROW
  EXECUTE FUNCTION log_ecommerce_order_status_change();
