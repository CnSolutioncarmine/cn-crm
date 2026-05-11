
-- Update total_vehicle_cost generated column to include new cost components
ALTER TABLE intervention_costs DROP COLUMN total_vehicle_cost;
ALTER TABLE intervention_costs ADD COLUMN total_vehicle_cost NUMERIC GENERATED ALWAYS AS (
  vehicle_daily_cost + fuel_cost + travel_time_cost + vehicle_forfait
) STORED;
