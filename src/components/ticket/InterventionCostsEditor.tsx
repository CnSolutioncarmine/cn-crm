import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, Clock, DollarSign, Loader2, Save, Truck, Wrench, Receipt } from 'lucide-react';
import { useInterventionCosts, useUpsertInterventionCosts } from '@/hooks/useInterventionCosts';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface InterventionCostsEditorProps {
  ticketId: string;
  contractId?: string | null;
  technicianHourlyCost?: number;
  vehicleKmCost?: number;
  readOnly?: boolean;
}

export function InterventionCostsEditor({
  ticketId,
  contractId,
  technicianHourlyCost = 0,
  vehicleKmCost = 0,
  readOnly = false,
}: InterventionCostsEditorProps) {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id || '';
  const { data: existing, isLoading } = useInterventionCosts(ticketId);
  const upsert = useUpsertInterventionCosts();
  const [isOpen, setIsOpen] = useState(true);

  const [form, setForm] = useState({
    technician_hourly_rate: technicianHourlyCost,
    regular_hours: 0,
    overtime_hours: 0,
    overtime_multiplier: 1.5,
    travel_surcharge: 0,
    vehicle_fixed_cost: 0,
    vehicle_km: 0,
    vehicle_km_rate: vehicleKmCost,
    vehicle_forfait: 0,
    equipment_cost: 0,
    consumables_cost: 0,
    spare_parts_cost: 0,
    external_expenses: 0,
    tolls_parking: 0,
    other_costs: 0,
    other_costs_notes: '',
    travel_time_minutes: 0,
  });

  useEffect(() => {
    if (existing) {
      setForm({
        technician_hourly_rate: existing.technician_hourly_rate,
        regular_hours: existing.regular_hours,
        overtime_hours: existing.overtime_hours,
        overtime_multiplier: existing.overtime_multiplier,
        travel_surcharge: existing.travel_surcharge,
        vehicle_fixed_cost: existing.vehicle_fixed_cost,
        vehicle_km: existing.vehicle_km,
        vehicle_km_rate: existing.vehicle_km_rate,
        vehicle_forfait: existing.vehicle_forfait,
        equipment_cost: existing.equipment_cost,
        consumables_cost: existing.consumables_cost,
        spare_parts_cost: existing.spare_parts_cost,
        external_expenses: existing.external_expenses,
        tolls_parking: existing.tolls_parking,
        other_costs: existing.other_costs,
        other_costs_notes: existing.other_costs_notes || '',
        travel_time_minutes: existing.travel_time_minutes || 0,
      });
    }
  }, [existing]);

  const techCost = (form.regular_hours * form.technician_hourly_rate) + (form.overtime_hours * form.technician_hourly_rate * form.overtime_multiplier) + form.travel_surcharge;
  const travelTimeCost = form.travel_time_minutes > 0 && form.technician_hourly_rate > 0 ? Math.round((form.travel_time_minutes / 60) * form.technician_hourly_rate * 100) / 100 : 0;
  const vehicleCost = form.vehicle_fixed_cost + (form.vehicle_km * form.vehicle_km_rate) + form.vehicle_forfait;
  const equipCost = form.equipment_cost + form.consumables_cost + form.spare_parts_cost;
  const otherCost = form.external_expenses + form.tolls_parking + form.other_costs;
  const totalCost = techCost + travelTimeCost + vehicleCost + equipCost + otherCost;

  const handleSave = async () => {
    try {
      await upsert.mutateAsync({
        ticket_id: ticketId,
        contract_id: contractId || null,
        company_id: companyId,
        ...form,
        created_by: null,
      });
      toast.success('Costi intervento salvati');
    } catch (e: any) {
      toast.error('Errore nel salvataggio: ' + e.message);
    }
  };

  const update = (field: keyof typeof form, value: number | string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const numField = (label: string, field: keyof typeof form, prefix = '€') => (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="relative">
        {prefix && <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{prefix}</span>}
        <Input
          type="number"
          step="0.01"
          min="0"
          value={form[field] as number}
          onChange={e => update(field, parseFloat(e.target.value) || 0)}
          disabled={readOnly}
          className={cn("h-8 text-sm", prefix && "pl-6")}
        />
      </div>
    </div>
  );

  if (isLoading) return <Card><CardContent className="p-4"><Loader2 className="h-4 w-4 animate-spin" /></CardContent></Card>;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer py-3 px-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-primary" />
                Costi Intervento
                <span className="font-normal text-muted-foreground ml-2">
                  Totale: €{totalCost.toFixed(2)}
                </span>
              </CardTitle>
              <ChevronDown className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")} />
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="px-4 pb-4 space-y-4">
            {/* Costo Tecnico */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5" /> Costo Tecnico
                <span className="ml-auto text-primary font-bold">€{techCost.toFixed(2)}</span>
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {numField('Tariffa oraria', 'technician_hourly_rate')}
                {numField('Ore ordinarie', 'regular_hours', '')}
                {numField('Ore straordinario', 'overtime_hours', '')}
                {numField('Moltiplicatore straord.', 'overtime_multiplier', 'x')}
                {numField('Maggiorazione trasferta', 'travel_surcharge')}
              </div>
            </div>

            {/* Costo Tempo Viaggio (sezione dedicata) */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> Costo Tempo Viaggio
                <span className="ml-auto text-primary font-bold">€{travelTimeCost.toFixed(2)}</span>
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {numField('Minuti viaggio', 'travel_time_minutes', 'min')}
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Tariffa oraria tecnico</Label>
                  <div className="relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">€</span>
                    <Input
                      type="number"
                      value={form.technician_hourly_rate}
                      disabled
                      className="h-8 text-sm pl-6 bg-muted"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Ore viaggio (calc.)</Label>
                  <div className="relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">h</span>
                    <Input
                      type="number"
                      value={(form.travel_time_minutes / 60).toFixed(2)}
                      disabled
                      className="h-8 text-sm pl-6 bg-muted"
                    />
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground italic">
                Calcolato: {(form.travel_time_minutes / 60).toFixed(2)}h × €{form.technician_hourly_rate.toFixed(2)}/h = €{travelTimeCost.toFixed(2)}
              </p>
            </div>

            {/* Costo Automezzo */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5" /> Costo Automezzo
                <span className="ml-auto text-primary font-bold">€{vehicleCost.toFixed(2)}</span>
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {numField('Fisso uscita', 'vehicle_fixed_cost')}
                {numField('Km percorsi', 'vehicle_km', 'km')}
                {numField('Costo/km', 'vehicle_km_rate')}
                {numField('Forfait', 'vehicle_forfait')}
              </div>
            </div>

            {/* Costo Attrezzature */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Receipt className="h-3.5 w-3.5" /> Costo Attrezzature
                <span className="ml-auto text-primary font-bold">€{equipCost.toFixed(2)}</span>
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {numField('Attrezzature', 'equipment_cost')}
                {numField('Consumabili', 'consumables_cost')}
                {numField('Ricambi', 'spare_parts_cost')}
              </div>
            </div>

            {/* Altri Costi */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5" /> Altri Costi
                <span className="ml-auto text-primary font-bold">€{otherCost.toFixed(2)}</span>
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {numField('Spese esterne', 'external_expenses')}
                {numField('Pedaggi/Parcheggi', 'tolls_parking')}
                {numField('Altro', 'other_costs')}
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Note altri costi</Label>
                <Textarea
                  value={form.other_costs_notes}
                  onChange={e => update('other_costs_notes', e.target.value)}
                  disabled={readOnly}
                  className="h-16 text-sm"
                  placeholder="Descrizione spese aggiuntive..."
                />
              </div>
            </div>

            {/* Totale e Save */}
            <div className="flex items-center justify-between pt-2 border-t">
              <div className="text-base font-bold">
                Totale: <span className="text-primary">€{totalCost.toFixed(2)}</span>
              </div>
              {!readOnly && (
                <Button size="sm" onClick={handleSave} disabled={upsert.isPending}>
                  {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                  Salva Costi
                </Button>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
