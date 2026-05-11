
CREATE TABLE IF NOT EXISTS public.client_email_communications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  email_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  provider_message_id TEXT,
  error_message TEXT,
  related_alert_id UUID REFERENCES public.agent_alerts(id) ON DELETE SET NULL,
  related_agent_instance_ids UUID[],
  details JSONB DEFAULT '{}'::jsonb,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cec_company ON public.client_email_communications(company_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_cec_client ON public.client_email_communications(client_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_cec_recipient ON public.client_email_communications(recipient_email);
CREATE INDEX IF NOT EXISTS idx_cec_type ON public.client_email_communications(email_type, sent_at DESC);

ALTER TABLE public.client_email_communications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view client emails"
ON public.client_email_communications FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated can insert client emails"
ON public.client_email_communications FOR INSERT
TO authenticated
WITH CHECK (true);
