-- Create RPC to unschedule the assets sync cron
CREATE OR REPLACE FUNCTION public.unschedule_assets_sync_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM cron.unschedule('ftp-sync-assets-batch');
EXCEPTION WHEN OTHERS THEN
  -- Job may not exist, ignore error
  NULL;
END;
$$;