CREATE TABLE IF NOT EXISTS public.email_send_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id text,
  template_name text NOT NULL,
  recipient_email text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending','sent','failed','bounced','complained','suppressed','dlq')),
  error_message text,
  metadata jsonb DEFAULT '{}'::jsonb,
  function_name text,
  related_ticket_id uuid,
  company_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_send_log_created_at_idx ON public.email_send_log (created_at DESC);
CREATE INDEX IF NOT EXISTS email_send_log_template_idx ON public.email_send_log (template_name);
CREATE INDEX IF NOT EXISTS email_send_log_status_idx ON public.email_send_log (status);
CREATE INDEX IF NOT EXISTS email_send_log_message_id_idx ON public.email_send_log (message_id);
CREATE INDEX IF NOT EXISTS email_send_log_function_name_idx ON public.email_send_log (function_name);

ALTER TABLE public.email_send_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read email_send_log" ON public.email_send_log;
CREATE POLICY "Admins read email_send_log" ON public.email_send_log
  FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Service role insert email_send_log" ON public.email_send_log;
CREATE POLICY "Service role insert email_send_log" ON public.email_send_log
  FOR INSERT
  WITH CHECK (true);
