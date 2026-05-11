
-- Fix: remove travel_time_cost from total_vehicle_cost (it's now a separate technician cost)
ALTER TABLE intervention_costs DROP COLUMN total_vehicle_cost;
ALTER TABLE intervention_costs ADD COLUMN total_vehicle_cost NUMERIC GENERATED ALWAYS AS (
  CASE 
    WHEN vehicle_is_rental = true 
    THEN ROUND(vehicle_rental_hourly_rate * vehicle_usage_hours, 2) + fuel_cost
    ELSE COALESCE(vehicle_daily_cost, 0) + COALESCE(vehicle_forfait, 0)
  END
) STORED;

-- Fix: total_cost includes travel_time_cost exactly once as separate line
ALTER TABLE intervention_costs DROP COLUMN total_cost;
ALTER TABLE intervention_costs ADD COLUMN total_cost NUMERIC GENERATED ALWAYS AS (
  (regular_hours * technician_hourly_rate) + (overtime_hours * technician_hourly_rate * overtime_multiplier) + travel_surcharge
  + COALESCE(travel_time_cost, 0)
  + CASE 
      WHEN vehicle_is_rental = true 
      THEN ROUND(vehicle_rental_hourly_rate * vehicle_usage_hours, 2) + fuel_cost
      ELSE COALESCE(vehicle_daily_cost, 0) + COALESCE(vehicle_forfait, 0)
    END
  + equipment_cost + consumables_cost + spare_parts_cost
  + external_expenses + tolls_parking + other_costs
) STORED;
