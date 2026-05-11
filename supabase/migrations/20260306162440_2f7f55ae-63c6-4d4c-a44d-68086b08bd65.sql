
-- Commission activity log table
CREATE TABLE public.commission_activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id UUID NOT NULL REFERENCES public.sales_commissions(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  action TEXT NOT NULL,
  actor_id UUID,
  actor_email TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_commission_activity_log_commission ON public.commission_activity_log(commission_id);
CREATE INDEX idx_commission_activity_log_company ON public.commission_activity_log(company_id);

-- RLS
ALTER TABLE public.commission_activity_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view activity logs for their company"
ON public.commission_activity_log FOR SELECT TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert activity logs for their company"
ON public.commission_activity_log FOR INSERT TO authenticated
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

-- Enable realtime for commission_attachments
ALTER PUBLICATION supabase_realtime ADD TABLE public.commission_attachments;

-- Trigger to auto-log commission creation and updates
CREATE OR REPLACE FUNCTION public.log_commission_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id UUID;
  v_user_email TEXT;
BEGIN
  v_user_id := auth.uid();
  SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO commission_activity_log (commission_id, company_id, action, actor_id, actor_email, metadata)
    VALUES (NEW.id, NEW.company_id, 'created', v_user_id, v_user_email, jsonb_build_object('status', NEW.status));
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      INSERT INTO commission_activity_log (commission_id, company_id, action, actor_id, actor_email, metadata)
      VALUES (NEW.id, NEW.company_id, 'status_changed', v_user_id, v_user_email,
        jsonb_build_object('from_status', OLD.status, 'to_status', NEW.status));
    END IF;
    IF OLD.signature_data IS DISTINCT FROM NEW.signature_data AND NEW.signature_data IS NOT NULL THEN
      INSERT INTO commission_activity_log (commission_id, company_id, action, actor_id, actor_email, metadata)
      VALUES (NEW.id, NEW.company_id, 'signed', v_user_id, v_user_email,
        jsonb_build_object('signer_name', NEW.signer_name));
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_commission_activity
AFTER INSERT OR UPDATE ON public.sales_commissions
FOR EACH ROW EXECUTE FUNCTION public.log_commission_activity();

-- Trigger to log attachment uploads
CREATE OR REPLACE FUNCTION public.log_commission_attachment_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_company_id UUID;
BEGIN
  SELECT company_id INTO v_company_id FROM sales_commissions WHERE id = NEW.commission_id;
  
  INSERT INTO commission_activity_log (commission_id, company_id, action, metadata)
  VALUES (NEW.commission_id, v_company_id, 'document_uploaded',
    jsonb_build_object('file_name', NEW.file_name, 'category', NEW.category));
  
  -- Also insert a notification for the agent
  INSERT INTO notifications (company_id, type, title, message, reference_type, reference_id)
  VALUES (v_company_id, 'document_uploaded',
    'Documento caricato — ' || NEW.file_name,
    'Un nuovo documento (' || NEW.category || ') è stato caricato per la commissione.',
    'commission',
    NEW.commission_id);
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_commission_attachment_activity
AFTER INSERT ON public.commission_attachments
FOR EACH ROW EXECUTE FUNCTION public.log_commission_attachment_activity();
