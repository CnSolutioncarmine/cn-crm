
-- Trigger function: auto-populate intervention_costs when ticket is closed
CREATE OR REPLACE FUNCTION public.auto_populate_intervention_costs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hourly_rate NUMERIC;
  v_vehicle_km_rate NUMERIC;
  v_vehicle_fixed_cost NUMERIC;
BEGIN
  -- Only fire when status changes to 'chiuso' or 'risolto'
  IF (NEW.status IN ('chiuso', 'risolto')) AND (OLD.status IS DISTINCT FROM NEW.status) THEN
    
    -- Skip if intervention_costs already exists for this ticket
    IF EXISTS (SELECT 1 FROM intervention_costs WHERE ticket_id = NEW.id) THEN
      RETURN NEW;
    END IF;

    -- Get technician hourly rate
    SELECT COALESCE(e.hourly_cost, 0) INTO v_hourly_rate
    FROM employees e WHERE e.id = NEW.assigned_to;

    -- Get vehicle costs if assigned
    IF NEW.vehicle_id IS NOT NULL THEN
      SELECT COALESCE(cv.km_cost, 0), COALESCE(cv.fuel_cost_per_liter, 0)
      INTO v_vehicle_km_rate, v_vehicle_fixed_cost
      FROM company_vehicles cv WHERE cv.id = NEW.vehicle_id;
    ELSE
      v_vehicle_km_rate := 0;
      v_vehicle_fixed_cost := 0;
    END IF;

    -- Insert intervention_costs record with data from ticket
    INSERT INTO intervention_costs (
      ticket_id,
      contract_id,
      company_id,
      technician_hourly_rate,
      regular_hours,
      overtime_hours,
      travel_surcharge,
      vehicle_fixed_cost,
      vehicle_km,
      vehicle_km_rate,
      vehicle_forfait,
      spare_parts_cost,
      external_expenses,
      other_costs,
      other_costs_notes,
      created_by
    ) VALUES (
      NEW.id,
      NEW.contract_id,
      NEW.company_id,
      COALESCE(v_hourly_rate, 0),
      COALESCE(NEW.labor_hours, 0),
      0,
      0,
      v_vehicle_fixed_cost,
      COALESCE(NEW.travel_km, 0),
      v_vehicle_km_rate,
      COALESCE(NEW.forfait_amount, 0),
      COALESCE(NEW.parts_cost, 0),
      0,
      COALESCE(NEW.call_fee, 0),
      CASE WHEN NEW.call_fee > 0 THEN 'Diritto di chiamata' ELSE NULL END,
      NEW.assigned_to
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Create the trigger
DROP TRIGGER IF EXISTS trg_auto_populate_intervention_costs ON tickets;
CREATE TRIGGER trg_auto_populate_intervention_costs
  AFTER UPDATE ON tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_populate_intervention_costs();

-- Backfill: populate intervention_costs for already-closed tickets that have a contract
INSERT INTO intervention_costs (ticket_id, contract_id, company_id, technician_hourly_rate, regular_hours, vehicle_km, vehicle_km_rate, spare_parts_cost, other_costs, other_costs_notes, created_by)
SELECT 
  t.id,
  t.contract_id,
  t.company_id,
  COALESCE(e.hourly_cost, 0),
  COALESCE(t.labor_hours, 0),
  COALESCE(t.travel_km, 0),
  COALESCE(cv.km_cost, 0),
  COALESCE(t.parts_cost, 0),
  COALESCE(t.call_fee, 0),
  CASE WHEN t.call_fee > 0 THEN 'Diritto di chiamata' ELSE NULL END,
  t.assigned_to
FROM tickets t
LEFT JOIN employees e ON e.id = t.assigned_to
LEFT JOIN company_vehicles cv ON cv.id = t.vehicle_id
WHERE t.status IN ('chiuso', 'risolto')
  AND t.contract_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM intervention_costs ic WHERE ic.ticket_id = t.id);
