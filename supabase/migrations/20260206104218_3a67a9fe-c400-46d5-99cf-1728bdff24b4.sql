-- =============================================
-- MEGA UPGRADE SUPPORTO OPERATORI - DATABASE
-- =============================================

-- 1. Risposte Rapide (Canned Responses)
CREATE TABLE IF NOT EXISTS public.canned_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT, -- 'reset', 'error_codes', 'maintenance', 'warranty', etc.
  shortcut TEXT, -- '/reset', '/warranty', etc.
  usage_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.canned_responses ENABLE ROW LEVEL SECURITY;

-- Policies for canned_responses
CREATE POLICY "Company members can view canned responses"
  ON public.canned_responses FOR SELECT
  USING (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Company members can create canned responses"
  ON public.canned_responses FOR INSERT
  WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Company members can update canned responses"
  ON public.canned_responses FOR UPDATE
  USING (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Company members can delete canned responses"
  ON public.canned_responses FOR DELETE
  USING (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

-- 2. Follow-up Schedulati
CREATE TABLE IF NOT EXISTS public.scheduled_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL,
  content TEXT NOT NULL,
  send_at TIMESTAMPTZ NOT NULL,
  sent BOOLEAN DEFAULT FALSE,
  sent_at TIMESTAMPTZ,
  only_if_no_new_messages BOOLEAN DEFAULT false,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.scheduled_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can manage scheduled messages"
  ON public.scheduled_messages FOR ALL
  USING (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

-- 3. Note Interne Conversazioni
CREATE TABLE IF NOT EXISTS public.conversation_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL,
  content TEXT NOT NULL,
  created_by UUID,
  employee_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.conversation_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can manage conversation notes"
  ON public.conversation_notes FOR ALL
  USING (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

-- 4. Aggiungi campi traduzione a customer_ai_messages
ALTER TABLE public.customer_ai_messages 
ADD COLUMN IF NOT EXISTS original_content TEXT,
ADD COLUMN IF NOT EXISTS original_language TEXT,
ADD COLUMN IF NOT EXISTS translated BOOLEAN DEFAULT false;

-- 5. Push Subscriptions per notifiche
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  keys JSONB NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_used_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, endpoint)
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own push subscriptions"
  ON public.push_subscriptions FOR ALL
  USING (user_id = auth.uid());

-- 6. Notification Preferences per operatori
CREATE TABLE IF NOT EXISTS public.operator_notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  desktop_notifications BOOLEAN DEFAULT true,
  push_notifications BOOLEAN DEFAULT true,
  sound_notifications BOOLEAN DEFAULT true,
  email_notifications BOOLEAN DEFAULT true,
  email_delay_minutes INTEGER DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.operator_notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own notification preferences"
  ON public.operator_notification_preferences FOR ALL
  USING (user_id = auth.uid());

-- 7. Chat Analytics aggregata
CREATE TABLE IF NOT EXISTS public.chat_analytics_daily (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  total_conversations INTEGER DEFAULT 0,
  resolved_by_ai INTEGER DEFAULT 0,
  takeovers INTEGER DEFAULT 0,
  avg_response_time_seconds NUMERIC,
  avg_resolution_time_seconds NUMERIC,
  avg_sentiment_score NUMERIC,
  top_keywords JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, date)
);

ALTER TABLE public.chat_analytics_daily ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view chat analytics"
  ON public.chat_analytics_daily FOR SELECT
  USING (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

-- 8. Operator Performance Metrics
CREATE TABLE IF NOT EXISTS public.operator_chat_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  operator_id UUID NOT NULL,
  date DATE NOT NULL,
  conversations_handled INTEGER DEFAULT 0,
  avg_response_time_seconds NUMERIC,
  avg_resolution_time_seconds NUMERIC,
  avg_rating NUMERIC,
  ratings_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(operator_id, date)
);

ALTER TABLE public.operator_chat_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view operator metrics"
  ON public.operator_chat_metrics FOR SELECT
  USING (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

-- 9. Email Alert Log
CREATE TABLE IF NOT EXISTS public.chat_email_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL,
  recipient_email TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  alert_type TEXT DEFAULT 'unanswered' -- 'unanswered', 'escalation', 'sla_breach'
);

ALTER TABLE public.chat_email_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view email alerts"
  ON public.chat_email_alerts FOR SELECT
  USING (
    company_id IN (
      SELECT company_id FROM public.employees WHERE user_id = auth.uid()
    )
  );

-- 10. Aggiungi campi per analytics a customer_ai_conversations
ALTER TABLE public.customer_ai_conversations 
ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS human_takeover_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS operator_id UUID,
ADD COLUMN IF NOT EXISTS keywords TEXT[];

-- Insert seed data for canned responses
INSERT INTO public.canned_responses (company_id, title, content, category, shortcut)
SELECT 
  c.id,
  unnest(ARRAY[
    'Reset Macchina',
    'Verifica Garanzia', 
    'Manutenzione Preventiva',
    'Codice Errore Generico',
    'Richiesta Toner'
  ]),
  unnest(ARRAY[
    'Per resettare la macchina, segui questi passaggi:
1. Spegni la stampante
2. Attendi 30 secondi
3. Riaccendi tenendo premuto il pulsante MENU
4. Rilascia quando vedi "SERVICE MODE"
5. Seleziona "FACTORY RESET" e conferma',
    'Verifico subito lo stato della garanzia per la tua macchina. Puoi confermarmi il numero seriale?',
    'Ti consiglio di effettuare una manutenzione preventiva. Pulizia dei rulli e verifica usura componenti. Vuoi fissare un appuntamento?',
    'Questo codice errore indica un problema generico. Prova a:
1. Spegnere e riaccendere la macchina
2. Verificare che non ci siano inceppamenti carta
3. Controllare i livelli toner
Se il problema persiste, potremmo dover pianificare un intervento tecnico.',
    'Ho verificato i livelli toner della tua macchina. Procedo con l''ordine del materiale necessario. La spedizione avverrà entro 24-48 ore lavorative.'
  ]),
  unnest(ARRAY['reset', 'warranty', 'maintenance', 'error', 'toner']),
  unnest(ARRAY['/reset', '/garanzia', '/manutenzione', '/errore', '/toner'])
FROM public.companies c
LIMIT 1
ON CONFLICT DO NOTHING;