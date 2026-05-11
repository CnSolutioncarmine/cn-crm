import { useState, useMemo } from "react";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Calculator, ChevronLeft, ChevronRight, Package, Wrench, Car, MapPin, Cpu } from "lucide-react";
import {
  useCommercialEmployees,
  useAgentRevenue,
  QUARTERS,
  getQuarterDates,
  type AgentCostBreakdown,
} from "@/hooks/useSalesTargets";

const fmt = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);

export function CostManagementSection() {
  const { data: employees } = useCommercialEmployees();
  const [year, setYear] = useState(new Date().getFullYear());

  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const { data: revenues, isLoading } = useAgentRevenue(yearStart, yearEnd);

  // Per-quarter data
  const q1Rev = useAgentRevenue(getQuarterDates("Q1", year).start, getQuarterDates("Q1", year).end);
  const q2Rev = useAgentRevenue(getQuarterDates("Q2", year).start, getQuarterDates("Q2", year).end);
  const q3Rev = useAgentRevenue(getQuarterDates("Q3", year).start, getQuarterDates("Q3", year).end);
  const q4Rev = useAgentRevenue(getQuarterDates("Q4", year).start, getQuarterDates("Q4", year).end);

  const costCategories: { key: keyof AgentCostBreakdown; label: string; icon: React.ReactNode }[] = [
    { key: "product_cost", label: "Costo Prodotto", icon: <Package className="h-3.5 w-3.5" /> },
    { key: "technician_cost", label: "Costo Tecnico", icon: <Wrench className="h-3.5 w-3.5" /> },
    { key: "vehicle_cost", label: "Automezzo", icon: <Car className="h-3.5 w-3.5" /> },
    { key: "km_cost", label: "Kilometrico", icon: <MapPin className="h-3.5 w-3.5" /> },
    { key: "parts_cost", label: "Ricambi", icon: <Cpu className="h-3.5 w-3.5" /> },
  ];

  const agentData = useMemo(() => {
    if (!revenues) return [];
    return [...revenues].sort((a, b) => b.total_revenue - a.total_revenue);
  }, [revenues]);

  // Totals
  const totals = useMemo(() => {
    const t = { revenue: 0, costs: 0, margin: 0, product_cost: 0, technician_cost: 0, vehicle_cost: 0, km_cost: 0, parts_cost: 0 };
    agentData.forEach(a => {
      t.revenue += a.total_revenue;
      t.costs += a.total_costs;
      t.margin += a.margin;
      const cb = (a as any).cost_breakdown as AgentCostBreakdown;
      if (cb) {
        t.product_cost += cb.product_cost;
        t.technician_cost += cb.technician_cost;
        t.vehicle_cost += cb.vehicle_cost;
        t.km_cost += cb.km_cost;
        t.parts_cost += cb.parts_cost;
      }
    });
    return t;
  }, [agentData]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" /> Analisi Costi e Margine
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => setYear(y => y - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-bold">{year}</span>
            <Button variant="ghost" size="icon" onClick={() => setYear(y => y + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            I costi vengono calcolati automaticamente dai ticket chiusi (manodopera, trasferta, km, ricambi) e dal costo di acquisto dei prodotti venduti.
          </p>

          {/* Summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <div className="p-3 rounded-lg border bg-muted/30 text-center">
              <p className="text-xs text-muted-foreground mb-1">Fatturato Totale</p>
              <p className="text-lg font-bold">{fmt(totals.revenue)}</p>
            </div>
            <div className="p-3 rounded-lg border bg-destructive/5 text-center">
              <p className="text-xs text-muted-foreground mb-1">Costi Totali</p>
              <p className="text-lg font-bold text-destructive">{fmt(totals.costs)}</p>
            </div>
            <div className="p-3 rounded-lg border bg-green-50 dark:bg-green-950/20 text-center">
              <p className="text-xs text-muted-foreground mb-1">Margine Totale</p>
              <p className={`text-lg font-bold ${totals.margin >= 0 ? "text-green-600" : "text-destructive"}`}>{fmt(totals.margin)}</p>
            </div>
            <div className="p-3 rounded-lg border bg-muted/30 text-center">
              <p className="text-xs text-muted-foreground mb-1">% Margine</p>
              <p className="text-lg font-bold">
                {totals.revenue > 0 ? `${((totals.margin / totals.revenue) * 100).toFixed(1)}%` : "—"}
              </p>
            </div>
          </div>

          {/* Cost breakdown summary */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-6">
            {costCategories.map(cat => (
              <div key={cat.key} className="p-2 rounded border bg-muted/20 text-center">
                <div className="flex items-center justify-center gap-1 mb-1 text-muted-foreground">
                  {cat.icon}
                  <span className="text-xs">{cat.label}</span>
                </div>
                <p className="text-sm font-semibold text-destructive">{fmt(totals[cat.key])}</p>
              </div>
            ))}
          </div>

          {/* Per-agent table */}
          {isLoading ? (
            <p className="text-muted-foreground text-sm">Caricamento...</p>
          ) : agentData.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nessun dato disponibile per questo periodo.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Commerciale</TableHead>
                    <TableHead className="text-right">Fatturato</TableHead>
                    {costCategories.map(cat => (
                      <TableHead key={cat.key} className="text-right text-xs">
                        <div className="flex items-center justify-end gap-1">{cat.icon}{cat.label}</div>
                      </TableHead>
                    ))}
                    <TableHead className="text-right">Totale Costi</TableHead>
                    <TableHead className="text-right">Margine</TableHead>
                    <TableHead className="text-right">%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agentData.map(agent => {
                    const cb = (agent as any).cost_breakdown as AgentCostBreakdown;
                    const marginPct = agent.total_revenue > 0 ? (agent.margin / agent.total_revenue) * 100 : 0;
                    return (
                      <TableRow key={agent.employee_id}>
                        <TableCell className="font-medium">{agent.employee_name}</TableCell>
                        <TableCell className="text-right font-semibold">{fmt(agent.total_revenue)}</TableCell>
                        {costCategories.map(cat => (
                          <TableCell key={cat.key} className="text-right text-sm">
                            {cb && cb[cat.key] > 0 ? (
                              <span className="text-destructive">{fmt(cb[cat.key])}</span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        ))}
                        <TableCell className="text-right font-semibold text-destructive">{fmt(agent.total_costs)}</TableCell>
                        <TableCell className="text-right font-bold">
                          <span className={agent.margin >= 0 ? "text-green-600" : "text-destructive"}>{fmt(agent.margin)}</span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={marginPct >= 30 ? "default" : marginPct >= 15 ? "secondary" : "destructive"} className="text-xs">
                            {marginPct.toFixed(1)}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {/* Totals row */}
                  <TableRow className="border-t-2 font-bold">
                    <TableCell>Totale</TableCell>
                    <TableCell className="text-right">{fmt(totals.revenue)}</TableCell>
                    {costCategories.map(cat => (
                      <TableCell key={cat.key} className="text-right text-destructive">{fmt(totals[cat.key])}</TableCell>
                    ))}
                    <TableCell className="text-right text-destructive">{fmt(totals.costs)}</TableCell>
                    <TableCell className="text-right">
                      <span className={totals.margin >= 0 ? "text-green-600" : "text-destructive"}>{fmt(totals.margin)}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      {totals.revenue > 0 ? `${((totals.margin / totals.revenue) * 100).toFixed(1)}%` : "—"}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
