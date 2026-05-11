import { useMemo } from 'react';
import { Vehicle } from '@/hooks/useVehicles';
import { VerizonVehicleEnriched } from '@/hooks/useVerizonConnect';

export interface VehicleFuelCostData {
  vehicleId: string;
  licensePlate: string;
  /** Odometer from Verizon in km */
  verizonOdometerKm: number | null;
  /** CRM stored km */
  crmKm: number | null;
  /** Delta km (verizon - crm) */
  deltaKm: number | null;
  /** Engine minutes from Verizon */
  engineMinutes: number | null;
  /** Idle minutes from Verizon */
  idleMinutes: number | null;
  /** Estimated fuel cost based on km_cost or consumption */
  estimatedFuelCost: number | null;
  /** Cost per km from vehicle config */
  costPerKm: number | null;
  /** Average consumption km/L */
  avgConsumption: number | null;
  /** Fuel cost per liter */
  fuelCostPerLiter: number | null;
  /** Daily distance from DeltaDistance */
  dailyDistanceKm: number | null;
}

interface VerizonMappingForCost {
  vehicle_id: string | null;
  verizon_vehicle_number: string;
}

/**
 * Calculate fuel costs for vehicles using Verizon telemetry data.
 * Combines CRM vehicle data with real-time Verizon odometer/engine data.
 */
export function useVehicleFuelCosts(
  vehicles: Vehicle[] | undefined,
  enrichedLocations: VerizonVehicleEnriched[] | undefined,
  mappings: VerizonMappingForCost[] | undefined,
): VehicleFuelCostData[] {
  return useMemo(() => {
    if (!vehicles || !mappings) return [];

    return vehicles.map(vehicle => {
      const mapping = mappings.find(m => m.vehicle_id === vehicle.id);
      const verizonData = mapping
        ? enrichedLocations?.find(l => l.VehicleNumber === mapping.verizon_vehicle_number)
        : null;

      const verizonOdometerKm = verizonData?.CurrentOdometer ?? null;
      const crmKm = vehicle.current_km ?? null;
      const deltaKm = verizonOdometerKm != null && crmKm != null
        ? Math.max(0, verizonOdometerKm - crmKm)
        : null;

      // Calculate estimated fuel cost
      let estimatedFuelCost: number | null = null;
      const dailyDistanceKm = verizonData?.DeltaDistance ?? null;

      if (deltaKm != null && deltaKm > 0) {
        if (vehicle.km_cost) {
          // Direct km cost
          estimatedFuelCost = deltaKm * vehicle.km_cost;
        } else if (vehicle.avg_consumption_km_per_liter && vehicle.fuel_cost_per_liter) {
          // Calculate from consumption: liters = km / (km/L), cost = liters * €/L
          const liters = deltaKm / vehicle.avg_consumption_km_per_liter;
          estimatedFuelCost = liters * vehicle.fuel_cost_per_liter;
        }
      }

      return {
        vehicleId: vehicle.id,
        licensePlate: vehicle.license_plate,
        verizonOdometerKm,
        crmKm,
        deltaKm,
        engineMinutes: verizonData?.EngineMinutes ?? null,
        idleMinutes: verizonData?.IdleTime ?? null,
        estimatedFuelCost,
        costPerKm: vehicle.km_cost,
        avgConsumption: vehicle.avg_consumption_km_per_liter,
        fuelCostPerLiter: vehicle.fuel_cost_per_liter,
        dailyDistanceKm,
      };
    }).filter(v => v.verizonOdometerKm != null || v.dailyDistanceKm != null);
  }, [vehicles, enrichedLocations, mappings]);
}
