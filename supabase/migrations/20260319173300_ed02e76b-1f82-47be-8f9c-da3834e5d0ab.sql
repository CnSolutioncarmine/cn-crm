
-- Include travel_time_cost in total_cost generated column
ALTER TABLE intervention_costs DROP COLUMN total_cost;
ALTER TABLE intervention_costs ADD COLUMN total_cost NUMERIC GENERATED ALWAYS AS (
  (regular_hours * technician_hourly_rate) + (overtime_hours * technician_hourly_rate * overtime_multiplier) + travel_surcharge
  + CASE 
      WHEN vehicle_is_rental = true 
      THEN ROUND(vehicle_rental_hourly_rate * vehicle_usage_hours, 2) + fuel_cost
      ELSE COALESCE(vehicle_daily_cost, 0) + COALESCE(travel_time_cost, 0) + COALESCE(vehicle_forfait, 0)
    END
  + equipment_cost + consumables_cost + spare_parts_cost
  + external_expenses + tolls_parking + other_costs
  + COALESCE(travel_time_cost, 0)
) STORED;
