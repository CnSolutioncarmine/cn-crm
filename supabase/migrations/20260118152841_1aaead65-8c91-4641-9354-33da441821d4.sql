-- Tabella notifiche
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  user_id UUID,
  type TEXT NOT NULL CHECK (type IN ('low_stock', 'payment_due', 'payment_overdue', 'order_status', 'system')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  read_at TIMESTAMPTZ
);

-- Indici per performance
CREATE INDEX idx_notifications_user ON public.notifications(user_id, is_read);
CREATE INDEX idx_notifications_company ON public.notifications(company_id, created_at DESC);

-- RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "Users can update their notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid() OR user_id IS NULL);

-- Funzione per creare notifiche scorte basse
CREATE OR REPLACE FUNCTION public.check_low_stock_notifications()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT 
      wi.company_id,
      c.name as consumable_name,
      c.sku,
      wi.quantity,
      c.min_quantity,
      wi.id as inventory_id
    FROM warehouse_inventory wi
    JOIN consumables c ON c.id = wi.consumable_id
    WHERE wi.quantity <= COALESCE(c.min_quantity, 5)
      AND NOT EXISTS (
        SELECT 1 FROM notifications n 
        WHERE n.reference_type = 'inventory' 
          AND n.reference_id = wi.id
          AND n.type = 'low_stock'
          AND n.created_at > now() - interval '24 hours'
      )
  LOOP
    INSERT INTO notifications (company_id, type, title, message, reference_type, reference_id)
    VALUES (
      r.company_id,
      'low_stock',
      'Scorta bassa: ' || r.consumable_name,
      'Il prodotto ' || r.sku || ' ha solo ' || r.quantity || ' unità (minimo: ' || COALESCE(r.min_quantity, 5) || ')',
      'inventory',
      r.inventory_id
    );
  END LOOP;
END;
$$;

-- Funzione per notifiche scadenze pagamenti
CREATE OR REPLACE FUNCTION public.check_payment_due_notifications()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  r RECORD;
BEGIN
  -- Pagamenti in scadenza (entro 7 giorni)
  FOR r IN 
    SELECT 
      cl.company_id,
      cl.client_name,
      cl.document_number,
      cl.amount,
      cl.due_date,
      cl.id as ledger_id
    FROM customer_ledger cl
    WHERE cl.status = 'aperto'
      AND cl.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 7
      AND NOT EXISTS (
        SELECT 1 FROM notifications n 
        WHERE n.reference_type = 'ledger' 
          AND n.reference_id = cl.id
          AND n.type = 'payment_due'
          AND n.created_at > now() - interval '24 hours'
      )
  LOOP
    INSERT INTO notifications (company_id, type, title, message, reference_type, reference_id)
    VALUES (
      r.company_id,
      'payment_due',
      'Scadenza imminente: ' || r.document_number,
      'Fattura di ' || r.client_name || ' (€' || r.amount || ') scade il ' || to_char(r.due_date, 'DD/MM/YYYY'),
      'ledger',
      r.ledger_id
    );
  END LOOP;

  -- Pagamenti scaduti
  FOR r IN 
    SELECT 
      cl.company_id,
      cl.client_name,
      cl.document_number,
      cl.amount,
      cl.due_date,
      cl.id as ledger_id
    FROM customer_ledger cl
    WHERE cl.status = 'aperto'
      AND cl.due_date < CURRENT_DATE
      AND NOT EXISTS (
        SELECT 1 FROM notifications n 
        WHERE n.reference_type = 'ledger' 
          AND n.reference_id = cl.id
          AND n.type = 'payment_overdue'
          AND n.created_at > now() - interval '24 hours'
      )
  LOOP
    INSERT INTO notifications (company_id, type, title, message, reference_type, reference_id)
    VALUES (
      r.company_id,
      'payment_overdue',
      'SCADUTO: ' || r.document_number,
      'Fattura di ' || r.client_name || ' (€' || r.amount || ') scaduta il ' || to_char(r.due_date, 'DD/MM/YYYY'),
      'ledger',
      r.ledger_id
    );
  END LOOP;
END;
$$;