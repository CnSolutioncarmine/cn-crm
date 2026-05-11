
UPDATE public.sla_policies
SET working_days = ARRAY[1,2,3,4,5]
WHERE working_days IS NULL OR array_length(working_days, 1) IS NULL;

CREATE OR REPLACE FUNCTION public.add_business_minutes(
  p_start TIMESTAMPTZ,
  p_minutes INTEGER,
  p_business_start TIME,
  p_business_end TIME,
  p_working_days INTEGER[]
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_cursor TIMESTAMPTZ := p_start;
  v_remaining INTEGER := p_minutes;
  v_minutes_in_day INTEGER;
  v_dow INTEGER;
  v_day_start TIMESTAMPTZ;
  v_day_end TIMESTAMPTZ;
BEGIN
  IF p_minutes IS NULL OR p_minutes <= 0 THEN RETURN p_start; END IF;
  IF (p_business_end - p_business_start) <= INTERVAL '0' THEN
    RETURN p_start + (p_minutes || ' minutes')::INTERVAL;
  END IF;

  LOOP
    v_dow := EXTRACT(ISODOW FROM v_cursor)::INTEGER;
    v_day_start := date_trunc('day', v_cursor) + p_business_start;
    v_day_end   := date_trunc('day', v_cursor) + p_business_end;

    IF v_dow = ANY(p_working_days) THEN
      IF v_cursor < v_day_start THEN v_cursor := v_day_start; END IF;
      IF v_cursor < v_day_end THEN
        v_minutes_in_day := EXTRACT(EPOCH FROM (v_day_end - v_cursor))::INTEGER / 60;
        IF v_remaining <= v_minutes_in_day THEN
          RETURN v_cursor + (v_remaining || ' minutes')::INTERVAL;
        ELSE
          v_remaining := v_remaining - v_minutes_in_day;
          v_cursor := date_trunc('day', v_cursor) + INTERVAL '1 day' + p_business_start;
          CONTINUE;
        END IF;
      END IF;
    END IF;
    v_cursor := date_trunc('day', v_cursor) + INTERVAL '1 day' + p_business_start;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.calculate_ticket_sla_dates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_policy sla_policies%ROWTYPE;
  v_response_minutes INTEGER;
  v_resolution_minutes INTEGER;
  v_working_days INTEGER[];
BEGIN
  SELECT * INTO v_policy
  FROM sla_policies
  WHERE id = COALESCE(NEW.sla_policy_id, (
    SELECT id FROM sla_policies WHERE company_id = NEW.company_id AND is_default = true LIMIT 1
  ));

  IF v_policy.id IS NOT NULL THEN
    CASE NEW.priority
      WHEN 'bassa' THEN v_response_minutes := v_policy.response_time_low; v_resolution_minutes := v_policy.resolution_time_low;
      WHEN 'normale' THEN v_response_minutes := v_policy.response_time_normal; v_resolution_minutes := v_policy.resolution_time_normal;
      WHEN 'alta' THEN v_response_minutes := v_policy.response_time_high; v_resolution_minutes := v_policy.resolution_time_high;
      WHEN 'fermo_macchina' THEN v_response_minutes := v_policy.response_time_critical; v_resolution_minutes := v_policy.resolution_time_critical;
      ELSE v_response_minutes := v_policy.response_time_normal; v_resolution_minutes := v_policy.resolution_time_normal;
    END CASE;

    v_working_days := COALESCE(v_policy.working_days, ARRAY[1,2,3,4,5]);

    IF COALESCE(v_policy.business_hours_only, false)
       AND v_policy.business_start IS NOT NULL AND v_policy.business_end IS NOT NULL THEN
      NEW.sla_response_due_at := public.add_business_minutes(NEW.created_at, v_response_minutes, v_policy.business_start, v_policy.business_end, v_working_days);
      NEW.sla_due_at := public.add_business_minutes(NEW.created_at, v_resolution_minutes, v_policy.business_start, v_policy.business_end, v_working_days);
    ELSE
      NEW.sla_response_due_at := NEW.created_at + (v_response_minutes || ' minutes')::INTERVAL;
      NEW.sla_due_at := NEW.created_at + (v_resolution_minutes || ' minutes')::INTERVAL;
    END IF;

    NEW.sla_policy_id := v_policy.id;
  END IF;

  RETURN NEW;
END;
$function$;

DO $$
DECLARE
  r RECORD;
  v_policy sla_policies%ROWTYPE;
  v_response_minutes INTEGER;
  v_resolution_minutes INTEGER;
  v_working_days INTEGER[];
  v_resp TIMESTAMPTZ;
  v_res  TIMESTAMPTZ;
BEGIN
  FOR r IN
    SELECT id, company_id, sla_policy_id, priority, created_at
    FROM public.tickets
    WHERE status::text NOT IN ('chiuso','risolto')
  LOOP
    SELECT * INTO v_policy FROM sla_policies
    WHERE id = COALESCE(r.sla_policy_id, (
      SELECT id FROM sla_policies WHERE company_id = r.company_id AND is_default = true LIMIT 1
    ));
    IF v_policy.id IS NULL THEN CONTINUE; END IF;

    CASE r.priority
      WHEN 'bassa' THEN v_response_minutes := v_policy.response_time_low; v_resolution_minutes := v_policy.resolution_time_low;
      WHEN 'alta' THEN v_response_minutes := v_policy.response_time_high; v_resolution_minutes := v_policy.resolution_time_high;
      WHEN 'fermo_macchina' THEN v_response_minutes := v_policy.response_time_critical; v_resolution_minutes := v_policy.resolution_time_critical;
      ELSE v_response_minutes := v_policy.response_time_normal; v_resolution_minutes := v_policy.resolution_time_normal;
    END CASE;

    v_working_days := COALESCE(v_policy.working_days, ARRAY[1,2,3,4,5]);

    IF COALESCE(v_policy.business_hours_only, false)
       AND v_policy.business_start IS NOT NULL AND v_policy.business_end IS NOT NULL THEN
      v_resp := public.add_business_minutes(r.created_at, v_response_minutes, v_policy.business_start, v_policy.business_end, v_working_days);
      v_res  := public.add_business_minutes(r.created_at, v_resolution_minutes, v_policy.business_start, v_policy.business_end, v_working_days);
    ELSE
      v_resp := r.created_at + (v_response_minutes || ' minutes')::INTERVAL;
      v_res  := r.created_at + (v_resolution_minutes || ' minutes')::INTERVAL;
    END IF;

    UPDATE public.tickets
    SET sla_response_due_at = v_resp,
        sla_due_at = v_res,
        sla_policy_id = v_policy.id,
        sla_response_breached = CASE WHEN sla_response_met_at IS NULL AND v_resp < now() THEN true ELSE false END
    WHERE id = r.id;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.mark_ticket_first_response(p_ticket_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.tickets
  SET sla_response_met_at = now()
  WHERE id = p_ticket_id AND sla_response_met_at IS NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_ticket_first_response(uuid) TO authenticated;
