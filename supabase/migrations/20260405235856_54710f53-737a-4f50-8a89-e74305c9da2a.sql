-- Add activation code columns to agent_instances
ALTER TABLE public.agent_instances
  ADD COLUMN IF NOT EXISTS activation_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS activation_expires_at TIMESTAMPTZ;

-- Create index for fast lookup
CREATE INDEX IF NOT EXISTS idx_agent_instances_activation_code 
  ON public.agent_instances(activation_code) WHERE activation_code IS NOT NULL;