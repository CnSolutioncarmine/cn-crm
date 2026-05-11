import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Car, Navigation, Clock, Loader2, CheckCircle } from "lucide-react";
import { useRouteDistance } from "@/hooks/useRouteDistance";
import { useVerizonEnrichedData, useVerizonMappings } from "@/hooks/useVerizonConnect";
import { useVehicles } from "@/hooks/useVehicles";
import { EstimatedVsActual } from "./EstimatedVsActual";

interface TecnicoTravelTimerProps {
  ticketId: string;
  sessionId?: string;
  clientId?: string | null;
  machineId?: string | null;
  clientLocationId?: string | null;
  technicianUserId?: string | null;
  technicianEmployeeId?: string | null;
  vehicleId?: string | null;
}

export function TecnicoTravelTimer({
  ticketId,
  clientId,
  machineId,
  clientLocationId,
  technicianUserId,
  technicianEmployeeId,
  vehicleId,
}: TecnicoTravelTimerProps) {
  const {
    distanceKm,
    durationFormatted,
    isLoading,
    error,
    isRealRoute,
    originInfo,
    sameClientSameAddress,
  } = useRouteDistance({
    clientId,
    machineId,
    clientLocationId,
    enabled: true,
    originMode: 'previous_ticket',
    currentTicketId: ticketId,
    technicianUserId,
  });

  // Get Verizon actual data for the technician's vehicle
  const { data: vehicles } = useVehicles();
  const { data: mappings } = useVerizonMappings();
  const { data: verizonLocations } = useVerizonEnrichedData(!!mappings && mappings.length > 0);
  const technicianId = technicianEmployeeId ?? technicianUserId ?? null;

  // Priority: 1) vehicleId from ticket, 2) vehicle assigned to technician
  const ticketVehicle = vehicleId && vehicles
    ? vehicles.find((v) => v.id === vehicleId) ?? null
    : null;

  const assignedVehicle = ticketVehicle
    ?? (technicianId && vehicles
      ? vehicles.find((vehicle) => vehicle.assigned_employee_id === technicianId) ?? null
      : null);

  const techVehicleMapping = assignedVehicle && mappings
    ? mappings.find((mapping) => mapping.vehicle_id === assignedVehicle.id) ?? null
    : null;

  const techVerizonData = techVehicleMapping && verizonLocations
    ? verizonLocations.find((loc) => loc.VehicleNumber === techVehicleMapping.verizon_vehicle_number) ?? null
    : null;

  const showMissingGpsMapping = !!assignedVehicle && !techVehicleMapping;

  const originLabel = originInfo?.type === 'previous_ticket'
    ? `Dal ticket ${originInfo.ticketNumber || 'precedente'}`
    : 'Dalla sede';

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Car className="h-4 w-4" />
            Viaggio stimato
          </span>
          {originInfo && (
            <Badge variant="outline" className="text-[10px] font-normal">
              {originLabel}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">Calcolo percorso...</span>
          </div>
        )}

        {!isLoading && error && (
          <p className="text-sm text-muted-foreground text-center py-3">{error}</p>
        )}

        {!isLoading && !error && sameClientSameAddress && (
          <div className="text-center py-3">
            <CheckCircle className="h-5 w-5 mx-auto text-green-600 mb-1" />
            <p className="text-sm font-medium">Stesso cliente, stessa sede</p>
            <p className="text-xs text-muted-foreground">Nessun viaggio necessario</p>
          </div>
        )}

        {!isLoading && !error && !sameClientSameAddress && distanceKm != null && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="bg-muted/40 rounded-lg p-3">
                <Navigation className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
                <p className="text-xs text-muted-foreground">Distanza</p>
                <p className="text-lg font-semibold">{distanceKm.toFixed(1)} km</p>
                {!isRealRoute && (
                  <p className="text-[10px] text-muted-foreground">stimata</p>
                )}
              </div>
              <div className="bg-muted/40 rounded-lg p-3">
                <Clock className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
                <p className="text-xs text-muted-foreground">Tempo</p>
                <p className="text-lg font-semibold">{durationFormatted || '—'}</p>
                {!isRealRoute && (
                  <p className="text-[10px] text-muted-foreground">stimato</p>
                )}
              </div>
            </div>

            {/* Actual Verizon data */}
            {techVerizonData && (
              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground mb-2 font-medium">📡 Dati GPS effettivi</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {techVerizonData.DeltaDistance != null && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Km oggi</span>
                      <span className="font-medium">{techVerizonData.DeltaDistance.toFixed(1)} km</span>
                    </div>
                  )}
                  {techVerizonData.EngineMinutes != null && techVerizonData.EngineMinutes > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Motore</span>
                      <span className="font-medium">
                        {Math.floor(techVerizonData.EngineMinutes / 60)}h {techVerizonData.EngineMinutes % 60}m
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {showMissingGpsMapping && (
              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground">
                  Nessun GPS collegato al veicolo assegnato ({assignedVehicle?.license_plate}).
                </p>
              </div>
            )}

            {/* Estimated vs Actual comparison */}
            {techVerizonData && (
              <EstimatedVsActual
                estimatedKm={distanceKm}
                estimatedDuration={durationFormatted}
                actualKm={techVerizonData.DeltaDistance ?? null}
                actualDeltaMinutes={techVerizonData.DeltaTime ?? null}
                isRealRoute={isRealRoute}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
