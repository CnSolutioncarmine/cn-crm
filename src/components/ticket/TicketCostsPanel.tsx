import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { 
  Car, 
  Clock, 
  MapPin, 
  DollarSign, 
  Calculator,
  ChevronDown,
  User,
  Building2,
  Receipt,
  Fuel
} from 'lucide-react';
import { useVehicles } from '@/hooks/useVehicles';
import { useDefaultPriceList, calculateTicketCosts, ServicePriceList } from '@/hooks/useServicePriceLists';
import { cn } from '@/lib/utils';

interface TicketCostsPanelProps {
  ticketId: string;
  interventionType: 'on_site' | 'laboratory' | 'remote';
  assignedTechnicianId?: string;
  clientId?: string;
  clientPriceListId?: string;
  onCostsChange?: (costs: TicketCostSummary) => void;
  initialData?: {
    labor_hours?: number;
    travel_time_minutes?: number;
    travel_km?: number;
    vehicle_id?: string;
  };
  readOnly?: boolean;
  contractId?: string | null;
  contractType?: string | null;
  billable?: boolean | null;
}

export interface TicketCostSummary {
  laborHours: number;
  laborCost: number;
  technicianHourlyCost: number;
  travelTimeMinutes: number;
  travelKm: number;
  vehicleCost: number;
  callFee: number;
  kmCost: number;
  totalCost: number;
  totalRevenue: number;
  margin: number;
  marginPercent: number;
}

