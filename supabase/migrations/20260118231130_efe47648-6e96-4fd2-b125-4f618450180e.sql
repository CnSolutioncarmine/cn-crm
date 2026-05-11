-- Tabella per le impostazioni dei solleciti automatici
CREATE TABLE public.reminder_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  is_enabled BOOLEAN DEFAULT false,
  
  -- Livelli di sollecito
  level1_days INTEGER DEFAULT 7, -- Giorni dopo scadenza per primo sollecito
  level2_days INTEGER DEFAULT 21, -- Giorni dopo scadenza per secondo sollecito
  level3_days INTEGER DEFAULT 45, -- Giorni dopo scadenza per terzo sollecito
  level4_days INTEGER DEFAULT 60, -- Giorni dopo scadenza per sollecito legale
  
  -- Template email per ogni livello
  level1_subject TEXT DEFAULT 'Promemoria di pagamento - Fattura {{invoice_number}}',
  level1_body TEXT DEFAULT 'Gentile Cliente,

La informiamo che la fattura n. {{invoice_number}} del {{invoice_date}} di importo € {{amount}} risulta scaduta il {{due_date}}.

La preghiamo di provvedere al pagamento entro i prossimi giorni.

Cordiali saluti',

  level2_subject TEXT DEFAULT 'Secondo sollecito - Fattura {{invoice_number}}',
  level2_body TEXT DEFAULT 'Gentile Cliente,

Nonostante il nostro precedente sollecito, riscontriamo che la fattura n. {{invoice_number}} del {{invoice_date}} di importo € {{amount}} risulta ancora non saldata.

La preghiamo di voler regolarizzare la posizione entro 7 giorni dalla presente.

Cordiali saluti',

  level3_subject TEXT DEFAULT 'Terzo e ultimo sollecito - Fattura {{invoice_number}}',
  level3_body TEXT DEFAULT 'Gentile Cliente,

Ci vediamo costretti a sollecitarLa per la terza volta per il pagamento della fattura n. {{invoice_number}} di importo € {{amount}}.

In mancanza di riscontro entro 7 giorni, saremo costretti ad affidare il recupero del credito ai nostri legali.

Distinti saluti',

  level4_subject TEXT DEFAULT 'Messa in mora - Fattura {{invoice_number}}',
  level4_body TEXT DEFAULT 'Gentile Cliente,

Con la presente La mettiamo formalmente in mora per il mancato pagamento della fattura n. {{invoice_number}} di importo € {{amount}}.

Senza riscontro entro 10 giorni, procederemo con le azioni legali per il recupero del credito.

Distinti saluti',

  -- Impostazioni email
  sender_email TEXT,
  sender_name TEXT,
  cc_email TEXT,
  bcc_email TEXT,
  
  -- Esclusioni
  min_amount NUMERIC DEFAULT 0, -- Non inviare solleciti per importi inferiori
  excluded_clients UUID[] DEFAULT '{}', -- Clienti esclusi
  
  -- Scheduling
  send_time TIME DEFAULT '09:00:00',
  send_days INTEGER[] DEFAULT '{1,2,3,4,5}', -- Giorni della settimana (1=lunedì)
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Log degli invii automatici
CREATE TABLE public.reminder_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  reminder_id UUID REFERENCES public.payment_reminders(id),
  ledger_entry_id UUID REFERENCES public.customer_ledger(id),
  client_id UUID REFERENCES public.clients(id),
  reminder_level INTEGER NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  recipient_email TEXT,
  subject TEXT,
  status TEXT DEFAULT 'pending', -- pending, sent, failed, bounced
  error_message TEXT,
  opened_at TIMESTAMP WITH TIME ZONE,
  clicked_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.reminder_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their company reminder settings" 
ON public.reminder_settings 
FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can manage their company reminder settings" 
ON public.reminder_settings 
FOR ALL 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can view their company reminder logs" 
ON public.reminder_logs 
FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "System can insert reminder logs" 
ON public.reminder_logs 
FOR INSERT 
WITH CHECK (true);

-- Indexes
CREATE INDEX idx_reminder_settings_company ON public.reminder_settings(company_id);
CREATE INDEX idx_reminder_logs_company ON public.reminder_logs(company_id);
CREATE INDEX idx_reminder_logs_client ON public.reminder_logs(client_id);
CREATE INDEX idx_reminder_logs_sent_at ON public.reminder_logs(sent_at);

-- Add email column to clients if not exists (for sending reminders)
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS email TEXT;

-- Trigger for updated_at
CREATE TRIGGER update_reminder_settings_updated_at
  BEFORE UPDATE ON public.reminder_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();