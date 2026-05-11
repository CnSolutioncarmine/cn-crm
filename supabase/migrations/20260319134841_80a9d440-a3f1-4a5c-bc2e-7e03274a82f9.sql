
-- Add daily_cost to company_vehicles
ALTER TABLE company_vehicles ADD COLUMN IF NOT EXISTS daily_cost NUMERIC DEFAULT 0;

-- Add fuel-related columns to intervention_costs for transparency
ALTER TABLE intervention_costs ADD COLUMN IF NOT EXISTS vehicle_daily_cost NUMERIC DEFAULT 0;
ALTER TABLE intervention_costs ADD COLUMN IF NOT EXISTS fuel_cost NUMERIC DEFAULT 0;
ALTER TABLE intervention_costs ADD COLUMN IF NOT EXISTS fuel_liters NUMERIC DEFAULT 0;
ALTER TABLE intervention_costs ADD COLUMN IF NOT EXISTS travel_time_cost NUMERIC DEFAULT 0;

-- Update trigger to calculate: daily_cost + fuel (km / consumption * price_per_liter) + travel_time (hours * hourly_rate)
CREATE OR REPLACE FUNCTION public.auto_populate_intervention_costs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hourly_rate NUMERIC;
  v_vehicle_id UUID;
  v_vehicle_daily_cost NUMERIC;
  v_vehicle_fuel_cost_per_liter NUMERIC;
  v_vehicle_avg_consumption NUMERIC;
  v_fuel_liters NUMERIC;
  v_fuel_cost NUMERIC;
  v_travel_km NUMERIC;
  v_travel_time_minutes NUMERIC;
  v_travel_time_cost NUMERIC;
  v_total_vehicle_cost NUMERIC;
  v_km_cost NUMERIC;
  v_tier RECORD;
  v_remaining_km NUMERIC;
  v_km_in_tier NUMERIC;
BEGIN
  IF (NEW.status IN ('chiuso', 'risolto')) AND (OLD.status IS DISTINCT FROM NEW.status) THEN
    
    IF EXISTS (SELECT 1 FROM intervention_costs WHERE ticket_id = NEW.id) THEN
      RETURN NEW;
    END IF;

    -- Get technician hourly rate
    SELECT COALESCE(e.hourly_cost, 0) INTO v_hourly_rate
    FROM employees e WHERE e.id = NEW.assigned_to;

    -- Resolve vehicle
    v_vehicle_id := NEW.vehicle_id;
    IF v_vehicle_id IS NULL AND NEW.assigned_to IS NOT NULL THEN
      SELECT cv.id INTO v_vehicle_id
      FROM company_vehicles cv WHERE cv.assigned_employee_id = NEW.assigned_to LIMIT 1;
    END IF;

    -- Get vehicle details
    v_vehicle_daily_cost := 0;
    v_vehicle_fuel_cost_per_liter := 0;
    v_vehicle_avg_consumption := 0;
    IF v_vehicle_id IS NOT NULL THEN
      SELECT 
        COALESCE(cv.daily_cost, 0),
        COALESCE(cv.fuel_cost_per_liter, 0),
        COALESCE(cv.avg_consumption_km_per_liter, 0)
      INTO v_vehicle_daily_cost, v_vehicle_fuel_cost_per_liter, v_vehicle_avg_consumption
      FROM company_vehicles cv WHERE cv.id = v_vehicle_id;
    END IF;

    v_travel_km := COALESCE(NEW.travel_km, 0);
    v_travel_time_minutes := COALESCE(NEW.travel_time_minutes, 0);

    -- Calculate fuel cost: liters = km / avg_consumption, cost = liters * price_per_liter
    v_fuel_liters := 0;
    v_fuel_cost := 0;
    IF v_travel_km > 0 AND v_vehicle_avg_consumption > 0 AND v_vehicle_fuel_cost_per_liter > 0 THEN
      v_fuel_liters := ROUND(v_travel_km / v_vehicle_avg_consumption, 2);
      v_fuel_cost := ROUND(v_fuel_liters * v_vehicle_fuel_cost_per_liter, 2);
    END IF;

    -- Calculate travel time cost: (minutes / 60) * hourly_rate
    v_travel_time_cost := 0;
    IF v_travel_time_minutes > 0 AND v_hourly_rate > 0 THEN
      v_travel_time_cost := ROUND((v_travel_time_minutes / 60.0) * v_hourly_rate, 2);
    END IF;

    -- Calculate km cost using km_price_tiers (for client billing, separate from fuel)
    v_km_cost := 0;
    IF v_travel_km > 0 THEN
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
    END IF;

    -- Total vehicle cost = daily_cost + fuel_cost + travel_time_cost
    v_total_vehicle_cost := v_vehicle_daily_cost + v_fuel_cost + v_travel_time_cost;

    INSERT INTO intervention_costs (
      ticket_id, contract_id, company_id,
      technician_hourly_rate, regular_hours, overtime_hours, travel_surcharge,
      vehicle_fixed_cost, vehicle_daily_cost, vehicle_km, vehicle_km_rate, vehicle_forfait,
      fuel_cost, fuel_liters, travel_time_minutes, travel_time_cost,
      spare_parts_cost, external_expenses, other_costs, other_costs_notes,
      created_by
    ) VALUES (
      NEW.id, NEW.contract_id, NEW.company_id,
      COALESCE(v_hourly_rate, 0),
      COALESCE(NEW.labor_hours, 0),
      0, 0,
      0, -- vehicle_fixed_cost legacy
      v_vehicle_daily_cost,
      v_travel_km,
      0, -- vehicle_km_rate legacy
      v_km_cost, -- km cost from tiers (for billing)
      v_fuel_cost,
      v_fuel_liters,
      v_travel_time_minutes,
      v_travel_time_cost,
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

DROP TRIGGER IF EXISTS trg_auto_populate_intervention_costs ON tickets;
CREATE TRIGGER trg_auto_populate_intervention_costs
  AFTER UPDATE ON tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_populate_intervention_costs();
