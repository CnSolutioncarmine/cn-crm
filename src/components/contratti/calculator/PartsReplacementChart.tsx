import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  ReferenceLine,
  Cell
} from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartConfig } from "@/components/ui/chart";
import { Package } from "lucide-react";

interface KitBreakdown {
  kitCode: string;
  category: string;
  price: number;
  yield: number;
  replacements: number;
  cost: number;
  isColorOnly: boolean;
}

interface PartsReplacementChartProps {
  breakdown: KitBreakdown[];
  totalCopiesMono: number;
  totalCopiesColor: number;
  durationMonths: number;
}

interface ChartDataPoint {
  month: number;
  cumulativeCopies: number;
  cumulativeCost: number;
  replacements: {
    kitCode: string;
    category: string;
    price: number;
    replacementNumber: number;
  }[];
}

// Generate color palette for kits
const KIT_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

export function PartsReplacementChart({
  breakdown,
  totalCopiesMono,
  totalCopiesColor,
  durationMonths,
}: PartsReplacementChartProps) {
  const totalCopies = totalCopiesMono + totalCopiesColor;
  const monthlyAverage = totalCopies / durationMonths;

  // Calculate chart data with replacement milestones
  const chartData = useMemo(() => {
    if (!breakdown || breakdown.length === 0 || totalCopies === 0) return [];

    // Create data points for each month
    const data: ChartDataPoint[] = [];
    let cumulativeCost = 0;

    // Track last replacement copy count for each kit
    const kitLastReplacement: Record<string, number> = {};
    breakdown.forEach(kit => {
      kitLastReplacement[kit.kitCode] = 0;
    });

    for (let month = 1; month <= durationMonths; month++) {
      const cumulativeCopies = Math.round(monthlyAverage * month);
      const replacementsThisMonth: ChartDataPoint["replacements"] = [];

      // Check each kit for replacements this month
      breakdown.forEach(kit => {
        if (kit.yield <= 0) return;
        
        // How many total replacements should have happened by this copy count
        const relevantCopies = kit.isColorOnly 
          ? Math.round((totalCopiesColor / totalCopies) * cumulativeCopies)
          : cumulativeCopies;
        const totalReplacements = Math.floor(relevantCopies / kit.yield);
        
        // How many replacements happened in previous months
        const prevCopies = kit.isColorOnly
          ? Math.round((totalCopiesColor / totalCopies) * (monthlyAverage * (month - 1)))
          : Math.round(monthlyAverage * (month - 1));
        const prevReplacements = Math.floor(prevCopies / kit.yield);
        
        // New replacements this month
        const newReplacements = totalReplacements - prevReplacements;
        
        for (let i = 0; i < newReplacements; i++) {
          cumulativeCost += kit.price;
          replacementsThisMonth.push({
            kitCode: kit.kitCode,
            category: kit.category,
            price: kit.price,
            replacementNumber: prevReplacements + i + 1,
          });
        }
      });

      data.push({
        month,
        cumulativeCopies,
        cumulativeCost,
        replacements: replacementsThisMonth,
      });
    }

    return data;
  }, [breakdown, totalCopies, totalCopiesColor, durationMonths, monthlyAverage]);

  // Create chart config for each kit
  const chartConfig = useMemo((): ChartConfig => {
    const config: ChartConfig = {
      cumulativeCost: {
        label: "Costo Cumulativo",
        color: "hsl(var(--primary))",
      },
    };
    
    breakdown.forEach((kit, idx) => {
      config[kit.kitCode] = {
        label: kit.kitCode,
        color: KIT_COLORS[idx % KIT_COLORS.length],
      };
    });
    
    return config;
  }, [breakdown]);

  // Calculate replacement milestones for reference lines
  const milestones = useMemo(() => {
    const result: { copies: number; kitCode: string; category: string; replacementNum: number }[] = [];
    
    breakdown.forEach(kit => {
      if (kit.yield <= 0) return;
      
      for (let i = 1; i <= kit.replacements; i++) {
        const copies = kit.yield * i;
        result.push({
          copies,
          kitCode: kit.kitCode,
          category: kit.category,
          replacementNum: i,
        });
      }
    });
    
    return result.sort((a, b) => a.copies - b.copies);
  }, [breakdown]);

  if (!breakdown || breakdown.length === 0 || totalCopies === 0) {
    return null;
  }

  const hasAnyReplacements = breakdown.some(kit => kit.replacements > 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Package className="h-5 w-5" />
          Progressione Costi Ricambi nel Tempo
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ChartContainer config={chartConfig} className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="month" 
                  tickFormatter={(value) => `M${value}`}
                  className="text-xs"
                  label={{ value: 'Mesi', position: 'insideBottom', offset: -10 }}
                />
                <YAxis 
                  tickFormatter={(value) => `€${value}`}
                  className="text-xs"
                  label={{ value: 'Costo Cumulativo (€)', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    
                    const data = payload[0].payload as ChartDataPoint;
                    
                    return (
                      <div className="bg-background border rounded-lg shadow-lg p-3 space-y-2">
                        <p className="font-medium">Mese {label}</p>
                        <p className="text-sm text-muted-foreground">
                          Copie cumulative: {data.cumulativeCopies.toLocaleString()}
                        </p>
                        <p className="text-sm font-semibold text-primary">
                          Costo cumulativo: €{data.cumulativeCost.toFixed(0)}
                        </p>
                        {data.replacements.length > 0 && (
                          <div className="border-t pt-2 mt-2">
                            <p className="text-xs font-medium mb-1">Sostituzioni questo mese:</p>
                            {data.replacements.map((r, idx) => (
                              <p key={idx} className="text-xs text-muted-foreground">
                                • {r.kitCode} (#{r.replacementNumber}) - €{r.price}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar 
                  dataKey="cumulativeCost" 
                  name="Costo Cumulativo"
                  radius={[4, 4, 0, 0]}
                >
                  {chartData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={entry.replacements.length > 0 
                        ? "hsl(var(--chart-1))" 
                        : "hsl(var(--muted-foreground) / 0.3)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </div>

        {/* Milestones Legend */}
        {milestones.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-sm font-medium">Punti di Sostituzione:</p>
            <div className="flex flex-wrap gap-2">
              {milestones.map((m, idx) => (
                <div 
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2 py-1 bg-muted rounded-md text-xs"
                >
                  <div 
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: KIT_COLORS[breakdown.findIndex(k => k.kitCode === m.kitCode) % KIT_COLORS.length] }}
                  />
                  <span className="font-medium">{m.kitCode}</span>
                  <span className="text-muted-foreground">@ {(m.copies / 1000).toFixed(0)}k pag</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!hasAnyReplacements && (
          <div className="mt-4 p-3 bg-muted/50 rounded-lg text-center">
            <p className="text-sm text-muted-foreground">
              Con il volume previsto di {totalCopies.toLocaleString()} copie, 
              nessun kit raggiunge la resa minima per la sostituzione.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
