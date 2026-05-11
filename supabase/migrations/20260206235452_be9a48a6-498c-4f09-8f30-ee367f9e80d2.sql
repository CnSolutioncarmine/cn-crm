-- Create function to disable batch cron job when sync completes
CREATE OR REPLACE FUNCTION public.disable_batch_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM cron.unschedule('ftp-sync-images-batch');
EXCEPTION WHEN OTHERS THEN
  -- Job might not exist, that's ok
  NULL;
END;
$$;