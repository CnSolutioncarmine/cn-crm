
-- Create a function to trigger MPS sync via pg_net
CREATE OR REPLACE FUNCTION public.trigger_mps_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM net.http_post(
    url := 'https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/mps-sync-cache',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM'
    ),
    body := '{"action": "sync"}'::jsonb
  );
END;
$$;

-- Create a table to track scheduled syncs
CREATE TABLE IF NOT EXISTS public.mps_sync_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  last_sync_at timestamptz,
  next_sync_at timestamptz,
  is_running boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.mps_sync_schedule ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read schedule
CREATE POLICY "Authenticated users can read sync schedule"
  ON public.mps_sync_schedule
  FOR SELECT
  TO authenticated
  USING (true);

-- Insert initial schedule record
INSERT INTO public.mps_sync_schedule (next_sync_at) 
VALUES (now() + interval '30 minutes')
ON CONFLICT DO NOTHING;
