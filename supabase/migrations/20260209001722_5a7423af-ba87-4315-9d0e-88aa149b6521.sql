-- Tabella metodi di pagamento clienti
CREATE TABLE public.client_payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  
  -- Tipo di metodo di pagamento
  payment_type TEXT NOT NULL CHECK (payment_type IN ('bonifico', 'riba', 'rid', 'contanti', 'assegno', 'carta', 'stripe', 'paypal', 'altro')),
  
  -- Dettagli bancari (per bonifico/riba/rid)
  bank_name TEXT,
  iban TEXT,
  bic_swift TEXT,
  account_holder TEXT,
  
  -- Dettagli Stripe (se collegato)
  stripe_customer_id TEXT,
  stripe_payment_method_id TEXT,
  stripe_card_last4 TEXT,
  stripe_card_brand TEXT,
  stripe_card_exp_month INTEGER,
  stripe_card_exp_year INTEGER,
  
  -- Dettagli PayPal
  paypal_email TEXT,
  
  -- Termini di pagamento predefiniti
  default_payment_terms TEXT, -- es: "30gg df", "60gg df fm", "pronta cassa"
  
  -- Flag e preferenze
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  
  -- Sincronizzazione E-commerce
  sync_to_ecommerce BOOLEAN DEFAULT false, -- Se rendere disponibile nell'e-commerce
  ecommerce_enabled BOOLEAN DEFAULT false, -- Se il cliente può usarlo negli ordini online
  ecommerce_max_order_amount NUMERIC(12,2), -- Limite massimo ordine con questo metodo
  ecommerce_requires_approval BOOLEAN DEFAULT false, -- Se richiede approvazione manuale
  
  -- Note e descrizione
  label TEXT, -- Es: "Conto principale", "Conto fornitore"
  notes TEXT,
  
  -- Metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Indici
CREATE INDEX idx_client_payment_methods_client ON public.client_payment_methods(client_id);
CREATE INDEX idx_client_payment_methods_company ON public.client_payment_methods(company_id);
CREATE INDEX idx_client_payment_methods_default ON public.client_payment_methods(client_id, is_default) WHERE is_default = true;
CREATE INDEX idx_client_payment_methods_ecommerce ON public.client_payment_methods(client_id, sync_to_ecommerce) WHERE sync_to_ecommerce = true;

-- Trigger per updated_at
CREATE TRIGGER update_client_payment_methods_updated_at
  BEFORE UPDATE ON public.client_payment_methods
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Funzione per garantire un solo metodo predefinito per cliente
CREATE OR REPLACE FUNCTION public.ensure_single_default_payment_method()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE public.client_payment_methods
    SET is_default = false
    WHERE client_id = NEW.client_id
      AND id != NEW.id
      AND is_default = true;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ensure_single_default_payment_method_trigger
  BEFORE INSERT OR UPDATE ON public.client_payment_methods
  FOR EACH ROW
  WHEN (NEW.is_default = true)
  EXECUTE FUNCTION public.ensure_single_default_payment_method();

-- Enable RLS
ALTER TABLE public.client_payment_methods ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view payment methods of their company clients"
  ON public.client_payment_methods
  FOR SELECT
  USING (
    company_id IS NULL OR 
    public.user_belongs_to_company(company_id)
  );

CREATE POLICY "Users can insert payment methods for their company clients"
  ON public.client_payment_methods
  FOR INSERT
  WITH CHECK (
    company_id IS NULL OR 
    public.user_belongs_to_company(company_id)
  );

CREATE POLICY "Users can update payment methods of their company clients"
  ON public.client_payment_methods
  FOR UPDATE
  USING (
    company_id IS NULL OR 
    public.user_belongs_to_company(company_id)
  );

CREATE POLICY "Users can delete payment methods of their company clients"
  ON public.client_payment_methods
  FOR DELETE
  USING (
    company_id IS NULL OR 
    public.user_belongs_to_company(company_id)
  );

-- Aggiungi colonna per metodo di pagamento predefinito nella tabella clients
ALTER TABLE public.clients 
  ADD COLUMN IF NOT EXISTS default_payment_method_id UUID REFERENCES public.client_payment_methods(id) ON DELETE SET NULL;

-- Commenti
COMMENT ON TABLE public.client_payment_methods IS 'Metodi di pagamento configurati per ogni cliente';
COMMENT ON COLUMN public.client_payment_methods.sync_to_ecommerce IS 'Se true, il metodo è visibile e selezionabile nell''e-commerce';
COMMENT ON COLUMN public.client_payment_methods.ecommerce_enabled IS 'Se true, il cliente può effettivamente usare questo metodo per ordini online';
COMMENT ON COLUMN public.client_payment_methods.ecommerce_max_order_amount IS 'Limite massimo di importo ordine per questo metodo (null = nessun limite)';
COMMENT ON COLUMN public.client_payment_methods.ecommerce_requires_approval IS 'Se true, ordini con questo metodo richiedono approvazione manuale';