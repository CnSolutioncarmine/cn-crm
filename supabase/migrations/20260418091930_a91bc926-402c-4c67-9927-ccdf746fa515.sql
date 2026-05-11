ALTER TABLE public.agent_alerts
  ADD COLUMN IF NOT EXISTS mute_below_percent smallint,
  ADD COLUMN IF NOT EXISTS mute_reason text;

COMMENT ON COLUMN public.agent_alerts.mute_below_percent IS 'Se valorizzato, l''alert resta muto finché il livello consumabile non scende sotto questa soglia (0-100).';
COMMENT ON COLUMN public.agent_alerts.mute_reason IS 'Motivazione opzionale del mute (audit).';