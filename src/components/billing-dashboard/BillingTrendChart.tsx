import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Legend, ReferenceLine, Cell } from "recharts";
import { BillingPrediction } from "@/hooks/useBillingPredictions";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3 } from "lucide-react";

interface BillingTrendChartProps {
  predictions: BillingPrediction[];
  isLoading: boolean;
}

const chartConfig = {
  fee: {
    label: "Canone",
    color: "hsl(var(--primary))"
  },
  excess: {
    label: "Eccedenze Attuali",
    color: "hsl(var(--chart-2))"
  },
  predicted: {
    label: "Eccedenze Previste",
    color: "hsl(var(--chart-3))"
  }
};

export function BillingTrendChart({ predictions, isLoading }: BillingTrendChartProps) {
  const chartData = useMemo(() => {
    // Group by risk level for summary view
    const byRisk = {
      critical: { fee: 0, currentExcess: 0, predictedExcess: 0, count: 0 },
      warning: { fee: 0, currentExcess: 0, predictedExcess: 0, count: 0 },
      attention: { fee: 0, currentExcess: 0, predictedExcess: 0, count: 0 },
      ok: { fee: 0, currentExcess: 0, predictedExcess: 0, count: 0 }
    };

    for (const p of predictions) {
      const currentExcessBw = Math.max(0, p.current_produced_bw - p.included_bw);
      const currentExcessColor = Math.max(0, p.current_produced_color - p.included_color);
      const currentExcessAmount = (currentExcessBw * p.price_bw) + (currentExcessColor * p.price_color);

      byRisk[p.risk_level].fee += p.is_financed ? 0 : p.fee_amount;
      byRisk[p.risk_level].currentExcess += currentExcessAmount;
      byRisk[p.risk_level].predictedExcess += Math.max(0, p.total_excess_amount - currentExcessAmount);
      byRisk[p.risk_level].count++;
    }

    return [
      { 
        name: 'Critici', 
        fee: byRisk.critical.fee, 
        excess: byRisk.critical.currentExcess,
        predicted: byRisk.critical.predictedExcess,
        count: byRisk.critical.count,
        color: 'hsl(var(--destructive))'
      },
      { 
        name: 'Attenzione', 
        fee: byRisk.warning.fee, 
        excess: byRisk.warning.currentExcess,
        predicted: byRisk.warning.predictedExcess,
        count: byRisk.warning.count,
        color: 'hsl(38 92% 50%)' // amber
      },
      { 
        name: 'Monitorare', 
        fee: byRisk.attention.fee, 
        excess: byRisk.attention.currentExcess,
        predicted: byRisk.attention.predictedExcess,
        count: byRisk.attention.count,
        color: 'hsl(221 83% 53%)' // blue
      },
      { 
        name: 'OK', 
        fee: byRisk.ok.fee, 
        excess: byRisk.ok.currentExcess,
        predicted: byRisk.ok.predictedExcess,
        count: byRisk.ok.count,
        color: 'hsl(142 76% 36%)' // green
      }
    ].filter(d => d.count > 0);
  }, [predictions]);

  const totals = useMemo(() => {
    return {
      fee: predictions.reduce((sum, p) => sum + (p.is_financed ? 0 : p.fee_amount), 0),
      excess: predictions.reduce((sum, p) => sum + p.total_excess_amount, 0),
      total: predictions.reduce((sum, p) => sum + p.total_invoice_amount, 0)
    };
  }, [predictions]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Riepilogo Fatturazione per Rischio
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Riepilogo Fatturazione per Rischio
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-[300px] text-muted-foreground">
          Nessun dato disponibile
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Riepilogo Fatturazione per Rischio
          </CardTitle>
          <div className="flex gap-4 text-sm">
            <div className="text-center">
              <div className="text-muted-foreground">Canoni</div>
              <div className="font-semibold">{formatCurrency(totals.fee)}</div>
            </div>
            <div className="text-center">
              <div className="text-muted-foreground">Eccedenze</div>
              <div className="font-semibold text-amber-600">{formatCurrency(totals.excess)}</div>
            </div>
            <div className="text-center">
              <div className="text-muted-foreground">Totale</div>
              <div className="font-semibold text-primary">{formatCurrency(totals.total)}</div>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <BarChart data={chartData} layout="vertical" margin={{ left: 20, right: 20 }}>
            <XAxis 
              type="number" 
              tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`}
            />
            <YAxis 
              type="category" 
              dataKey="name" 
              width={80}
              tick={{ fontSize: 12 }}
            />
            <ChartTooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const data = payload[0].payload;
                return (
                  <div className="rounded-lg border bg-background p-3 shadow-sm">
                    <div className="font-medium mb-2">{data.name} ({data.count} contratti)</div>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Canoni:</span>
                        <span>{formatCurrency(data.fee)}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Eccedenze attuali:</span>
                        <span>{formatCurrency(data.excess)}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Eccedenze previste:</span>
                        <span>{formatCurrency(data.predicted)}</span>
                      </div>
                      <div className="flex justify-between gap-4 font-medium pt-1 border-t">
                        <span>Totale:</span>
                        <span>{formatCurrency(data.fee + data.excess + data.predicted)}</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            <Legend />
            <Bar dataKey="fee" name="Canone" stackId="a" fill="hsl(var(--primary))" radius={[0, 0, 0, 0]} />
            <Bar dataKey="excess" name="Eccedenze Attuali" stackId="a" fill="hsl(var(--chart-2))" radius={[0, 0, 0, 0]} />
            <Bar dataKey="predicted" name="Eccedenze Previste" stackId="a" fill="hsl(var(--chart-3))" radius={[4, 4, 4, 4]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
