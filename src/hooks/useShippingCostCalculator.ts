import { useMemo } from "react";
import { useCalculatorSettings, CalculatorCostSettings } from "./useCalculatorSettings";

export interface ShippingCostBreakdown {
  costPerShipment: number;
  annualCost: number;
  totalContractCost: number;
  deliveryTimeMinutes?: number;
}

export interface TechnicianBreakdown {
  laborCost: number;        // Costo orario tecnico
  travelCost: number;       // Costo km
  totalTimeMinutes: number; // Tempo totale in minuti
  travelTimeMinutes: number; // Tempo viaggio
}

export interface ShippingCostComparison {
  courier: ShippingCostBreakdown;
  technician: ShippingCostBreakdown & {
    breakdown: TechnicianBreakdown;
  };
  recommended: "courier" | "technician";
  savings: number;           // Risparmio totale contratto scegliendo il metodo consigliato
  annualSavings: number;     // Risparmio annuale
  breakEvenDistanceKm: number; // Distanza oltre la quale conviene corriere
  isMapboxTime?: boolean;    // True se il tempo è calcolato da Mapbox
}

/**
 * Calcola il costo reale del tecnico per una singola consegna
 */
function calculateTechnicianCost(
  distanceKm: number,
  costSettings: CalculatorCostSettings
): { costPerShipment: number; breakdown: TechnicianBreakdown } {
  const technicianHourlyCost = costSettings.technicianRAL / costSettings.technicianHoursPerYear;
  
  // Tempo viaggio (andata + ritorno) in minuti
  const travelTimeMinutes = (distanceKm * 2) / costSettings.technicianAverageSpeed * 60;
  
  // Tempo totale = viaggio + consegna effettiva
  const totalTimeMinutes = travelTimeMinutes + costSettings.technicianMinDeliveryTime;
  
  // Costo lavoro = tempo totale × costo orario
  const laborCost = (totalTimeMinutes / 60) * technicianHourlyCost;
  
  // Costo viaggio = distanza × 2 × costo/km
  const travelCost = distanceKm * 2 * costSettings.technicianCostPerKm;
  
  const costPerShipment = laborCost + travelCost;
  
  return {
    costPerShipment,
    breakdown: {
      laborCost,
      travelCost,
      totalTimeMinutes,
      travelTimeMinutes,
    }
  };
}

/**
 * Calcola la distanza di break-even (dove corriere = tecnico)
 */
function calculateBreakEvenDistance(costSettings: CalculatorCostSettings): number {
  const courierCost = costSettings.shippingCostCourier;
  const technicianHourlyCost = costSettings.technicianRAL / costSettings.technicianHoursPerYear;
  
  // Costo minimo del tecnico (tempo consegna senza viaggio)
  const minLaborCost = (costSettings.technicianMinDeliveryTime / 60) * technicianHourlyCost;
  
  // Formula: courierCost = minLaborCost + travelTimeCost + travelKmCost
  // courierCost = minLaborCost + (2*d / avgSpeed * 60) * hourlyCost/60 + 2*d * costPerKm
  // courierCost - minLaborCost = 2*d * (1/avgSpeed * hourlyCost + costPerKm)
  // d = (courierCost - minLaborCost) / (2 * (hourlyCost/avgSpeed + costPerKm))
  
  const travelCostPerKm = (technicianHourlyCost / costSettings.technicianAverageSpeed) + costSettings.technicianCostPerKm;
  
  if (travelCostPerKm <= 0) return 0;
  
  const breakEven = (courierCost - minLaborCost) / (2 * travelCostPerKm);
  
  return Math.max(0, breakEven);
}

export function useShippingCostCalculator(
  distanceKm: number,
  shippingsPerYear: number,
  durationMonths: number,
  mapboxTravelMinutes?: number | null  // Optional: use Mapbox travel time instead of calculated
): ShippingCostComparison {
  const { costSettings } = useCalculatorSettings();
  
  return useMemo(() => {
    const totalYears = durationMonths / 12;
    const totalShipments = shippingsPerYear * totalYears;
    
    // Calcolo costo corriere
    const courierCostPerShipment = costSettings.shippingCostCourier;
    const courierAnnualCost = courierCostPerShipment * shippingsPerYear;
    const courierTotalCost = courierCostPerShipment * totalShipments;
    
    // Calcolo costo tecnico
    // Se abbiamo il tempo di viaggio da Mapbox, usiamo quello invece del calcolo basato su velocità media
    const technicianResult = calculateTechnicianCost(distanceKm, costSettings);
    
    // Override con tempo Mapbox se disponibile
    let effectiveTechnicianCost = technicianResult.costPerShipment;
    let effectiveTravelTimeMinutes = technicianResult.breakdown.travelTimeMinutes;
    let effectiveTotalTimeMinutes = technicianResult.breakdown.totalTimeMinutes;
    let effectiveLaborCost = technicianResult.breakdown.laborCost;
    
    if (mapboxTravelMinutes != null && mapboxTravelMinutes > 0) {
      // Ricalcola usando il tempo reale da Mapbox (andata + ritorno)
      const mapboxRoundTripMinutes = mapboxTravelMinutes * 2;
      effectiveTravelTimeMinutes = mapboxRoundTripMinutes;
      effectiveTotalTimeMinutes = mapboxRoundTripMinutes + costSettings.technicianMinDeliveryTime;
      
      const technicianHourlyCost = costSettings.technicianRAL / costSettings.technicianHoursPerYear;
      effectiveLaborCost = (effectiveTotalTimeMinutes / 60) * technicianHourlyCost;
      
      // Costo viaggio resta basato su distanza
      effectiveTechnicianCost = effectiveLaborCost + technicianResult.breakdown.travelCost;
    }
    
    const technicianAnnualCost = effectiveTechnicianCost * shippingsPerYear;
    const technicianTotalCost = effectiveTechnicianCost * totalShipments;
    
    // Determina raccomandazione
    const recommended = courierTotalCost <= technicianTotalCost ? "courier" : "technician";
    const savings = Math.abs(courierTotalCost - technicianTotalCost);
    const annualSavings = Math.abs(courierAnnualCost - technicianAnnualCost);
    
    // Calcola break-even distance
    const breakEvenDistanceKm = calculateBreakEvenDistance(costSettings);
    
    return {
      courier: {
        costPerShipment: courierCostPerShipment,
        annualCost: courierAnnualCost,
        totalContractCost: courierTotalCost,
      },
      technician: {
        costPerShipment: effectiveTechnicianCost,
        annualCost: technicianAnnualCost,
        totalContractCost: technicianTotalCost,
        deliveryTimeMinutes: effectiveTotalTimeMinutes,
        breakdown: {
          laborCost: effectiveLaborCost,
          travelCost: technicianResult.breakdown.travelCost,
          totalTimeMinutes: effectiveTotalTimeMinutes,
          travelTimeMinutes: effectiveTravelTimeMinutes,
        },
      },
      recommended,
      savings,
      annualSavings,
      breakEvenDistanceKm,
      isMapboxTime: mapboxTravelMinutes != null && mapboxTravelMinutes > 0,
    };
  }, [distanceKm, shippingsPerYear, durationMonths, costSettings, mapboxTravelMinutes]);
}
