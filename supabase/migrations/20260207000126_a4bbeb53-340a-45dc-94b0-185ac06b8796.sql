-- Create helper function to schedule sync jobs
CREATE OR REPLACE FUNCTION public.schedule_sync_job(
  job_name TEXT,
  cron_schedule TEXT,
  sync_type TEXT
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- First try to unschedule if exists
  BEGIN
    PERFORM cron.unschedule(job_name);
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  
  -- Schedule the new job using dynamic SQL
  EXECUTE format(
    'SELECT cron.schedule(%L, %L, %L)',
    job_name,
    cron_schedule,
    format(
      'SELECT net.http_post(url := ''https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/ftp-sync-products'', headers := ''{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM"}''::jsonb, body := ''{"sync_type": "%s"}''::jsonb) AS request_id;',
      sync_type
    )
  );
END;
$$;