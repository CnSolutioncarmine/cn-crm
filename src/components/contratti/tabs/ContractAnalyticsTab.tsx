import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  BarChart3, TrendingUp, TrendingDown, AlertTriangle, Euro, Wrench, Truck, Clock,
  Package, Receipt, Plus, Trash2, Loader2,
} from 'lucide-react';
import { useContractCostAnalytics } from '@/hooks/useContractCostAnalytics';
import { useContractDDTCosts, useAddContractDDTCost, useDeleteContractDDTCost } from '@/hooks/useContractDDTCosts';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useAuthContext } from '@/contexts/AuthContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface ContractAnalyticsTabProps {
  contractId: string;
}

export function ContractAnalyticsTab({ contractId }: ContractAnalyticsTabProps) {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id || '';
  const { isAdmin } = useAuthContext();
  const { data: analytics, isLoading } = useContractCostAnalytics(contractId);
  const { data: ddtCosts = [], isLoading: ddtLoading } = useContractDDTCosts(contractId);
  const addDDT = useAddContractDDTCost();
  const deleteDDT = useDeleteContractDDTCost();

  const [showAddDDT, setShowAddDDT] = useState(false);
  const [ddtForm, setDdtForm] = useState({
    document_date: format(new Date(), 'yyyy-MM-dd'),
    document_number: '',
    description: '',
    cost_type: 'noleggio',
    amount: 0,
    notes: '',
  });

  const handleAddDDT = async () => {
    try {
      await addDDT.mutateAsync({
        contract_id: contractId,
        company_id: companyId,
        ...ddtForm,
        created_by: null,
      });
      toast.success('DDT aggiunto');
      setShowAddDDT(false);
      setDdtForm({ document_date: format(new Date(), 'yyyy-MM-dd'), document_number: '', description: '', cost_type: 'noleggio', amount: 0, notes: '' });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (isLoading) {
    return <div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-32 w-full" />)}</div>;
  }

  if (!analytics) return <p className="text-muted-foreground text-sm">Nessun dato disponibile.</p>;

  const marginStatus = analytics.margin_percent > 20 ? 'profit' : analytics.margin_percent > 0 ? 'critical' : 'loss';
  const statusConfig = {
    profit: { label: 'In Utile', icon: TrendingUp, className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' },
    critical: { label: 'Marginalità Critica', icon: AlertTriangle, className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
    loss: { label: 'In Perdita', icon: TrendingDown, className: 'bg-destructive/10 text-destructive border-destructive/20' },
  };

  const status = statusConfig[marginStatus];
  const StatusIcon = status.icon;

  const kpiCards = [
    { label: 'Interventi', value: analytics.intervention_count ?? 0, icon: Wrench, format: (v: number) => v.toString() },
    { label: 'Costo Tecnici', value: analytics.total_technician_cost ?? 0, icon: Wrench, format: (v: number) => `€${(v ?? 0).toFixed(2)}` },
    { label: 'Costo Tempo Viaggio', value: analytics.total_travel_time_cost ?? 0, icon: Clock, format: (v: number) => `€${(v ?? 0).toFixed(2)}` },
    { label: 'Costo Automezzi', value: analytics.total_vehicle_cost ?? 0, icon: Truck, format: (v: number) => `€${(v ?? 0).toFixed(2)}` },
    { label: 'Costo Acquisto MIF', value: analytics.total_machine_cost ?? 0, icon: Package, format: (v: number) => `€${(v ?? 0).toFixed(2)}` },
    { label: 'Costo Attrezzature', value: analytics.total_equipment_cost ?? 0, icon: Package, format: (v: number) => `€${(v ?? 0).toFixed(2)}` },
    { label: 'Top-Up', value: analytics.total_top_up ?? 0, icon: Euro, format: (v: number) => `€${(v ?? 0).toFixed(2)}` },
    { label: 'Altri Costi', value: analytics.total_other_costs ?? 0, icon: Receipt, format: (v: number) => `€${(v ?? 0).toFixed(2)}` },
    { label: 'Costo DDT', value: analytics.total_ddt_cost ?? 0, icon: Receipt, format: (v: number) => `€${(v ?? 0).toFixed(2)}` },
  ];

  const projectionData = analytics.monthly_costs?.map(m => ({
    ...m,
    total: m.intervention_cost + m.ddt_cost,
  })) || [];

  // Projection line: extend monthly average to remaining months
  const monthlyAvgCost = analytics.elapsed_months > 0 ? analytics.total_costs / analytics.elapsed_months : 0;
  const projMonths = Math.max(analytics.duration_months - analytics.elapsed_months, 0);
  const projectionLine = [];
  let cumCost = analytics.total_costs;
  let cumRevenue = analytics.revenue;
  for (let i = 0; i <= projMonths; i++) {
    projectionLine.push({
      month: `+${i}m`,
      costi_cumulati: Math.round(cumCost),
      ricavi_cumulati: Math.round(cumRevenue),
    });
    cumCost += monthlyAvgCost;
    cumRevenue += analytics.monthly_fee;
  }

  return (
    <div className="space-y-6">
      {/* Status Badge */}
      <div className="flex items-center gap-3">
        <Badge variant="outline" className={cn("px-3 py-1.5 text-sm font-semibold flex items-center gap-1.5", status.className)}>
          <StatusIcon className="h-4 w-4" />
          {status.label}
        </Badge>
        <span className="text-sm text-muted-foreground">
          Margine: <span className={cn("font-bold", analytics.margin >= 0 ? 'text-emerald-600' : 'text-destructive')}>
            €{(analytics.margin ?? 0).toFixed(2)} ({analytics.margin_percent ?? 0}%)
          </span>
        </span>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-3">
        {kpiCards.map(kpi => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{kpi.label}</span>
                </div>
                <p className="text-lg font-bold">{kpi.format(kpi.value)}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Economic Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Valore Contratto</p>
            <p className="text-xl font-bold">€{(analytics.contract_value ?? 0).toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Ricavi Maturati</p>
            <p className="text-xl font-bold text-emerald-600">€{(analytics.revenue ?? 0).toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Costi Complessivi</p>
            <p className="text-xl font-bold text-destructive">€{(analytics.total_costs ?? 0).toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Margine Lordo</p>
            <p className={cn("text-xl font-bold", analytics.margin >= 0 ? 'text-emerald-600' : 'text-destructive')}>
              €{(analytics.margin ?? 0).toFixed(2)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly Costs */}
        {projectionData.length > 0 && (
          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm">Costi Mensili</CardTitle>
            </CardHeader>
            <CardContent className="px-2 pb-3">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={projectionData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => `€${v.toFixed(2)}`} />
                  <Bar dataKey="intervention_cost" name="Interventi" fill="hsl(var(--primary))" radius={[2,2,0,0]} />
                  <Bar dataKey="ddt_cost" name="DDT" fill="hsl(var(--muted-foreground))" radius={[2,2,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Projection */}
        {projectionLine.length > 1 && (
          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm">Proiezione a Fine Contratto</CardTitle>
            </CardHeader>
            <CardContent className="px-2 pb-3">
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={projectionLine}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => `€${v}`} />
                  <Line type="monotone" dataKey="ricavi_cumulati" name="Ricavi" stroke="hsl(142, 76%, 36%)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="costi_cumulati" name="Costi" stroke="hsl(0, 84%, 60%)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Projections / Alerts */}
      <Card>
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm flex items-center gap-2">
            <BarChart3 className="h-4 w-4" /> Previsioni
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-2 text-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <p className="text-muted-foreground text-xs">Costo medio/intervento</p>
              <p className="font-semibold">€{(analytics.avg_cost_per_intervention ?? 0).toFixed(2)}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Frequenza interventi/mese</p>
              <p className="font-semibold">{(analytics.avg_interventions_per_month ?? 0).toFixed(1)}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Proiezione costo annuale</p>
              <p className="font-semibold">€{(analytics.projected_annual_cost ?? 0).toFixed(2)}</p>
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <p className="text-muted-foreground text-xs">Costo stimato a fine contratto</p>
              <p className="font-semibold text-destructive">€{(analytics.projected_end_cost ?? 0).toFixed(2)}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Margine stimato a fine contratto</p>
              <p className={cn("font-semibold", analytics.projected_end_margin >= 0 ? 'text-emerald-600' : 'text-destructive')}>
                €{(analytics.projected_end_margin ?? 0).toFixed(2)}
              </p>
            </div>
          </div>
          {analytics.projected_end_margin < 0 && (
            <div className="flex items-center gap-2 p-2 bg-destructive/10 rounded-md text-destructive text-xs font-medium mt-2">
              <AlertTriangle className="h-4 w-4" />
              Con l'andamento attuale, il contratto chiuderà in perdita di €{Math.abs(analytics.projected_end_margin ?? 0).toFixed(2)}.
            </div>
          )}
          {analytics.projected_end_margin >= 0 && analytics.margin_percent < 20 && (
            <div className="flex items-center gap-2 p-2 bg-amber-500/10 rounded-md text-amber-700 text-xs font-medium mt-2">
              <AlertTriangle className="h-4 w-4" />
              Marginalità sotto soglia: attenzione ai costi futuri.
            </div>
          )}
        </CardContent>
      </Card>

      {/* DDT Costs */}
      <Card>
        <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">DDT Conto Noleggio</CardTitle>
          {isAdmin && (
            <Button size="sm" variant="outline" onClick={() => setShowAddDDT(!showAddDDT)}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Aggiungi
            </Button>
          )}
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {showAddDDT && (
            <div className="border rounded-md p-3 mb-3 space-y-2">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <div><Label className="text-xs">Data</Label><Input type="date" value={ddtForm.document_date} onChange={e => setDdtForm(p => ({...p, document_date: e.target.value}))} className="h-8 text-sm" /></div>
                <div><Label className="text-xs">N. Documento</Label><Input value={ddtForm.document_number} onChange={e => setDdtForm(p => ({...p, document_number: e.target.value}))} className="h-8 text-sm" /></div>
                <div><Label className="text-xs">Importo €</Label><Input type="number" step="0.01" value={ddtForm.amount} onChange={e => setDdtForm(p => ({...p, amount: parseFloat(e.target.value) || 0}))} className="h-8 text-sm" /></div>
                <div><Label className="text-xs">Tipo</Label><Input value={ddtForm.cost_type} onChange={e => setDdtForm(p => ({...p, cost_type: e.target.value}))} className="h-8 text-sm" /></div>
              </div>
              <div><Label className="text-xs">Descrizione</Label><Input value={ddtForm.description} onChange={e => setDdtForm(p => ({...p, description: e.target.value}))} className="h-8 text-sm" /></div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setShowAddDDT(false)}>Annulla</Button>
                <Button size="sm" onClick={handleAddDDT} disabled={addDDT.isPending}>
                  {addDDT.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                  Salva
                </Button>
              </div>
            </div>
          )}
          {ddtLoading ? <Skeleton className="h-20 w-full" /> : ddtCosts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nessun DDT registrato.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Data</TableHead>
                  <TableHead className="text-xs">N. Doc</TableHead>
                  <TableHead className="text-xs">Tipo</TableHead>
                  <TableHead className="text-xs">Descrizione</TableHead>
                  <TableHead className="text-xs text-right">Importo</TableHead>
                  {isAdmin && <TableHead className="text-xs w-10"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {ddtCosts.map(ddt => (
                  <TableRow key={ddt.id}>
                    <TableCell className="text-xs">{format(new Date(ddt.document_date), 'dd/MM/yyyy')}</TableCell>
                    <TableCell className="text-xs">{ddt.document_number || '-'}</TableCell>
                    <TableCell className="text-xs">{ddt.cost_type}</TableCell>
                    <TableCell className="text-xs">{ddt.description || '-'}</TableCell>
                    <TableCell className="text-xs text-right font-medium">€{(ddt.amount ?? 0).toFixed(2)}</TableCell>
                    {isAdmin && (
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={() => deleteDDT.mutate({ id: ddt.id, contractId })}
                        >
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
