-- Storico cambi IP delle macchine MIF
CREATE TABLE public.mps_device_ip_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID,
  machine_id UUID,
  mps_device_id TEXT NOT NULL,
  serial_number TEXT,
  ip_address TEXT NOT NULL,
  previous_ip TEXT,
  mac_address TEXT,
  host_name TEXT,
  detected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  source TEXT DEFAULT 'mps_cache',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_mps_ip_history_device ON public.mps_device_ip_history(mps_device_id, detected_at DESC);
CREATE INDEX idx_mps_ip_history_machine ON public.mps_device_ip_history(machine_id, detected_at DESC);
CREATE INDEX idx_mps_ip_history_serial ON public.mps_device_ip_history(serial_number, detected_at DESC);
CREATE INDEX idx_mps_ip_history_company ON public.mps_device_ip_history(company_id, detected_at DESC);

ALTER TABLE public.mps_device_ip_history ENABLE ROW LEVEL SECURITY;

-- Lettura: utenti autenticati della stessa company
CREATE POLICY "Users can view IP history of their company"
ON public.mps_device_ip_history
FOR SELECT
TO authenticated
USING (
  company_id IS NULL OR company_id IN (
    SELECT company_id FROM public.profiles WHERE id = auth.uid()
  )
);

-- Insert: service role / sistema
CREATE POLICY "System can insert IP history"
ON public.mps_device_ip_history
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Trigger: registra cambi IP da mps_device_cache
CREATE OR REPLACE FUNCTION public.track_mps_ip_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Solo se l'IP è valorizzato e cambiato (o nuovo record)
  IF NEW.ip_address IS NOT NULL AND NEW.ip_address <> '' AND
     (TG_OP = 'INSERT' OR OLD.ip_address IS DISTINCT FROM NEW.ip_address)
  THEN
    INSERT INTO public.mps_device_ip_history (
      company_id, machine_id, mps_device_id, serial_number,
      ip_address, previous_ip, mac_address, host_name, source
    ) VALUES (
      NEW.company_id, NEW.machine_id, NEW.mps_device_id, NEW.serial_number,
      NEW.ip_address,
      CASE WHEN TG_OP = 'UPDATE' THEN OLD.ip_address ELSE NULL END,
      NEW.mac_address, NEW.host_name, 'mps_cache'
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_mps_device_cache_ip_change
AFTER INSERT OR UPDATE OF ip_address ON public.mps_device_cache
FOR EACH ROW
EXECUTE FUNCTION public.track_mps_ip_change();

-- Backfill: snapshot IP correnti
INSERT INTO public.mps_device_ip_history (
  company_id, machine_id, mps_device_id, serial_number,
  ip_address, mac_address, host_name, source, detected_at
)
SELECT 
  company_id, machine_id, mps_device_id, serial_number,
  ip_address, mac_address, host_name, 'backfill', COALESCE(last_update, now())
FROM public.mps_device_cache
WHERE ip_address IS NOT NULL AND ip_address <> '';