
-- Funzione per disabilitare il cron job batch quando la sincronizzazione è completa
CREATE OR REPLACE FUNCTION public.disable_batch_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Disabilita il job di sincronizzazione batch immagini
  PERFORM cron.unschedule('ftp-sync-images-batch');
EXCEPTION
  WHEN OTHERS THEN
    -- Job non trovato o già disabilitato
    RAISE NOTICE 'Batch cron job already disabled or not found';
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.disable_batch_cron() TO authenticated, anon, service_role;
