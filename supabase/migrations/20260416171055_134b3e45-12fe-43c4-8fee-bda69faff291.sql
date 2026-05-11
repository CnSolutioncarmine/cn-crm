ALTER TABLE public.agent_readings_history 
  ADD COLUMN IF NOT EXISTS toner_black_2 integer;

ALTER TABLE public.mps_device_cache 
  ADD COLUMN IF NOT EXISTS toner_black_2 integer;

COMMENT ON COLUMN public.agent_readings_history.toner_black_2 IS 'Secondo inchiostro nero per Epson WF-C17590 Series (5 cartucce: 2 BK + C + M + Y + waste)';
COMMENT ON COLUMN public.mps_device_cache.toner_black_2 IS 'Secondo inchiostro nero per Epson WF-C17590 Series (5 cartucce: 2 BK + C + M + Y + waste)';