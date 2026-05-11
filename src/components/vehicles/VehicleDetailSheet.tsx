import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Edit, Fuel, Gauge, Calendar, User, Route, Timer, TrendingUp, Car } from "lucide-react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { it } from "date-fns/locale";
import { Vehicle } from "@/hooks/useVehicles";
import { VerizonVehicleEnriched } from "@/hooks/useVerizonConnect";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";

interface VehicleDetailSheetProps {
  vehicle: Vehicle | null;
  onClose: () => void;
  onEdit: (vehicle: Vehicle) => void;
  verizonData?: VerizonVehicleEnriched | null;
}

export function VehicleDetailSheet({ vehicle, onClose, onEdit, verizonData }: VehicleDetailSheetProps) {
  const { currentCompany } = useCompanyContext();

  // Fetch this month's total travel_km from tickets assigned to the employee with this vehicle
  const { data: monthlyTicketKm } = useQuery({
    queryKey: ["vehicle-monthly-ticket-km", vehicle?.id, vehicle?.assigned_employee_id],
    queryFn: async () => {
      if (!vehicle?.assigned_employee_id || !currentCompany?.id) return { totalKm: 0, ticketCount: 0 };
      const from = format(startOfMonth(new Date()), "yyyy-MM-dd");
      const to = format(endOfMonth(new Date()), "yyyy-MM-dd");
      const { data, error } = await supabase
        .from("tickets")
        .select("travel_km")
        .eq("company_id", currentCompany.id)
        .eq("assigned_to", vehicle.assigned_employee_id)
        .gte("created_at", from)
        .lte("created_at", to + "T23:59:59")
        .not("travel_km", "is", null);
      if (error) throw error;
      const totalKm = (data || []).reduce((sum, r) => sum + (r.travel_km || 0), 0);
      return { totalKm, ticketCount: data?.length || 0 };
    },
    enabled: !!vehicle?.assigned_employee_id && !!currentCompany?.id,
  });

  if (!vehicle) return null;

  const verizonOdometer = verizonData?.CurrentOdometer ?? null;
  const crmKm = vehicle.current_km ?? 0;
  const deltaKm = verizonOdometer != null ? Math.max(0, verizonOdometer - crmKm) : null;

  let estimatedFuelCost: number | null = null;
  if (deltaKm != null && deltaKm > 0) {
    if (vehicle.km_cost) {
      estimatedFuelCost = deltaKm * vehicle.km_cost;
    } else if (vehicle.avg_consumption_km_per_liter && vehicle.fuel_cost_per_liter) {
      const liters = deltaKm / vehicle.avg_consumption_km_per_liter;
      estimatedFuelCost = liters * vehicle.fuel_cost_per_liter;
    }
  }

  // Calculate effective total cost/km based on actual ticket km
  const isRental = (vehicle as any).is_rental || false;
  const monthlyRentalFee = (vehicle as any).monthly_rental_fee || 0;
  const aciCostKm = vehicle.km_cost || 0;
  const totalTicketKm = monthlyTicketKm?.totalKm || 0;
  const ticketCount = monthlyTicketKm?.ticketCount || 0;

  let effectiveCostKm: number | null = null;
  let rentalCostKm: number | null = null;
  if (aciCostKm > 0) {
    effectiveCostKm = aciCostKm;
    if (isRental && monthlyRentalFee > 0 && totalTicketKm > 0) {
      rentalCostKm = monthlyRentalFee / totalTicketKm;
      effectiveCostKm = aciCostKm + rentalCostKm;
    }
  }

  const currentMonthLabel = format(new Date(), "MMMM yyyy", { locale: it });

  return (
    <Sheet open={!!vehicle} onOpenChange={() => onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <div className="flex items-center justify-between">
            <SheetTitle className="font-mono text-xl">{vehicle.license_plate}</SheetTitle>
            <Button variant="outline" size="sm" onClick={() => onEdit(vehicle)}>
              <Edit className="h-4 w-4 mr-2" />
              Modifica
            </Button>
          </div>
          <p className="text-muted-foreground">
            {vehicle.brand} {vehicle.model} {vehicle.year && `(${vehicle.year})`}
            {isRental && <Badge variant="secondary" className="ml-2">Noleggio</Badge>}
          </p>
        </SheetHeader>

        <div className="space-y-4 mt-6">
          {/* Costo Totale/Km Effettivo */}
          {effectiveCostKm != null && effectiveCostKm > 0 && (
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  Costo Effettivo / Km — {currentMonthLabel}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-primary">
                  €{effectiveCostKm.toFixed(4)}/km
                </div>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Costo ACI/km</span>
                    <span>€{aciCostKm.toFixed(4)}</span>
                  </div>
                  {isRental && monthlyRentalFee > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Canone noleggio/mese</span>
                        <span>€{monthlyRentalFee.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Km da rapportini ({ticketCount} interventi)</span>
                        <span>{totalTicketKm > 0 ? `${totalTicketKm.toLocaleString()} km` : "N/D"}</span>
                      </div>
                      {rentalCostKm != null && (
                        <div className="flex justify-between border-t pt-1">
                          <span className="text-muted-foreground">Quota noleggio/km</span>
                          <span>€{rentalCostKm.toFixed(4)}</span>
                        </div>
                      )}
                    </>
                  )}
                  {isRental && monthlyRentalFee > 0 && totalTicketKm === 0 && (
                    <p className="text-xs text-muted-foreground italic">
                      Nessun km registrato nei rapportini di questo mese — la quota noleggio/km verrà calcolata con i dati reali
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                  <Gauge className="h-4 w-4" />
                  Chilometraggio
                </div>
                <div className="text-2xl font-bold">{(vehicle.current_km || 0).toLocaleString()} km</div>
                {verizonOdometer != null && verizonOdometer !== crmKm && (
                  <div className="text-xs text-muted-foreground mt-1">
                    GPS: {verizonOdometer.toLocaleString()} km
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                  <Fuel className="h-4 w-4" />
                  Carburante
                </div>
                <div className="text-lg font-medium capitalize">{vehicle.fuel_type}</div>
                {vehicle.fuel_cost_per_liter && (
                  <div className="text-sm text-muted-foreground">€{vehicle.fuel_cost_per_liter}/L</div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Verizon Telemetry Section */}
          {verizonData && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Route className="h-4 w-4" />
                  Dati GPS in Tempo Reale
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {verizonData.DeltaDistance != null && verizonData.DeltaDistance > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Distanza oggi</span>
                    <span className="font-medium">{verizonData.DeltaDistance.toFixed(1)} km</span>
                  </div>
                )}
                {verizonData.EngineMinutes != null && verizonData.EngineMinutes > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Timer className="h-3.5 w-3.5" /> Motore oggi
                    </span>
                    <span className="font-medium">{Math.floor(verizonData.EngineMinutes / 60)}h {verizonData.EngineMinutes % 60}min</span>
                  </div>
                )}
                {verizonData.IdleTime != null && verizonData.IdleTime > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Sosta motore acceso</span>
                    <span className="font-medium">{Math.floor(verizonData.IdleTime / 60)}h {verizonData.IdleTime % 60}min</span>
                  </div>
                )}
                {deltaKm != null && deltaKm > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Km dall'ultimo aggiornamento CRM</span>
                    <span className="font-medium">{deltaKm.toLocaleString()} km</span>
                  </div>
                )}
                {estimatedFuelCost != null && (
                  <div className="flex justify-between text-sm border-t pt-2 mt-2">
                    <span className="text-muted-foreground font-medium">Costo carburante stimato</span>
                    <span className="font-semibold text-primary">€{estimatedFuelCost.toFixed(2)}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Rental info */}
          {isRental && monthlyRentalFee > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Car className="h-4 w-4" />
                  Noleggio
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">€{monthlyRentalFee.toFixed(2)}/mese</div>
              </CardContent>
            </Card>
          )}

          {vehicle.km_cost && !effectiveCostKm && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Costo Chilometrico ACI</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">€{vehicle.km_cost.toFixed(2)}/km</div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Scadenze
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Assicurazione</span>
                <span>{vehicle.insurance_expiry ? format(new Date(vehicle.insurance_expiry), 'dd/MM/yyyy', { locale: it }) : '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Bollo</span>
                <span>{vehicle.tax_expiry ? format(new Date(vehicle.tax_expiry), 'dd/MM/yyyy', { locale: it }) : '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Revisione</span>
                <span>{vehicle.revision_expiry ? format(new Date(vehicle.revision_expiry), 'dd/MM/yyyy', { locale: it }) : '-'}</span>
              </div>
            </CardContent>
          </Card>

          {vehicle.assigned_employee && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Assegnato a
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="font-medium">{vehicle.assigned_employee.first_name} {vehicle.assigned_employee.last_name}</div>
              </CardContent>
            </Card>
          )}

          {vehicle.notes && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Note</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{vehicle.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
