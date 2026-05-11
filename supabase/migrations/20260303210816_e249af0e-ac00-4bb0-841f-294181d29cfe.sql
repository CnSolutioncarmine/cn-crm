
-- Create service ratings table for post-intervention feedback
CREATE TABLE public.service_ratings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  customer_user_id UUID REFERENCES public.customer_users(id),
  company_id UUID REFERENCES public.companies(id),
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  response_time_rating INTEGER CHECK (response_time_rating >= 1 AND response_time_rating <= 5),
  technician_rating INTEGER CHECK (technician_rating >= 1 AND technician_rating <= 5),
  resolution_rating INTEGER CHECK (resolution_rating >= 1 AND resolution_rating <= 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(ticket_id)
);

-- Enable RLS
ALTER TABLE public.service_ratings ENABLE ROW LEVEL SECURITY;

-- Customers can insert ratings for their own tickets
CREATE POLICY "Customers can create ratings for their tickets"
ON public.service_ratings
FOR INSERT
TO authenticated
WITH CHECK (
  client_id = public.get_customer_client_id(auth.uid())
);

-- Customers can view their own ratings
CREATE POLICY "Customers can view their ratings"
ON public.service_ratings
FOR SELECT
TO authenticated
USING (
  client_id = public.get_customer_client_id(auth.uid())
  OR public.is_admin(auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.company_memberships cm
    WHERE cm.user_id = auth.uid() AND cm.company_id = service_ratings.company_id
  )
);

-- Customers can update their own ratings
CREATE POLICY "Customers can update their ratings"
ON public.service_ratings
FOR UPDATE
TO authenticated
USING (
  client_id = public.get_customer_client_id(auth.uid())
);
