
-- Create ticket_notes table
CREATE TABLE public.ticket_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  note_text TEXT NOT NULL,
  note_code VARCHAR(50),
  is_internal BOOLEAN NOT NULL DEFAULT true,
  show_on_open BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ticket_notes ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view notes of their company"
ON public.ticket_notes FOR SELECT
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can create notes for their company"
ON public.ticket_notes FOR INSERT
TO authenticated
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id) AND auth.uid() = user_id);

CREATE POLICY "Users can delete their own notes"
ON public.ticket_notes FOR DELETE
TO authenticated
USING (auth.uid() = user_id AND public.user_belongs_to_company(auth.uid(), company_id));

-- Index for fast lookup
CREATE INDEX idx_ticket_notes_ticket_id ON public.ticket_notes(ticket_id);
CREATE INDEX idx_ticket_notes_company_id ON public.ticket_notes(company_id);
