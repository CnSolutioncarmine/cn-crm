
SELECT cron.schedule(
  'agent-health-check-5min',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/agent-health-check',
    headers := '{"Content-Type":"application/json","apikey":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
