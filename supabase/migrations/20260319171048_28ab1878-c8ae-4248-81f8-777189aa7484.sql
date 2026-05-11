
-- Fix: per veicoli di proprietà, il costo/km ACI già include carburante e manutenzione.
-- Quindi NON sommare fuel_cost separatamente. Fuel_cost si aggiunge solo ai noleggi.

CREATE OR REPLACE FUNCTION auto_populate_intervention_costs()
RETURNS TRIGGER AS $$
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
  -- Rental vehicle vars
  v_is_rental BOOLEAN;
  v_monthly_rental_fee NUMERIC;
  v_rental_hourly_rate NUMERIC;
  v_usage_hours NUMERIC;
  v_rental_cost NUMERIC;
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
    v_is_rental := false;
    v_monthly_rental_fee := 0;
    IF v_vehicle_id IS NOT NULL THEN
      SELECT 
        COALESCE(cv.daily_cost, 0),
        COALESCE(cv.fuel_cost_per_liter, 0),
        COALESCE(cv.avg_consumption_km_per_liter, 0),
        COALESCE(cv.is_rental, false),
        COALESCE(cv.monthly_rental_fee, 0)
      INTO v_vehicle_daily_cost, v_vehicle_fuel_cost_per_liter, v_vehicle_avg_consumption, v_is_rental, v_monthly_rental_fee
      FROM company_vehicles cv WHERE cv.id = v_vehicle_id;
    END IF;

    v_travel_km := COALESCE(NEW.travel_km, 0);
    v_travel_time_minutes := COALESCE(NEW.travel_time_minutes, 0);

    -- Calculate fuel cost (used ONLY for rental vehicles, ACI already includes fuel for owned)
    v_fuel_liters := 0;
    v_fuel_cost := 0;
    IF v_travel_km > 0 AND v_vehicle_avg_consumption > 0 AND v_vehicle_fuel_cost_per_liter > 0 THEN
      v_fuel_liters := ROUND(v_travel_km / v_vehicle_avg_consumption, 2);
      v_fuel_cost := ROUND(v_fuel_liters * v_vehicle_fuel_cost_per_liter, 2);
    END IF;

    -- Calculate travel time cost (technician time)
    v_travel_time_cost := 0;
    IF v_travel_time_minutes > 0 AND v_hourly_rate > 0 THEN
      v_travel_time_cost := ROUND((v_travel_time_minutes / 60.0) * v_hourly_rate, 2);
    END IF;

    -- Calculate km cost using km_price_tiers (for client billing)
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

    -- Calculate rental vehicle cost based on HOURS
    v_rental_hourly_rate := 0;
    v_usage_hours := 0;
    v_rental_cost := 0;
    IF v_is_rental AND v_monthly_rental_fee > 0 THEN
      v_rental_hourly_rate := ROUND(v_monthly_rental_fee / 31.0 / 8.0, 4);
      v_usage_hours := ROUND(COALESCE(NEW.labor_hours, 0) + (v_travel_time_minutes / 60.0), 2);
      v_rental_cost := ROUND(v_rental_hourly_rate * v_usage_hours, 2);
    END IF;

    -- Total vehicle cost:
    -- Rental: hourly rental cost + fuel (canone non include carburante)
    -- Owned: ACI km cost already includes fuel + maintenance, so NO separate fuel_cost
    IF v_is_rental THEN
      v_total_vehicle_cost := v_rental_cost + v_fuel_cost;
    ELSE
      -- ACI cost/km includes fuel, maintenance, tires, depreciation
      -- So total = daily_cost (if any) + travel_time_cost (technician time on road)
      -- NO fuel_cost added separately
      v_total_vehicle_cost := v_vehicle_daily_cost + v_travel_time_cost;
    END IF;

    INSERT INTO intervention_costs (
      ticket_id, contract_id, company_id,
      technician_hourly_rate, regular_hours, overtime_hours, overtime_multiplier, travel_surcharge,
      vehicle_fixed_cost, vehicle_km, vehicle_km_rate, vehicle_forfait,
      fuel_cost, vehicle_daily_cost, travel_time_cost, vehicle_is_rental,
      vehicle_rental_hourly_rate, vehicle_usage_hours,
      equipment_cost, consumables_cost, spare_parts_cost,
      external_expenses, tolls_parking, other_costs, other_costs_notes,
      travel_time_minutes, created_by
    ) VALUES (
      NEW.id, NEW.contract_id, NEW.company_id,
      v_hourly_rate, COALESCE(NEW.labor_hours, 0), 0, 1.5, 0,
      0, v_travel_km, v_km_cost, 0,
      v_fuel_cost, v_vehicle_daily_cost, v_travel_time_cost, v_is_rental,
      v_rental_hourly_rate, v_usage_hours,
      0, 0, COALESCE(NEW.parts_cost, 0),
      0, 0, 0, NULL,
      v_travel_time_minutes, NEW.assigned_to
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Also update the generated column to NOT add fuel_cost for owned vehicles
ALTER TABLE intervention_costs DROP COLUMN total_vehicle_cost;
ALTER TABLE intervention_costs ADD COLUMN total_vehicle_cost NUMERIC GENERATED ALWAYS AS (
  CASE 
    WHEN vehicle_is_rental = true THEN 
      ROUND(COALESCE(vehicle_rental_hourly_rate, 0) * COALESCE(vehicle_usage_hours, 0), 2) + COALESCE(fuel_cost, 0)
    ELSE 
      -- ACI km cost includes fuel+maintenance, don't add fuel_cost separately
      COALESCE(vehicle_daily_cost, 0) + COALESCE(travel_time_cost, 0) + COALESCE(vehicle_forfait, 0)
  END
) STORED;
