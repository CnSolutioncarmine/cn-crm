
CREATE TABLE public.agent_proxy_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id TEXT,
  target_ip TEXT NOT NULL,
  target_path TEXT NOT NULL DEFAULT '/',
  status TEXT NOT NULL DEFAULT 'pending',
  response_html TEXT,
  response_content_type TEXT,
  error_message TEXT,
  requested_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE public.agent_proxy_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage proxy requests for their company"
ON public.agent_proxy_requests
FOR ALL
TO authenticated
USING (
  company_id IN (
    SELECT company_id FROM public.agent_instances WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.agent_instances WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Agent can read and update proxy requests via anon"
ON public.agent_proxy_requests
FOR ALL
TO anon
USING (true)
WITH CHECK (true);

CREATE INDEX idx_agent_proxy_requests_status ON public.agent_proxy_requests(agent_instance_id, status);
CREATE INDEX idx_agent_proxy_requests_created ON public.agent_proxy_requests(created_at);
