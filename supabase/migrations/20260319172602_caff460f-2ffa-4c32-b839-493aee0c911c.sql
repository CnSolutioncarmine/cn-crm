
-- 1. Update generated column: for rentals, combine ACI km cost + rental hourly cost
ALTER TABLE intervention_costs DROP COLUMN total_vehicle_cost;
ALTER TABLE intervention_costs ADD COLUMN total_vehicle_cost NUMERIC GENERATED ALWAYS AS (
  CASE
    WHEN vehicle_is_rental = true THEN
      ROUND(
        COALESCE(vehicle_km, 0) * COALESCE(vehicle_km_rate, 0) +
        COALESCE(vehicle_rental_hourly_rate, 0) * COALESCE(vehicle_usage_hours, 0),
      2)
    ELSE
      COALESCE(vehicle_daily_cost, 0) + COALESCE(travel_time_cost, 0) + COALESCE(vehicle_forfait, 0)
  END
) STORED;

-- 2. Update trigger to also lookup ACI km_cost for rental vehicles
CREATE OR REPLACE FUNCTION public.auto_populate_intervention_costs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
  v_km_cost NUMERIC;
  v_tier RECORD;
  v_remaining_km NUMERIC;
  v_km_in_tier NUMERIC;
  v_is_rental BOOLEAN;
  v_monthly_rental_fee NUMERIC;
  v_rental_hourly_rate NUMERIC;
  v_usage_hours NUMERIC;
  v_aci_km_cost NUMERIC;
  v_vehicle_brand TEXT;
  v_vehicle_model TEXT;
  v_vehicle_fuel_type TEXT;
BEGIN
  IF (NEW.status IN ('chiuso', 'risolto')) AND (OLD.status IS DISTINCT FROM NEW.status) THEN
    
    IF EXISTS (SELECT 1 FROM intervention_costs WHERE ticket_id = NEW.id) THEN
      RETURN NEW;
    END IF;

    SELECT COALESCE(e.hourly_cost, 0) INTO v_hourly_rate
    FROM employees e WHERE e.id = NEW.assigned_to;

    v_vehicle_id := NEW.vehicle_id;
    IF v_vehicle_id IS NULL AND NEW.assigned_to IS NOT NULL THEN
      SELECT cv.id INTO v_vehicle_id
      FROM company_vehicles cv WHERE cv.assigned_employee_id = NEW.assigned_to LIMIT 1;
    END IF;

    v_vehicle_daily_cost := 0;
    v_vehicle_fuel_cost_per_liter := 0;
    v_vehicle_avg_consumption := 0;
    v_is_rental := false;
    v_monthly_rental_fee := 0;
    v_vehicle_brand := NULL;
    v_vehicle_model := NULL;
    v_vehicle_fuel_type := NULL;
    IF v_vehicle_id IS NOT NULL THEN
      SELECT 
        COALESCE(cv.daily_cost, 0),
        COALESCE(cv.fuel_cost_per_liter, 0),
        COALESCE(cv.avg_consumption_km_per_liter, 0),
        COALESCE(cv.is_rental, false),
        COALESCE(cv.monthly_rental_fee, 0),
        cv.brand,
        cv.model,
        cv.fuel_type
      INTO v_vehicle_daily_cost, v_vehicle_fuel_cost_per_liter, v_vehicle_avg_consumption, 
           v_is_rental, v_monthly_rental_fee, v_vehicle_brand, v_vehicle_model, v_vehicle_fuel_type
      FROM company_vehicles cv WHERE cv.id = v_vehicle_id;
    END IF;

    v_travel_km := COALESCE(NEW.travel_km, 0);
    v_travel_time_minutes := COALESCE(NEW.travel_time_minutes, 0);

    -- Fuel cost for reference only (not summed into total)
    v_fuel_liters := 0;
    v_fuel_cost := 0;
    IF v_travel_km > 0 AND v_vehicle_avg_consumption > 0 AND v_vehicle_fuel_cost_per_liter > 0 THEN
      v_fuel_liters := ROUND(v_travel_km / v_vehicle_avg_consumption, 2);
      v_fuel_cost := ROUND(v_fuel_liters * v_vehicle_fuel_cost_per_liter, 2);
    END IF;

    v_travel_time_cost := 0;
    IF v_travel_time_minutes > 0 AND v_hourly_rate > 0 THEN
      v_travel_time_cost := ROUND((v_travel_time_minutes / 60.0) * v_hourly_rate, 2);
    END IF;

    -- ACI km cost lookup (used for BOTH owned and rental vehicles)
    v_aci_km_cost := 0;
    IF v_travel_km > 0 AND v_vehicle_brand IS NOT NULL AND v_vehicle_model IS NOT NULL THEN
      SELECT COALESCE(akc.cost_per_km, 0) INTO v_aci_km_cost
      FROM aci_km_costs akc
      WHERE LOWER(akc.brand) = LOWER(v_vehicle_brand)
        AND LOWER(akc.model) = LOWER(v_vehicle_model)
        AND (akc.fuel_type IS NULL OR v_vehicle_fuel_type IS NULL OR LOWER(akc.fuel_type) = LOWER(v_vehicle_fuel_type))
      ORDER BY akc.year_from DESC NULLS LAST
      LIMIT 1;
    END IF;

    -- km_cost: use ACI if found, otherwise use tiered pricing
    v_km_cost := 0;
    IF v_aci_km_cost > 0 THEN
      v_km_cost := ROUND(v_aci_km_cost, 4);
    ELSIF v_travel_km > 0 THEN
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
      -- For tiered pricing, convert total to per-km rate
      IF v_travel_km > 0 AND v_km_cost > 0 THEN
        v_km_cost := ROUND(v_km_cost / v_travel_km, 4);
      END IF;
    END IF;

    -- Rental hourly cost
    v_rental_hourly_rate := 0;
    v_usage_hours := 0;
    IF v_is_rental AND v_monthly_rental_fee > 0 THEN
      v_rental_hourly_rate := ROUND(v_monthly_rental_fee / 31.0 / 8.0, 4);
      v_usage_hours := ROUND(COALESCE(NEW.labor_hours, 0) + (v_travel_time_minutes / 60.0), 2);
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
$function$;
