-- AI Learned Solutions: store solutions extracted from closed tickets
CREATE TABLE public.ai_learned_solutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  machine_brand TEXT NOT NULL,
  machine_model TEXT NOT NULL,
  problem_keywords TEXT[] DEFAULT '{}',
  problem_description TEXT NOT NULL,
  solution_summary TEXT NOT NULL,
  detailed_steps TEXT,
  source_ticket_id UUID REFERENCES public.tickets(id),
  success_count INTEGER DEFAULT 1,
  failure_count INTEGER DEFAULT 0,
  confidence_score NUMERIC DEFAULT 0.7,
  is_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.ai_learned_solutions ENABLE ROW LEVEL SECURITY;

-- RLS policies for ai_learned_solutions
CREATE POLICY "Company members can view learned solutions"
ON public.ai_learned_solutions
FOR SELECT
USING (
  company_id IS NULL OR 
  company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
);

CREATE POLICY "Company admins can manage learned solutions"
ON public.ai_learned_solutions
FOR ALL
USING (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
  )
);

-- Allow service role full access (for edge functions)
CREATE POLICY "Service role can manage all learned solutions"
ON public.ai_learned_solutions
FOR ALL
USING (auth.role() = 'service_role');

-- Add is_anonymous column to customer_ai_conversations
ALTER TABLE public.customer_ai_conversations 
ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN DEFAULT FALSE;

-- Add used_solution_id to customer_ai_messages for feedback tracking
ALTER TABLE public.customer_ai_messages
ADD COLUMN IF NOT EXISTS used_solution_id UUID REFERENCES public.ai_learned_solutions(id);

-- Index for efficient searching
CREATE INDEX idx_ai_learned_solutions_brand_model ON public.ai_learned_solutions(machine_brand, machine_model);
CREATE INDEX idx_ai_learned_solutions_keywords ON public.ai_learned_solutions USING GIN(problem_keywords);
CREATE INDEX idx_ai_learned_solutions_company ON public.ai_learned_solutions(company_id);
CREATE INDEX idx_ai_learned_solutions_confidence ON public.ai_learned_solutions(confidence_score DESC) WHERE is_verified = true;

-- Trigger to update updated_at
CREATE TRIGGER update_ai_learned_solutions_updated_at
BEFORE UPDATE ON public.ai_learned_solutions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to invoke learn-from-ticket edge function when ticket is closed
CREATE OR REPLACE FUNCTION public.trigger_learn_from_ticket()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger when ticket is closed/resolved and has resolution notes
  IF (NEW.status IN ('chiuso', 'risolto', 'closed', 'resolved')) AND 
     (OLD.status IS DISTINCT FROM NEW.status) AND
     (NEW.resolution_notes IS NOT NULL OR NEW.suggested_solution IS NOT NULL) THEN
    -- Call the edge function asynchronously via pg_net
    PERFORM net.http_post(
      url := current_setting('app.settings.supabase_url', true) || '/functions/v1/learn-from-ticket',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
      ),
      body := jsonb_build_object(
        'ticket_id', NEW.id
      )
    );
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Don't fail the ticket update if the webhook fails
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on tickets table
DROP TRIGGER IF EXISTS on_ticket_closed_learn ON public.tickets;
CREATE TRIGGER on_ticket_closed_learn
AFTER UPDATE ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.trigger_learn_from_ticket();