
-- Drop and recreate total_vehicle_cost as generated column with rental logic
-- For rental: rental_hourly_rate * usage_hours + fuel_cost
-- For owned: vehicle_daily_cost + fuel_cost + travel_time_cost + vehicle_forfait
ALTER TABLE intervention_costs DROP COLUMN total_vehicle_cost;

ALTER TABLE intervention_costs ADD COLUMN total_vehicle_cost NUMERIC GENERATED ALWAYS AS (
  CASE 
    WHEN vehicle_is_rental = true 
    THEN ROUND(vehicle_rental_hourly_rate * vehicle_usage_hours, 2) + fuel_cost
    ELSE vehicle_daily_cost + fuel_cost + travel_time_cost + vehicle_forfait
  END
) STORED;
