import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Calculator, TrendingDown, TrendingUp } from "lucide-react";

// Default cost assumptions (overridable per device in the future)
const DEFAULT_COST_BW_PAGE = 0.005; // €0.005 per B/W page
const DEFAULT_COST_COLOR_PAGE = 0.04; // €0.04 per color page
const DEFAULT_TONER_BW_COST = 25; // € per toner BW
const DEFAULT_TONER_BW_YIELD = 3000; // pages per toner BW
const DEFAULT_TONER_COLOR_COST = 40;
const DEFAULT_TONER_COLOR_YIELD = 2500;

export default function TCOCalculator() {
  const [costBW, setCostBW] = useState(DEFAULT_COST_BW_PAGE);
  const [costColor, setCostColor] = useState(DEFAULT_COST_COLOR_PAGE);
  const [searchTerm, setSearchTerm] = useState("");

  const { data: devices = [] } = useQuery({
    queryKey: ["mps-devices-tco"],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache").select("mps_device_id, serial_number, product_brand, product_model, customer_description, counter_mono, counter_color, created_at");
      return data || [];
    },
  });

  // Get linked machines with purchase cost
  const { data: machines = [] } = useQuery({
    queryKey: ["machines-tco"],
    queryFn: async () => {
      const { data } = await supabase.from("machines").select("id, serial_number, purchase_cost, installation_date, mps_device_id");
      return data || [];
    },
  });

  const tcoData = useMemo(() => {
    return devices.map((d: any) => {
      const linkedMachine = machines.find((m: any) => m.mps_device_id === d.mps_device_id || m.serial_number === d.serial_number);
      const purchaseCost = linkedMachine?.purchase_cost || 0;
      const installDate = linkedMachine?.installation_date || d.created_at;
      const monthsActive = installDate
        ? Math.max(1, Math.round((Date.now() - new Date(installDate).getTime()) / (1000 * 60 * 60 * 24 * 30)))
        : 12;

      const totalMono = d.counter_mono || 0;
      const totalColor = d.counter_color || 0;
      const totalPages = totalMono + totalColor;

      const tonerCostBW = totalMono > 0 ? (totalMono / DEFAULT_TONER_BW_YIELD) * DEFAULT_TONER_BW_COST : 0;
      const tonerCostColor = totalColor > 0 ? (totalColor / DEFAULT_TONER_COLOR_YIELD) * DEFAULT_TONER_COLOR_COST : 0;
      const totalTonerCost = tonerCostBW + tonerCostColor;

      const totalCost = purchaseCost + totalTonerCost;
      const costPerPage = totalPages > 0 ? totalCost / totalPages : 0;
      const costPerMonth = monthsActive > 0 ? totalCost / monthsActive : 0;
      const pagesPerMonth = monthsActive > 0 ? totalPages / monthsActive : 0;

      return {
        id: d.mps_device_id,
        serial: d.serial_number || "—",
        brand: d.product_brand,
        model: d.product_model || "—",
        client: d.customer_description || "—",
        purchaseCost,
        totalMono,
        totalColor,
        totalPages,
        totalTonerCost: Math.round(totalTonerCost),
        totalCost: Math.round(totalCost),
        costPerPage: costPerPage.toFixed(4),
        costPerMonth: Math.round(costPerMonth),
        pagesPerMonth: Math.round(pagesPerMonth),
        monthsActive,
      };
    }).sort((a, b) => b.totalCost - a.totalCost);
  }, [devices, machines, costBW, costColor]);

  const filtered = tcoData.filter(d =>
    !searchTerm || d.model.toLowerCase().includes(searchTerm.toLowerCase()) || d.serial.toLowerCase().includes(searchTerm.toLowerCase()) || d.client.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totals = useMemo(() => ({
    totalCost: filtered.reduce((s, d) => s + d.totalCost, 0),
    totalPages: filtered.reduce((s, d) => s + d.totalPages, 0),
    avgCostPerPage: filtered.length > 0 ? (filtered.reduce((s, d) => s + parseFloat(d.costPerPage), 0) / filtered.length).toFixed(4) : "0",
    avgPagesPerMonth: filtered.length > 0 ? Math.round(filtered.reduce((s, d) => s + d.pagesPerMonth, 0) / filtered.length) : 0,
  }), [filtered]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Calculator className="h-5 w-5" />Calcolatore TCO
        </h3>
        <Input placeholder="Cerca dispositivo..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="max-w-xs" />
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="pt-4 pb-3">
          <div className="text-2xl font-bold">€{totals.totalCost.toLocaleString()}</div>
          <div className="text-xs text-muted-foreground">Costo totale fleet</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <div className="text-2xl font-bold">{totals.totalPages.toLocaleString()}</div>
          <div className="text-xs text-muted-foreground">Pagine totali</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <div className="text-2xl font-bold">€{totals.avgCostPerPage}</div>
          <div className="text-xs text-muted-foreground">Costo/pagina medio</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <div className="text-2xl font-bold">{totals.avgPagesPerMonth.toLocaleString()}</div>
          <div className="text-xs text-muted-foreground">Pagine/mese medio</div>
        </CardContent></Card>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="pt-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dispositivo</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead className="text-right">Acquisto</TableHead>
                  <TableHead className="text-right">Consumabili</TableHead>
                  <TableHead className="text-right">TCO</TableHead>
                  <TableHead className="text-right">€/pagina</TableHead>
                  <TableHead className="text-right">€/mese</TableHead>
                  <TableHead className="text-right">Pag/mese</TableHead>
                  <TableHead className="text-right">Mesi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.slice(0, 50).map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <div className="text-sm font-medium">{d.model}</div>
                      <div className="text-xs text-muted-foreground">{d.serial}</div>
                    </TableCell>
                    <TableCell className="text-sm max-w-[140px] truncate">{d.client}</TableCell>
                    <TableCell className="text-right text-sm">€{d.purchaseCost.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-sm">€{d.totalTonerCost.toLocaleString()}</TableCell>
                    <TableCell className="text-right font-medium">€{d.totalCost.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={parseFloat(d.costPerPage) > 0.03 ? "destructive" : "secondary"} className="text-xs font-mono">
                        €{d.costPerPage}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-sm">€{d.costPerMonth}</TableCell>
                    <TableCell className="text-right text-sm">{d.pagesPerMonth.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">{d.monthsActive}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            * TCO stimato basato su costi toner medi (B/N: €{DEFAULT_TONER_BW_COST}/{DEFAULT_TONER_BW_YIELD}pag, Colore: €{DEFAULT_TONER_COLOR_COST}/{DEFAULT_TONER_COLOR_YIELD}pag). Il costo acquisto è preso dal MIF se collegato.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
