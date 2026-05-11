
-- =============================================
-- FASE 4: Funzionalità Evolutive
-- =============================================

-- 1. Tabella ricambi/parti usate per ticket (strutturata, non JSON)
CREATE TABLE public.ticket_parts_used (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.intervention_sessions(id) ON DELETE SET NULL,
  company_id UUID REFERENCES public.companies(id),
  part_type TEXT NOT NULL DEFAULT 'spare_part', -- spare_part, consumable, toner, accessory
  part_name TEXT NOT NULL,
  part_code TEXT,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit_cost NUMERIC(10,2) DEFAULT 0,
  total_cost NUMERIC(10,2) GENERATED ALWAYS AS (quantity * unit_cost) STORED,
  is_billable BOOLEAN DEFAULT true,
  serial_number TEXT,
  notes TEXT,
  added_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabella spese viaggio strutturate per ticket
CREATE TABLE public.ticket_travel_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.intervention_sessions(id) ON DELETE SET NULL,
  company_id UUID REFERENCES public.companies(id),
  travel_type TEXT NOT NULL DEFAULT 'vehicle', -- vehicle, public_transport, taxi, other
  km NUMERIC(10,2) DEFAULT 0,
  km_rate NUMERIC(10,4) DEFAULT 0,
  toll_cost NUMERIC(10,2) DEFAULT 0,
  parking_cost NUMERIC(10,2) DEFAULT 0,
  other_cost NUMERIC(10,2) DEFAULT 0,
  total_cost NUMERIC(10,2) DEFAULT 0,
  departure_address TEXT,
  arrival_address TEXT,
  departure_time TIMESTAMPTZ,
  arrival_time TIMESTAMPTZ,
  travel_minutes INTEGER DEFAULT 0,
  vehicle_id UUID,
  notes TEXT,
  added_by UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. SLA pause fields on tickets
ALTER TABLE public.tickets 
  ADD COLUMN IF NOT EXISTS sla_paused_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sla_pause_reason TEXT,
  ADD COLUMN IF NOT EXISTS sla_total_paused_minutes INTEGER DEFAULT 0;

-- 4. Attachment category on ticket_attachments
ALTER TABLE public.ticket_attachments
  ADD COLUMN IF NOT EXISTS attachment_category TEXT DEFAULT 'general'; 
  -- general, ddt, report, signed_doc, counter_photo, serial_photo, contract_doc

-- 5. Enhanced checklist templates with required fields
ALTER TABLE public.checklist_templates
  ADD COLUMN IF NOT EXISTS required_photos BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS required_counters BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS required_serial BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS required_signature BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS checklist_group TEXT DEFAULT 'pre_intervention';
  -- pre_intervention, during_intervention, post_intervention, closing

-- 6. RLS for ticket_parts_used
ALTER TABLE public.ticket_parts_used ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage ticket_parts_used"
  ON public.ticket_parts_used
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 7. RLS for ticket_travel_entries
ALTER TABLE public.ticket_travel_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage ticket_travel_entries"
  ON public.ticket_travel_entries
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 8. Indexes
CREATE INDEX idx_ticket_parts_ticket ON public.ticket_parts_used(ticket_id);
CREATE INDEX idx_ticket_parts_session ON public.ticket_parts_used(session_id);
CREATE INDEX idx_ticket_travel_ticket ON public.ticket_travel_entries(ticket_id);
CREATE INDEX idx_ticket_travel_session ON public.ticket_travel_entries(session_id);
CREATE INDEX idx_tickets_sla_paused ON public.tickets(sla_paused_at) WHERE sla_paused_at IS NOT NULL;

-- 9. RPC: Pause SLA on a ticket
CREATE OR REPLACE FUNCTION public.pause_ticket_sla(
  p_ticket_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE tickets
  SET sla_paused_at = now(),
      sla_pause_reason = p_reason,
      updated_at = now()
  WHERE id = p_ticket_id
    AND sla_paused_at IS NULL
    AND status NOT IN ('closed', 'resolved', 'cancelled');
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket not found, already paused, or in final status';
  END IF;
END;
$$;

-- 10. RPC: Resume SLA on a ticket
CREATE OR REPLACE FUNCTION public.resume_ticket_sla(
  p_ticket_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_paused_at TIMESTAMPTZ;
  v_paused_minutes INTEGER;
BEGIN
  SELECT sla_paused_at INTO v_paused_at
  FROM tickets WHERE id = p_ticket_id;
  
  IF v_paused_at IS NULL THEN
    RAISE EXCEPTION 'SLA is not currently paused for this ticket';
  END IF;
  
  v_paused_minutes := EXTRACT(EPOCH FROM (now() - v_paused_at)) / 60;
  
  UPDATE tickets
  SET sla_paused_at = NULL,
      sla_pause_reason = NULL,
      sla_total_paused_minutes = COALESCE(sla_total_paused_minutes, 0) + v_paused_minutes,
      -- Shift SLA deadlines by paused duration
      sla_response_due_at = CASE 
        WHEN sla_response_met_at IS NULL AND sla_response_due_at IS NOT NULL 
        THEN sla_response_due_at + (v_paused_minutes || ' minutes')::interval
        ELSE sla_response_due_at END,
      sla_due_at = CASE
        WHEN sla_due_at IS NOT NULL
        THEN sla_due_at + (v_paused_minutes || ' minutes')::interval
        ELSE sla_due_at END,
      updated_at = now()
  WHERE id = p_ticket_id;
END;
$$;

-- 11. RPC: Generate LOGs from contract_service_planning
CREATE OR REPLACE FUNCTION public.generate_logs_from_planning(
  p_contract_id UUID,
  p_month INTEGER,
  p_year INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_planning RECORD;
  v_contract RECORD;
  v_log_id UUID;
  v_activity_id UUID;
  v_ticket_number TEXT;
  v_activity_number TEXT;
  v_count INTEGER := 0;
  v_results JSONB := '[]'::jsonb;
BEGIN
  -- Get contract info
  SELECT c.*, cl.id as client_id_val, cl.company_name as client_name
  INTO v_contract
  FROM contracts c
  JOIN clients cl ON cl.id = c.client_id
  WHERE c.id = p_contract_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contract not found';
  END IF;
  
  -- Find pending planning entries for the given month/year
  FOR v_planning IN
    SELECT csp.*, m.serial_number, m.brand, m.model,
           m.installation_address, m.installation_city
    FROM contract_service_planning csp
    LEFT JOIN machines m ON m.id = csp.machine_id
    WHERE csp.contract_id = p_contract_id
      AND csp.planned_month = p_month
      AND csp.planned_year = p_year
      AND csp.execution_status = 'pending'
      AND csp.linked_ticket_id IS NULL
  LOOP
    -- Generate ticket number
    v_ticket_number := 'TKT-' || p_year || '-' || lpad((nextval('ticket_number_seq'))::text, 5, '0');
    
    -- Create LOG
    INSERT INTO tickets (
      ticket_number, subject, description, status, priority,
      ticket_category, ticket_type, intervention_type,
      client_id, company_id, machine_id, contract_id,
      client_location_id, channel, activity_origin,
      scheduled_date
    ) VALUES (
      v_ticket_number,
      'Manutenzione programmata - ' || COALESCE(v_planning.brand, '') || ' ' || COALESCE(v_planning.model, ''),
      'Manutenzione programmata da contratto ' || v_contract.contract_number || ' per ' || to_char(make_date(p_year, p_month, 1), 'MM/YYYY'),
      'open', 'medium',
      'log', 'manutenzione', 'manutenzione',
      v_contract.client_id_val, v_contract.company_id, v_planning.machine_id, p_contract_id,
      NULL, 'system', 'manual',
      COALESCE(v_planning.planned_date, make_date(p_year, p_month, 1))
    )
    RETURNING id INTO v_log_id;
    
    -- Create initial activity
    v_activity_number := 'ATT-' || p_year || '-' || lpad((nextval('ticket_number_seq'))::text, 5, '0');
    
    INSERT INTO tickets (
      ticket_number, subject, description, status, priority,
      ticket_category, ticket_type, intervention_type,
      client_id, company_id, machine_id, contract_id,
      parent_ticket_id, channel, activity_origin
    ) VALUES (
      v_activity_number,
      'Attività #1 - Manutenzione programmata',
      'Attività iniziale per manutenzione programmata',
      'open', 'medium',
      'attivita', 'manutenzione', 'manutenzione',
      v_contract.client_id_val, v_contract.company_id, v_planning.machine_id, p_contract_id,
      v_log_id, 'system', 'auto_on_log_creation'
    )
    RETURNING id INTO v_activity_id;
    
    -- Link planning entry to the LOG
    UPDATE contract_service_planning
    SET linked_ticket_id = v_log_id,
        execution_status = 'scheduled'
    WHERE id = v_planning.id;
    
    v_count := v_count + 1;
    v_results := v_results || jsonb_build_object(
      'log_id', v_log_id,
      'activity_id', v_activity_id,
      'planning_id', v_planning.id,
      'ticket_number', v_ticket_number
    );
  END LOOP;
  
  RETURN jsonb_build_object('generated', v_count, 'logs', v_results);
END;
$$;

-- 12. RPC: Get complete machine history (unified timeline)
CREATE OR REPLACE FUNCTION public.get_machine_full_history(
  p_machine_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  WITH ticket_history AS (
    SELECT 
      t.id,
      t.ticket_number,
      t.subject,
      t.status,
      t.ticket_category,
      t.intervention_type,
      t.created_at,
      t.closed_at,
      t.resolved_at,
      t.priority,
      t.resolution_type,
      t.resolution_notes,
      e.first_name || ' ' || e.last_name as technician_name
    FROM tickets t
    LEFT JOIN employees e ON e.id = t.assigned_to
    WHERE t.machine_id = p_machine_id
      AND t.deleted_at IS NULL
      AND t.ticket_category = 'log'
    ORDER BY t.created_at DESC
  ),
  session_history AS (
    SELECT
      s.id,
      s.ticket_id,
      s.started_at,
      s.ended_at,
      s.work_duration_minutes,
      s.travel_duration_minutes,
      s.travel_distance_km,
      s.notes,
      e.first_name || ' ' || e.last_name as technician_name
    FROM intervention_sessions s
    JOIN employees e ON e.id = s.employee_id
    JOIN tickets t ON t.id = s.ticket_id
    WHERE t.machine_id = p_machine_id
    ORDER BY s.started_at DESC
  ),
  cost_summary AS (
    SELECT
      ic.ticket_id,
      ic.total_cost,
      ic.total_technician_cost,
      ic.total_vehicle_cost,
      ic.total_equipment_cost
    FROM intervention_costs ic
    JOIN tickets t ON t.id = ic.ticket_id
    WHERE t.machine_id = p_machine_id
  ),
  parts_history AS (
    SELECT
      tp.ticket_id,
      jsonb_agg(jsonb_build_object(
        'name', tp.part_name,
        'code', tp.part_code,
        'quantity', tp.quantity,
        'cost', tp.total_cost,
        'type', tp.part_type
      )) as parts
    FROM ticket_parts_used tp
    JOIN tickets t ON t.id = tp.ticket_id
    WHERE t.machine_id = p_machine_id
    GROUP BY tp.ticket_id
  ),
  counter_history AS (
    SELECT
      mr.machine_id,
      jsonb_agg(jsonb_build_object(
        'date', mr.reading_date,
        'mono', mr.mono_count,
        'color', mr.color_count,
        'source', mr.source
      ) ORDER BY mr.reading_date DESC) as readings
    FROM meter_readings mr
    WHERE mr.machine_id = p_machine_id
    GROUP BY mr.machine_id
  )
  SELECT jsonb_build_object(
    'tickets', COALESCE((SELECT jsonb_agg(row_to_json(th)) FROM ticket_history th), '[]'::jsonb),
    'sessions', COALESCE((SELECT jsonb_agg(row_to_json(sh)) FROM session_history sh), '[]'::jsonb),
    'costs', COALESCE((SELECT jsonb_agg(row_to_json(cs)) FROM cost_summary cs), '[]'::jsonb),
    'parts', COALESCE((SELECT jsonb_agg(row_to_json(ph)) FROM parts_history ph), '[]'::jsonb),
    'counters', COALESCE((SELECT jsonb_agg(ch.readings) FROM counter_history ch), '[]'::jsonb),
    'total_interventions', (SELECT count(*) FROM ticket_history),
    'total_cost', COALESCE((SELECT sum(total_cost) FROM cost_summary), 0),
    'total_parts_cost', COALESCE(
      (SELECT sum(tp.total_cost) FROM ticket_parts_used tp JOIN tickets t ON t.id = tp.ticket_id WHERE t.machine_id = p_machine_id), 0
    )
  ) INTO v_result;
  
  RETURN v_result;
END;
$$;
