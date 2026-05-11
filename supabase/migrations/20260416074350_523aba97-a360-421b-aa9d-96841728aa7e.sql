-- Set the existing SLA policy as default
UPDATE public.sla_policies 
SET is_default = true 
WHERE id = '7840b6ac-420e-4338-8f13-a2e5346bda1f';

-- Backfill SLA dates for existing open tickets that don't have them
UPDATE public.tickets t
SET 
  sla_policy_id = '7840b6ac-420e-4338-8f13-a2e5346bda1f',
  sla_response_due_at = t.created_at + (
    CASE t.priority
      WHEN 'bassa' THEN sp.response_time_low
      WHEN 'normale' THEN sp.response_time_normal
      WHEN 'alta' THEN sp.response_time_high
      WHEN 'fermo_macchina' THEN sp.response_time_critical
      ELSE sp.response_time_normal
    END || ' minutes'
  )::INTERVAL,
  sla_due_at = t.created_at + (
    CASE t.priority
      WHEN 'bassa' THEN sp.resolution_time_low
      WHEN 'normale' THEN sp.resolution_time_normal
      WHEN 'alta' THEN sp.resolution_time_high
      WHEN 'fermo_macchina' THEN sp.resolution_time_critical
      ELSE sp.resolution_time_normal
    END || ' minutes'
  )::INTERVAL
FROM public.sla_policies sp
WHERE sp.id = '7840b6ac-420e-4338-8f13-a2e5346bda1f'
  AND t.company_id = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa'
  AND t.sla_due_at IS NULL
  AND t.status NOT IN ('chiuso', 'risolto');