export function TicketCostsPanel({
  ticketId,
  interventionType,
  assignedTechnicianId,
  clientId,
  clientPriceListId,
  onCostsChange,
  initialData,
  readOnly = false,
  contractId,
  contractType,
  billable,
}: TicketCostsPanelProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [laborHours, setLaborHours] = useState(initialData?.labor_hours || 0);
  const laborPreFilled = !!(initialData?.labor_hours && initialData.labor_hours > 0);
  const [travelTimeMinutes, setTravelTimeMinutes] = useState(initialData?.travel_time_minutes || 0);
  const [travelKm, setTravelKm] = useState(initialData?.travel_km || 0);
  const [selectedVehicleId, setSelectedVehicleId] = useState(initialData?.vehicle_id || '');
  const [isOvertime, setIsOvertime] = useState(false);
  const [isWeekend, setIsWeekend] = useState(false);
  const [isHoliday, setIsHoliday] = useState(false);

  const { data: vehicles } = useVehicles();
  const { data: defaultPriceList } = useDefaultPriceList();
  
  const isCoveredByContract = contractId && contractType && ['full_service', 'noleggio', 'manutenzione'].includes(contractType);

  // Get effective price list (client-specific or default)
  const priceList = defaultPriceList; // TODO: Load client-specific if clientPriceListId is set

  const selectedVehicle = vehicles?.find(v => v.id === selectedVehicleId);
  
  // Calculate costs
  const calculateCosts = (): TicketCostSummary => {
    if (!priceList) {
      return {
        laborHours: 0,
        laborCost: 0,
        technicianHourlyCost: 0,
        travelTimeMinutes: 0,
        travelKm: 0,
        vehicleCost: 0,
        callFee: 0,
        kmCost: 0,
        totalCost: 0,
        totalRevenue: 0,
        margin: 0,
        marginPercent: 0
      };
    }

    // Calculate revenue using price list
    const revenue = calculateTicketCosts(
      priceList,
      interventionType,
      laborHours,
      travelKm,
      isOvertime,
      isWeekend,
      isHoliday
    );

    // Calculate costs
    const technicianHourlyCost = 25; // TODO: Get from employee data (RAL + contributi / ore lavorative)
    const laborCost = laborHours * technicianHourlyCost;
    
    // Vehicle cost
    const vehicleKmCost = selectedVehicle?.km_cost || 0;
    const vehicleCost = travelKm * vehicleKmCost * (priceList.round_trip ? 2 : 1);

    // Travel time cost (technician cost during travel)
    const travelTimeCost = (travelTimeMinutes / 60) * technicianHourlyCost;

    const totalCost = laborCost + vehicleCost + travelTimeCost;
    const totalRevenue = revenue.totalCost;
    const margin = totalRevenue - totalCost;
    const marginPercent = totalRevenue > 0 ? (margin / totalRevenue) * 100 : 0;

    return {
      laborHours,
      laborCost,
      technicianHourlyCost,
      travelTimeMinutes,
      travelKm,
      vehicleCost,
      callFee: revenue.callFee,
      kmCost: revenue.kmCost,
      totalCost,
      totalRevenue,
      margin,
      marginPercent
    };
  };

  const costs = calculateCosts();

  useEffect(() => {
    onCostsChange?.(costs);
  }, [laborHours, travelTimeMinutes, travelKm, selectedVehicleId, isOvertime, isWeekend, isHoliday]);

  const interventionTypeLabels = {
    on_site: 'On-Site (presso cliente)',
    laboratory: 'Laboratorio (remoto)',
    remote: 'Assistenza Remota'
  };

  return (
    <Card>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <Calculator className="h-4 w-4" />
                Costi Intervento
              </CardTitle>
              <div className="flex items-center gap-2">
              <Badge variant={isCoveredByContract ? "secondary" : costs.margin >= 0 ? "default" : "destructive"}>
                {isCoveredByContract 
                  ? "In contratto (€0)" 
                  : `Margine: €${costs.margin.toFixed(2)} (${costs.marginPercent.toFixed(1)}%)`}
                </Badge>
                <ChevronDown className={cn(
                  "h-4 w-4 transition-transform",
                  isOpen && "rotate-180"
                )} />
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        
        <CollapsibleContent>
          <CardContent className="space-y-4">
            {/* Intervention Type */}
            <div className="flex items-center gap-2 text-sm">
              <Badge variant="outline">
                {interventionTypeLabels[interventionType]}
              </Badge>
              {interventionType === 'on_site' && (
                <span className="text-muted-foreground text-xs">
                  Include diritto fisso di chiamata
                </span>
              )}
            </div>

            <Separator />

            {/* Labor */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Manodopera
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs">Ore di lavoro</Label>
                  <Input
                    type="number"
                    step="0.25"
                    min="0"
                    value={laborHours}
                    onChange={(e) => setLaborHours(parseFloat(e.target.value) || 0)}
                    disabled={readOnly || laborPreFilled}
                  />
                  {laborPreFilled && (
                    <p className="text-xs text-muted-foreground mt-1">Compilato dal tecnico</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Costo orario tecnico</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      value={`€${costs.technicianHourlyCost.toFixed(2)}/h`}
                      disabled
                      className="bg-muted"
                    />
                  </div>
                </div>
              </div>
              
              {/* Multipliers */}
              <div className="flex flex-wrap gap-2">
                <Badge 
                  variant={isOvertime ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => !readOnly && setIsOvertime(!isOvertime)}
                >
                  Straordinario
                </Badge>
                <Badge 
                  variant={isWeekend ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => !readOnly && setIsWeekend(!isWeekend)}
                >
                  Weekend
                </Badge>
                <Badge 
                  variant={isHoliday ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => !readOnly && setIsHoliday(!isHoliday)}
                >
                  Festivo
                </Badge>
              </div>
            </div>

            {/* Travel - Only for on_site */}
            {interventionType === 'on_site' && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-medium flex items-center gap-2">
                    <Car className="h-4 w-4" />
                    Trasferta
                  </h4>
                  
                  <div className="space-y-2">
                    <Label className="text-xs">Veicolo</Label>
                    <Select
                      value={selectedVehicleId}
                      onValueChange={setSelectedVehicleId}
                      disabled={readOnly}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona veicolo" />
                      </SelectTrigger>
                      <SelectContent>
                        {vehicles?.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.brand} {v.model} - {v.license_plate}
                            {v.km_cost && ` (€${v.km_cost}/km)`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs">Km percorsi</Label>
                      <Input
                        type="number"
                        min="0"
                        value={travelKm}
                        onChange={(e) => setTravelKm(parseFloat(e.target.value) || 0)}
                        disabled={readOnly}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Tempo di viaggio (min)</Label>
                      <Input
                        type="number"
                        min="0"
                        value={travelTimeMinutes}
                        onChange={(e) => setTravelTimeMinutes(parseInt(e.target.value) || 0)}
                        disabled={readOnly}
                      />
                    </div>
                  </div>

                  {selectedVehicle && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Fuel className="h-3 w-3" />
                      Costo km: €{selectedVehicle.km_cost?.toFixed(2) || '0.00'}/km
                      {priceList?.round_trip && ' (A/R incluso)'}
                    </div>
                  )}
                </div>
              </>
            )}

            <Separator />

            {/* Summary */}
            <div className="space-y-2">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                Riepilogo
              </h4>
              
              <div className="bg-muted/50 rounded-lg p-3 space-y-2 text-sm">
                {/* Costs */}
                <div className="flex justify-between text-muted-foreground">
                  <span>Costo manodopera:</span>
                  <span>€{costs.laborCost.toFixed(2)}</span>
                </div>
                {interventionType === 'on_site' && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Costo trasferta:</span>
                    <span>€{costs.vehicleCost.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-medium">
                  <span>Totale costi:</span>
                  <span className="text-destructive">€{costs.totalCost.toFixed(2)}</span>
                </div>
                
                <Separator />
                
                {/* Revenue */}
                {interventionType === 'on_site' && costs.callFee > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Diritto fisso di chiamata:</span>
                    <span>€{costs.callFee.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>Fatturato manodopera:</span>
                  <span>€{(costs.totalRevenue - costs.callFee - costs.kmCost).toFixed(2)}</span>
                </div>
                {interventionType === 'on_site' && costs.kmCost > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Rimborso km:</span>
                    <span>€{costs.kmCost.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-medium">
                  <span>Totale fatturato:</span>
                  <span className="text-primary">€{costs.totalRevenue.toFixed(2)}</span>
                </div>
                
                <Separator />
                
                {/* Margin */}
                <div className={cn(
                  "flex justify-between font-bold text-base",
                  costs.margin >= 0 ? "text-green-600" : "text-destructive"
                )}>
                  <span>Margine:</span>
                  <span>€{costs.margin.toFixed(2)} ({costs.marginPercent.toFixed(1)}%)</span>
                </div>
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
