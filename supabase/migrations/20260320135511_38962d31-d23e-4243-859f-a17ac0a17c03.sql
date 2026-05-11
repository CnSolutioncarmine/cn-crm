
-- Fix total_vehicle_cost: for rentals, add ACI km cost + rental hourly cost
-- For owned vehicles, keep existing logic but also add km cost
ALTER TABLE intervention_costs DROP COLUMN total_cost;
ALTER TABLE intervention_costs DROP COLUMN total_vehicle_cost;

-- Recreate total_vehicle_cost: rental = ACI/km + hourly rental quota; owned = daily + forfait + km cost
ALTER TABLE intervention_costs ADD COLUMN total_vehicle_cost NUMERIC GENERATED ALWAYS AS (
  CASE
    WHEN vehicle_is_rental = true THEN 
      ROUND(vehicle_km * vehicle_km_rate, 2) + ROUND(vehicle_rental_hourly_rate * vehicle_usage_hours, 2)
    ELSE 
      COALESCE(vehicle_daily_cost, 0) + COALESCE(vehicle_forfait, 0) + ROUND(vehicle_km * vehicle_km_rate, 2)
  END
) STORED;

-- Recreate total_cost with new vehicle formula
ALTER TABLE intervention_costs ADD COLUMN total_cost NUMERIC GENERATED ALWAYS AS (
  (regular_hours * technician_hourly_rate) 
  + (overtime_hours * technician_hourly_rate * overtime_multiplier) 
  + travel_surcharge 
  + COALESCE(travel_time_cost, 0)
  + (CASE
      WHEN vehicle_is_rental = true THEN 
        ROUND(vehicle_km * vehicle_km_rate, 2) + ROUND(vehicle_rental_hourly_rate * vehicle_usage_hours, 2)
      ELSE 
        COALESCE(vehicle_daily_cost, 0) + COALESCE(vehicle_forfait, 0) + ROUND(vehicle_km * vehicle_km_rate, 2)
    END)
  + equipment_cost + consumables_cost + spare_parts_cost 
  + external_expenses + tolls_parking + other_costs
) STORED;
