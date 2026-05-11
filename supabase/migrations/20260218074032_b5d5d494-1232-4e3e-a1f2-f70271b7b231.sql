
CREATE OR REPLACE FUNCTION public.delete_audit_logs_batch(
  p_table_name TEXT,
  p_batch_size INTEGER DEFAULT 10000
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
SET statement_timeout = '120s'
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.audit_logs
  WHERE ctid IN (
    SELECT ctid FROM public.audit_logs
    WHERE table_name = p_table_name
    LIMIT p_batch_size
  );
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;
