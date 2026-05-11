-- Create ticket_replies table for customer and staff replies
CREATE TABLE public.ticket_replies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_from_customer BOOLEAN NOT NULL DEFAULT true,
  sender_name TEXT,
  sender_user_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create ticket_attachments table
CREATE TABLE public.ticket_attachments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  reply_id UUID REFERENCES public.ticket_replies(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  uploaded_by_customer BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ticket_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_attachments ENABLE ROW LEVEL SECURITY;

-- Policies for ticket_replies
-- Customers can view replies for their tickets
CREATE POLICY "Customers can view replies for their tickets"
ON public.ticket_replies FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.tickets t
    JOIN public.customer_users cu ON cu.client_id = t.client_id
    WHERE t.id = ticket_replies.ticket_id
    AND cu.user_id = auth.uid()
  )
);

-- Customers can insert replies for their tickets
CREATE POLICY "Customers can insert replies for their tickets"
ON public.ticket_replies FOR INSERT
WITH CHECK (
  is_from_customer = true AND
  EXISTS (
    SELECT 1 FROM public.tickets t
    JOIN public.customer_users cu ON cu.client_id = t.client_id
    WHERE t.id = ticket_replies.ticket_id
    AND cu.user_id = auth.uid()
  )
);

-- Company admins can manage all replies
CREATE POLICY "Company admins can manage ticket replies"
ON public.ticket_replies FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.tickets t
    JOIN public.company_memberships cm ON cm.company_id = t.company_id
    WHERE t.id = ticket_replies.ticket_id
    AND cm.user_id = auth.uid()
  )
);

-- Policies for ticket_attachments
-- Customers can view attachments for their tickets
CREATE POLICY "Customers can view attachments for their tickets"
ON public.ticket_attachments FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.tickets t
    JOIN public.customer_users cu ON cu.client_id = t.client_id
    WHERE t.id = ticket_attachments.ticket_id
    AND cu.user_id = auth.uid()
  )
);

-- Customers can insert attachments for their tickets
CREATE POLICY "Customers can insert attachments for their tickets"
ON public.ticket_attachments FOR INSERT
WITH CHECK (
  uploaded_by_customer = true AND
  EXISTS (
    SELECT 1 FROM public.tickets t
    JOIN public.customer_users cu ON cu.client_id = t.client_id
    WHERE t.id = ticket_attachments.ticket_id
    AND cu.user_id = auth.uid()
  )
);

-- Company admins can manage all attachments
CREATE POLICY "Company admins can manage ticket attachments"
ON public.ticket_attachments FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.tickets t
    JOIN public.company_memberships cm ON cm.company_id = t.company_id
    WHERE t.id = ticket_attachments.ticket_id
    AND cm.user_id = auth.uid()
  )
);

-- Create storage bucket for ticket attachments
INSERT INTO storage.buckets (id, name, public) VALUES ('ticket-attachments', 'ticket-attachments', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for ticket attachments
CREATE POLICY "Anyone can view ticket attachments"
ON storage.objects FOR SELECT
USING (bucket_id = 'ticket-attachments');

CREATE POLICY "Authenticated users can upload ticket attachments"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'ticket-attachments' AND auth.role() = 'authenticated');

-- Update policy for tickets to allow customers to update status
CREATE POLICY "Customers can update their ticket status"
ON public.tickets FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.customer_users cu 
    WHERE cu.client_id = tickets.client_id 
    AND cu.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.customer_users cu 
    WHERE cu.client_id = tickets.client_id 
    AND cu.user_id = auth.uid()
  )
);