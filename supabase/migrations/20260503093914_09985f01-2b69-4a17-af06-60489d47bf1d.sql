
CREATE TYPE public.parts_request_priority AS ENUM ('low', 'normal', 'urgent');
CREATE TYPE public.parts_request_status AS ENUM ('pending', 'approved', 'ordered', 'shipped', 'delivered', 'cancelled');

CREATE TABLE public.parts_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  part_code TEXT,
  part_description TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  priority public.parts_request_priority NOT NULL DEFAULT 'normal',
  status public.parts_request_status NOT NULL DEFAULT 'pending',
  shipping_address TEXT,
  technician_notes TEXT,
  warehouse_notes TEXT,
  requested_by UUID NOT NULL,
  approved_by UUID,
  shipped_by UUID,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  tracking_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_parts_requests_company ON public.parts_requests(company_id, status, created_at DESC);
CREATE INDEX idx_parts_requests_ticket ON public.parts_requests(ticket_id);
CREATE INDEX idx_parts_requests_requester ON public.parts_requests(requested_by, created_at DESC);

ALTER TABLE public.parts_requests ENABLE ROW LEVEL SECURITY;

-- SELECT: chiunque appartenga alla company
CREATE POLICY "parts_requests_select_company"
ON public.parts_requests FOR SELECT
TO authenticated
USING (public.user_belongs_to_company(company_id));

-- INSERT: tecnici/responsabili della company
CREATE POLICY "parts_requests_insert_company"
ON public.parts_requests FOR INSERT
TO authenticated
WITH CHECK (
  public.user_belongs_to_company(company_id)
  AND requested_by = auth.uid()
);

-- UPDATE: il richiedente può modificare le sue note se ancora pending,
-- responsabili tecnici/admin possono aggiornare stato + note magazzino
CREATE POLICY "parts_requests_update_company"
ON public.parts_requests FOR UPDATE
TO authenticated
USING (
  public.user_belongs_to_company(company_id)
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'responsabile_tecnico'::app_role)
    OR (requested_by = auth.uid() AND status = 'pending')
  )
);

-- DELETE: solo admin/responsabile tecnico
CREATE POLICY "parts_requests_delete_company"
ON public.parts_requests FOR DELETE
TO authenticated
USING (
  public.user_belongs_to_company(company_id)
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'responsabile_tecnico'::app_role)
  )
);

-- Trigger updated_at
CREATE TRIGGER trg_parts_requests_updated_at
BEFORE UPDATE ON public.parts_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
