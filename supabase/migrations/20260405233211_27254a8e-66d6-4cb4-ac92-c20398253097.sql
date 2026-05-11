
-- Create agent_instances table
CREATE TABLE public.agent_instances (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id TEXT,
  user_id UUID NOT NULL,
  hostname TEXT,
  os_info TEXT,
  agent_version TEXT,
  status TEXT NOT NULL DEFAULT 'offline',
  last_heartbeat TIMESTAMP WITH TIME ZONE,
  scan_interval_minutes INTEGER NOT NULL DEFAULT 15,
  discovered_printers JSONB DEFAULT '[]'::jsonb,
  manual_ips TEXT[] DEFAULT '{}',
  config JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.agent_instances ENABLE ROW LEVEL SECURITY;

-- RLS policies: company-scoped access
CREATE POLICY "Users can view agent instances of their company"
  ON public.agent_instances FOR SELECT TO authenticated
  USING (
    company_id IN (
      SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create agent instances for their company"
  ON public.agent_instances FOR INSERT TO authenticated
  WITH CHECK (
    company_id IN (
      SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update agent instances of their company"
  ON public.agent_instances FOR UPDATE TO authenticated
  USING (
    company_id IN (
      SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete agent instances of their company"
  ON public.agent_instances FOR DELETE TO authenticated
  USING (
    company_id IN (
      SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()
    )
  );

-- Trigger for updated_at
CREATE TRIGGER update_agent_instances_updated_at
  BEFORE UPDATE ON public.agent_instances
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
