
-- Add ticket_id to agent_supply_deliveries
ALTER TABLE public.agent_supply_deliveries
ADD COLUMN ticket_id uuid REFERENCES public.tickets(id) ON DELETE SET NULL;

CREATE INDEX idx_agent_supply_deliveries_ticket_id ON public.agent_supply_deliveries(ticket_id);

-- Trigger: when a delivery is INSERT → auto-create a ticket
CREATE OR REPLACE FUNCTION public.auto_create_delivery_ticket()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket_id uuid;
  v_ticket_number text;
  v_next_num integer;
  v_year text := extract(year from now())::text;
  v_subject text;
  v_client_id uuid;
  v_machine_id uuid;
BEGIN
  -- Build subject
  v_subject := 'Consegna ' || COALESCE(NEW.supply_type, 'materiale') || 
    CASE WHEN NEW.supply_name IS NOT NULL THEN ' - ' || NEW.supply_name ELSE '' END ||
    CASE WHEN NEW.serial_number IS NOT NULL THEN ' (S/N: ' || NEW.serial_number || ')' ELSE '' END;

  -- Try to find client and machine from mps_device_id
  IF NEW.mps_device_id IS NOT NULL THEN
    SELECT m.id, m.client_id INTO v_machine_id, v_client_id
    FROM machines m
    WHERE m.serial_number = (
      SELECT d.serial_number FROM mps_device_cache d WHERE d.id::text = NEW.mps_device_id LIMIT 1
    )
    AND (m.company_id = NEW.company_id OR NEW.company_id IS NULL)
    LIMIT 1;
  END IF;

  -- Generate ticket number
  SELECT COALESCE(MAX(
    CASE WHEN ticket_number ~ ('^L\d+/' || v_year || '$')
      THEN substring(ticket_number from 2 for length(ticket_number) - length(v_year) - 2)::integer
      ELSE 0 END
  ), 0) + 1 INTO v_next_num
  FROM tickets
  WHERE ticket_number LIKE '%/' || v_year;

  v_ticket_number := 'L' || lpad(v_next_num::text, 5, '0') || '/' || v_year;

  -- Create ticket
  INSERT INTO tickets (
    id, ticket_number, company_id, client_id, machine_id,
    ticket_type, priority, status, subject, description,
    intervention_type, created_by, scheduled_date,
    ticket_category
  ) VALUES (
    gen_random_uuid(), v_ticket_number, NEW.company_id, v_client_id, v_machine_id,
    'richiesta_materiale', 'medium', 'aperto',
    v_subject,
    'Consegna automatica generata dal sistema MPS.' || chr(10) ||
    'Tipo: ' || COALESCE(NEW.delivery_type, 'anticipo') || chr(10) ||
    'Quantità: ' || NEW.quantity || chr(10) ||
    COALESCE('Note: ' || NEW.notes, ''),
    'on_site', NEW.created_by, NEW.scheduled_date,
    'consegna_toner'
  )
  RETURNING id INTO v_ticket_id;

  -- Link back
  NEW.ticket_id := v_ticket_id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_create_delivery_ticket
BEFORE INSERT ON public.agent_supply_deliveries
FOR EACH ROW
EXECUTE FUNCTION public.auto_create_delivery_ticket();

-- Trigger: when linked ticket is closed/resolved → update delivery
CREATE OR REPLACE FUNCTION public.auto_update_delivery_on_ticket_close()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only fire when status changes to risolto or chiuso
  IF (NEW.status IN ('risolto', 'chiuso')) AND (OLD.status NOT IN ('risolto', 'chiuso')) THEN
    UPDATE agent_supply_deliveries
    SET status = 'delivered',
        delivered_date = CURRENT_DATE,
        toner_installed = true,
        installed_at = now(),
        updated_at = now()
    WHERE ticket_id = NEW.id
      AND status != 'delivered';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_update_delivery_on_ticket_close
AFTER UPDATE ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.auto_update_delivery_on_ticket_close();
