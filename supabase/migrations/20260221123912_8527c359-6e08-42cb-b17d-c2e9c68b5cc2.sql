
-- Add DELETE policy for ticket_sales_leads (only own leads in 'nuova' status)
CREATE POLICY "Users can delete their own new leads"
  ON public.ticket_sales_leads FOR DELETE
  USING (
    public.user_belongs_to_company(auth.uid(), company_id)
    AND created_by = auth.uid()
    AND status = 'nuova'
  );

-- Create notification trigger for new sales leads
CREATE OR REPLACE FUNCTION public.notify_new_sales_lead()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (
    company_id,
    type,
    title,
    message,
    reference_type,
    reference_id
  ) VALUES (
    NEW.company_id,
    'system',
    'Nuova segnalazione commerciale',
    'Il tecnico ha segnalato: ' || NEW.title || ' (' || NEW.lead_type || ', urgenza: ' || NEW.urgency || ')',
    'sales_lead',
    NEW.id
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_notify_new_sales_lead
  AFTER INSERT ON public.ticket_sales_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_new_sales_lead();
