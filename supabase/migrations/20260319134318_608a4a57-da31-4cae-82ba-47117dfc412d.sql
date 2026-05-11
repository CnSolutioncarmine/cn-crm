
-- Add travel_time_minutes to intervention_costs
ALTER TABLE intervention_costs ADD COLUMN IF NOT EXISTS travel_time_minutes NUMERIC DEFAULT 0;

-- Update trigger to use employee's assigned vehicle and km price tiers
CREATE OR REPLACE FUNCTION public.auto_populate_intervention_costs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hourly_rate NUMERIC;
  v_vehicle_id UUID;
  v_vehicle_km_rate NUMERIC;
  v_vehicle_fixed_cost NUMERIC;
  v_km_cost NUMERIC;
  v_travel_km NUMERIC;
  v_tier RECORD;
  v_remaining_km NUMERIC;
  v_km_in_tier NUMERIC;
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

    -- Resolve vehicle: ticket's vehicle_id, or employee's assigned vehicle
    v_vehicle_id := NEW.vehicle_id;
    IF v_vehicle_id IS NULL AND NEW.assigned_to IS NOT NULL THEN
      SELECT cv.id INTO v_vehicle_id
      FROM company_vehicles cv WHERE cv.assigned_employee_id = NEW.assigned_to LIMIT 1;
    END IF;

    -- Get vehicle costs
    v_vehicle_km_rate := 0;
    v_vehicle_fixed_cost := 0;
    IF v_vehicle_id IS NOT NULL THEN
      SELECT COALESCE(cv.km_cost, 0), COALESCE(cv.fuel_cost_per_liter, 0)
      INTO v_vehicle_km_rate, v_vehicle_fixed_cost
      FROM company_vehicles cv WHERE cv.id = v_vehicle_id;
    END IF;

    -- Calculate km cost using km_price_tiers if vehicle has no km_cost
    v_travel_km := COALESCE(NEW.travel_km, 0);
    v_km_cost := 0;
    
    IF v_vehicle_km_rate = 0 AND v_travel_km > 0 THEN
      -- Use km price tiers (round trip = travel_km already represents total)
      v_remaining_km := v_travel_km;
      FOR v_tier IN 
        SELECT from_km, to_km, price_per_km, fixed_price 
        FROM km_price_tiers 
        WHERE company_id = NEW.company_id
        ORDER BY position ASC
      LOOP
        IF v_remaining_km <= 0 THEN EXIT; END IF;
        
        v_km_in_tier := LEAST(v_remaining_km, COALESCE(v_tier.to_km, 999999) - v_tier.from_km + 1);
        
        IF v_km_in_tier > 0 AND v_travel_km >= v_tier.from_km THEN
          IF v_tier.fixed_price IS NOT NULL THEN
            v_km_cost := v_km_cost + v_tier.fixed_price;
          ELSE
            v_km_cost := v_km_cost + (v_km_in_tier * v_tier.price_per_km);
          END IF;
          v_remaining_km := v_remaining_km - v_km_in_tier;
        END IF;
      END LOOP;
    ELSE
      v_km_cost := v_travel_km * v_vehicle_km_rate;
    END IF;

    -- Insert intervention_costs record
    INSERT INTO intervention_costs (
      ticket_id, contract_id, company_id,
      technician_hourly_rate, regular_hours, overtime_hours, travel_surcharge,
      vehicle_fixed_cost, vehicle_km, vehicle_km_rate, vehicle_forfait,
      spare_parts_cost, external_expenses, other_costs, other_costs_notes,
      travel_time_minutes, created_by
    ) VALUES (
      NEW.id, NEW.contract_id, NEW.company_id,
      COALESCE(v_hourly_rate, 0),
      COALESCE(NEW.labor_hours, 0),
      0, 0,
      v_vehicle_fixed_cost,
      v_travel_km,
      CASE WHEN v_vehicle_km_rate > 0 THEN v_vehicle_km_rate ELSE 0 END,
      v_km_cost, -- store calculated km cost in vehicle_forfait
      COALESCE(NEW.parts_cost, 0),
      0,
      COALESCE(NEW.call_fee, 0),
      CASE WHEN NEW.call_fee > 0 THEN 'Diritto di chiamata' ELSE NULL END,
      COALESCE(NEW.travel_time_minutes, 0),
      NEW.assigned_to
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Recreate trigger
DROP TRIGGER IF EXISTS trg_auto_populate_intervention_costs ON tickets;
CREATE TRIGGER trg_auto_populate_intervention_costs
  AFTER UPDATE ON tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_populate_intervention_costs();
