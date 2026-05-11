-- Create scheduled job for automatic SEO enhancement
-- Runs every 10 minutes to process pending products
SELECT cron.schedule(
  'seo-enhance-pending-products',
  '*/10 * * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/seo-enhance-product',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
    ),
    body := jsonb_build_object(
      'process_pending', true,
      'batch_size', 10
    )
  );
  $$
);