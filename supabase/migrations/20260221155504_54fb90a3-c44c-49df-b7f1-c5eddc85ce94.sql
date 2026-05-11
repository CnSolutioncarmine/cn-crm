
-- First drop the old FK constraint
ALTER TABLE public.signature_activity_log 
  DROP CONSTRAINT IF EXISTS signature_activity_log_signature_id_fkey;

-- Delete records that don't exist in ticket_report_signatures
DELETE FROM public.signature_activity_log 
WHERE signature_id NOT IN (SELECT id FROM public.ticket_report_signatures);

-- Re-add FK pointing to correct table
ALTER TABLE public.signature_activity_log 
  ADD CONSTRAINT signature_activity_log_signature_id_fkey 
  FOREIGN KEY (signature_id) REFERENCES public.ticket_report_signatures(id) ON DELETE CASCADE;
