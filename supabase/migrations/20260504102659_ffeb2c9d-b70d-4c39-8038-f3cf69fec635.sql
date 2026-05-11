-- Override "forza addebito" sui ticket coperti da contratto
ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS force_billable_override boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS force_billable_reason text,
  ADD COLUMN IF NOT EXISTS force_billable_at timestamptz,
  ADD COLUMN IF NOT EXISTS force_billable_by uuid;

COMMENT ON COLUMN public.tickets.force_billable_override IS
  'Quando true, il ticket viene addebitato anche se è coperto da contratto/carnet. Override manuale del responsabile.';
COMMENT ON COLUMN public.tickets.force_billable_reason IS
  'Motivazione obbligatoria per l''override di addebito su intervento a contratto.';