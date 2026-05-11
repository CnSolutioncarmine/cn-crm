-- Tabella per posizioni tecnici
CREATE TABLE IF NOT EXISTS public.technician_locations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  accuracy DECIMAL(10, 2),
  heading DECIMAL(5, 2),
  speed DECIMAL(10, 2),
  last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  company_id UUID REFERENCES public.companies(id),
  UNIQUE(employee_id)
);

-- Tabella per messaggi ticket (chat)
CREATE TABLE IF NOT EXISTS public.ticket_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('employee', 'customer', 'system')),
  content TEXT NOT NULL,
  attachments JSONB DEFAULT '[]'::jsonb,
  is_internal BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabella per layout dashboard personalizzabili
CREATE TABLE IF NOT EXISTS public.dashboard_layouts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  layout_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, company_id)
);

-- Enable RLS on all tables
ALTER TABLE public.technician_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dashboard_layouts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for technician_locations
DROP POLICY IF EXISTS "Company members can view technician locations" ON public.technician_locations;
CREATE POLICY "Company members can view technician locations"
ON public.technician_locations FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

DROP POLICY IF EXISTS "Technicians can update their own location" ON public.technician_locations;
CREATE POLICY "Technicians can update their own location"
ON public.technician_locations FOR ALL
USING (employee_id IN (
  SELECT id FROM public.employees WHERE user_id = auth.uid()
));

-- RLS Policies for ticket_messages
DROP POLICY IF EXISTS "Users can view messages for accessible tickets" ON public.ticket_messages;
CREATE POLICY "Users can view messages for accessible tickets"
ON public.ticket_messages FOR SELECT
USING (ticket_id IN (
  SELECT id FROM public.tickets WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
));

DROP POLICY IF EXISTS "Users can insert messages for accessible tickets" ON public.ticket_messages;
CREATE POLICY "Users can insert messages for accessible tickets"
ON public.ticket_messages FOR INSERT
WITH CHECK (ticket_id IN (
  SELECT id FROM public.tickets WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
));

-- RLS Policies for dashboard_layouts
DROP POLICY IF EXISTS "Users can manage their own layouts" ON public.dashboard_layouts;
CREATE POLICY "Users can manage their own layouts"
ON public.dashboard_layouts FOR ALL
USING (auth.uid() = user_id);

-- Enable Realtime for ticket_messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.ticket_messages;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_technician_locations_company ON public.technician_locations(company_id);
CREATE INDEX IF NOT EXISTS idx_technician_locations_updated ON public.technician_locations(last_updated);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON public.ticket_messages(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_created ON public.ticket_messages(created_at);