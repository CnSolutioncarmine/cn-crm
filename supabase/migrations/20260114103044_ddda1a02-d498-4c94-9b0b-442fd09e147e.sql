-- Create intervention_sessions table for tracking technician interventions
CREATE TABLE public.intervention_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  start_latitude NUMERIC(10, 7),
  start_longitude NUMERIC(10, 7),
  start_address TEXT,
  ended_at TIMESTAMP WITH TIME ZONE,
  end_latitude NUMERIC(10, 7),
  end_longitude NUMERIC(10, 7),
  end_address TEXT,
  customer_signature TEXT,
  customer_signer_name TEXT,
  notes TEXT,
  photos JSONB DEFAULT '[]'::jsonb,
  materials_used JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.intervention_sessions ENABLE ROW LEVEL SECURITY;

-- Policies: Technicians can manage their own sessions
CREATE POLICY "Employees can view their own intervention sessions"
ON public.intervention_sessions
FOR SELECT
USING (employee_id IN (
  SELECT id FROM public.employees WHERE user_id = auth.uid()
));

CREATE POLICY "Employees can create their own intervention sessions"
ON public.intervention_sessions
FOR INSERT
WITH CHECK (employee_id IN (
  SELECT id FROM public.employees WHERE user_id = auth.uid()
));

CREATE POLICY "Employees can update their own intervention sessions"
ON public.intervention_sessions
FOR UPDATE
USING (employee_id IN (
  SELECT id FROM public.employees WHERE user_id = auth.uid()
));

-- Admins can view all sessions in their company
CREATE POLICY "Admins can view all company intervention sessions"
ON public.intervention_sessions
FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid() AND role IN ('admin', 'owner')
  )
);

-- Create trigger for updated_at
CREATE TRIGGER update_intervention_sessions_updated_at
BEFORE UPDATE ON public.intervention_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for faster queries
CREATE INDEX idx_intervention_sessions_employee_id ON public.intervention_sessions(employee_id);
CREATE INDEX idx_intervention_sessions_ticket_id ON public.intervention_sessions(ticket_id);
CREATE INDEX idx_intervention_sessions_status ON public.intervention_sessions(status);

-- Create storage bucket for intervention photos
INSERT INTO storage.buckets (id, name, public) VALUES ('intervention-photos', 'intervention-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for intervention photos
CREATE POLICY "Anyone can view intervention photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'intervention-photos');

CREATE POLICY "Authenticated users can upload intervention photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'intervention-photos' AND auth.role() = 'authenticated');

CREATE POLICY "Users can update their own intervention photos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'intervention-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own intervention photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'intervention-photos' AND auth.uid()::text = (storage.foldername(name))[1]);