-- Tabella per le autorizzazioni omaggi che l'AI può offrire ai clienti
CREATE TABLE public.ai_gift_authorizations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  -- Nome e descrizione dell'omaggio
  name TEXT NOT NULL,
  description TEXT,
  
  -- Tipo di omaggio
  gift_type TEXT NOT NULL CHECK (gift_type IN (
    'intervento_gratuito',
    'ore_bonus',
    'sconto_percentuale',
    'sconto_fisso',
    'materiale_gratuito',
    'spedizione_gratuita',
    'estensione_garanzia',
    'upgrade_servizio',
    'altro'
  )),
  
  -- Valore dell'omaggio
  gift_value NUMERIC,
  gift_value_type TEXT CHECK (gift_value_type IN ('hours', 'percentage', 'fixed_amount', 'custom')),
  max_value NUMERIC,
  
  -- Condizioni di applicabilità
  applies_to_contract_types TEXT[] DEFAULT NULL,
  applies_to_contract_status TEXT[] DEFAULT NULL,
  applies_to_client_tiers TEXT[] DEFAULT NULL,
  min_client_age_months INTEGER DEFAULT NULL,
  
  -- Trigger condizionali
  trigger_conditions JSONB DEFAULT '{}',
  trigger_phrases TEXT[] DEFAULT NULL,
  
  -- Istruzioni per l'AI
  ai_instructions TEXT NOT NULL,
  
  -- Limiti di utilizzo
  max_uses_per_client INTEGER DEFAULT NULL,
  max_uses_per_month INTEGER DEFAULT NULL,
  current_month_uses INTEGER DEFAULT 0,
  
  -- Periodo di validità
  valid_from DATE DEFAULT CURRENT_DATE,
  valid_until DATE DEFAULT NULL,
  
  -- Stato e priorità
  is_active BOOLEAN DEFAULT true,
  priority INTEGER DEFAULT 0,
  
  -- Tracking
  times_offered INTEGER DEFAULT 0,
  times_accepted INTEGER DEFAULT 0,
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Indici
CREATE INDEX idx_ai_gift_auth_company ON public.ai_gift_authorizations(company_id);
CREATE INDEX idx_ai_gift_auth_active ON public.ai_gift_authorizations(is_active, valid_from, valid_until);

-- Enable RLS
ALTER TABLE public.ai_gift_authorizations ENABLE ROW LEVEL SECURITY;

-- Policy: utenti autenticati con stessa company possono leggere
CREATE POLICY "Users can view their company gift authorizations"
ON public.ai_gift_authorizations
FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  )
);

-- Policy: admin e responsabile_tecnico possono gestire (usando user_roles)
CREATE POLICY "Admins can manage gift authorizations"
ON public.ai_gift_authorizations
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'responsabile_tecnico')
  )
  AND
  company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  )
);

-- Trigger per updated_at
CREATE TRIGGER update_ai_gift_authorizations_updated_at
BEFORE UPDATE ON public.ai_gift_authorizations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Tabella per log utilizzo omaggi
CREATE TABLE public.ai_gift_usage_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  gift_authorization_id UUID NOT NULL REFERENCES public.ai_gift_authorizations(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.customer_ai_conversations(id),
  client_id UUID REFERENCES public.clients(id),
  offered_at TIMESTAMPTZ DEFAULT now(),
  accepted BOOLEAN DEFAULT NULL,
  accepted_at TIMESTAMPTZ,
  actual_value NUMERIC,
  notes TEXT
);

-- Enable RLS
ALTER TABLE public.ai_gift_usage_log ENABLE ROW LEVEL SECURITY;

-- Policy: stessa company può vedere i log
CREATE POLICY "Users can view gift usage logs"
ON public.ai_gift_usage_log
FOR SELECT
USING (
  gift_authorization_id IN (
    SELECT id FROM public.ai_gift_authorizations 
    WHERE company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  )
);

-- Policy: insert per le edge functions
CREATE POLICY "Service role can insert gift usage"
ON public.ai_gift_usage_log
FOR INSERT
WITH CHECK (true);

-- Funzione per incrementare contatore utilizzi
CREATE OR REPLACE FUNCTION public.increment_gift_usage(p_gift_id UUID)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.ai_gift_authorizations
  SET 
    times_offered = times_offered + 1,
    current_month_uses = current_month_uses + 1
  WHERE id = p_gift_id;
END;
$$;

-- Inserire alcuni omaggi di esempio
INSERT INTO public.ai_gift_authorizations (
  company_id, name, description, gift_type, gift_value, gift_value_type,
  applies_to_contract_status, ai_instructions, trigger_phrases, priority, is_active
) VALUES 
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  'Intervento Omaggio con Bonifico Carnet',
  'Intervento corrente gratuito se il cliente acquista un carnet con bonifico anticipato',
  'intervento_gratuito',
  1,
  'hours',
  ARRAY['active', 'expired', 'none'],
  E'## 🎁 OFFERTA INTERVENTO OMAGGIO\n\nQUANDO il cliente sceglie di acquistare un pacchetto carnet ore E sceglie il pagamento tramite BONIFICO ANTICIPATO:\n\n**PROPONI SEMPRE QUESTO OMAGGIO:**\n"Ottima scelta! Se procedi con il bonifico anticipato, **questo intervento te lo offriamo noi in omaggio** come benvenuto. Il carnet di [X] ore partirà dal prossimo intervento!"\n\n### Condizioni:\n- Il cliente deve acquistare un carnet (qualsiasi taglio)\n- Il pagamento deve essere BONIFICO ANTICIPATO\n- L''intervento omaggio copre max 1 ora\n\n### Flusso:\n1. Cliente sceglie carnet\n2. Chiedi metodo pagamento\n3. Se bonifico → proponi omaggio\n4. Fornisci IBAN per bonifico\n5. Se cliente esistente dice "ho pagato" → fidati e procedi',
  ARRAY['bonifico anticipato', 'carnet bonifico', 'omaggio benvenuto'],
  10,
  true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  'Sconto Fedeltà Clienti Storici',
  '10% di sconto per clienti con più di 24 mesi di anzianità',
  'sconto_percentuale',
  10,
  'percentage',
  ARRAY['active'],
  E'## 🏆 SCONTO FEDELTÀ CLIENTI STORICI\n\nQUANDO un cliente ha un contratto attivo da più di 24 mesi e richiede un servizio a pagamento:\n\n**PROPONI LO SCONTO:**\n"Come cliente storico, hai diritto a uno sconto fedeltà del 10% su questo intervento!"\n\n### Condizioni:\n- Cliente con contratto attivo\n- Anzianità > 24 mesi\n- Solo per servizi a pagamento extra-contratto',
  ARRAY['sconto fedeltà', 'cliente storico'],
  5,
  true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  'Ora Bonus Prima Attivazione',
  '30 minuti extra gratis alla prima attivazione di un carnet',
  'ore_bonus',
  0.5,
  'hours',
  ARRAY['none', 'expired'],
  E'## ⭐ ORA BONUS PRIMA ATTIVAZIONE\n\nQUANDO un cliente senza contratto attivo acquista il suo PRIMO carnet:\n\n**PROPONI IL BONUS:**\n"Dato che è il tuo primo carnet con noi, ti regaliamo 30 minuti extra! Quindi avrai [X] ore + 30 minuti."\n\n### Condizioni:\n- Solo PRIMO acquisto carnet\n- Cliente senza contratto attivo precedente',
  ARRAY['primo carnet', 'benvenuto', 'bonus attivazione'],
  8,
  true
);