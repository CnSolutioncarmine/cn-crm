import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
  Area,
  AreaChart
} from "recharts";
import { format, subMonths, startOfMonth, endOfMonth, parseISO, isWithinInterval } from "date-fns";
import { it } from "date-fns/locale";
import { TrendingUp, BarChart3 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ConsumptionChartProps {
  readings: any[];
  showColorCounter: boolean;
  className?: string;
}

export function MachineConsumptionChart({ readings, showColorCounter, className = "" }: ConsumptionChartProps) {
  const chartData = useMemo(() => {
    if (readings.length === 0) return [];

    // Get last 12 months of data
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, i) => {
      const date = subMonths(now, 11 - i);
      return {
        month: format(date, "MMM yy", { locale: it }),
        start: startOfMonth(date),
        end: endOfMonth(date),
        bw: 0,
        color: 0,
        total: 0,
        readings: 0,
      };
    });

    // Aggregate readings by month
    readings.forEach(reading => {
      const readingDate = parseISO(reading.reading_date);
      const monthIndex = months.findIndex(m => 
        isWithinInterval(readingDate, { start: m.start, end: m.end })
      );
      
      if (monthIndex !== -1 && reading.delta_bw !== null) {
        months[monthIndex].bw += reading.delta_bw || 0;
        months[monthIndex].color += reading.delta_color || 0;
        months[monthIndex].total += (reading.delta_bw || 0) + (reading.delta_color || 0);
        months[monthIndex].readings++;
      }
    });

    return months.filter(m => m.readings > 0 || months.indexOf(m) >= months.length - 6);
  }, [readings]);

  const trendData = useMemo(() => {
    if (chartData.length < 2) return { bwTrend: 0, colorTrend: 0 };
    
    const lastMonth = chartData[chartData.length - 1];
    const prevMonth = chartData[chartData.length - 2];
    
    const bwTrend = prevMonth.bw > 0 
      ? ((lastMonth.bw - prevMonth.bw) / prevMonth.bw) * 100 
      : 0;
    const colorTrend = prevMonth.color > 0 
      ? ((lastMonth.color - prevMonth.color) / prevMonth.color) * 100 
      : 0;
    
    return { bwTrend, colorTrend };
  }, [chartData]);

  const avgMonthlyBw = useMemo(() => {
    if (chartData.length === 0) return 0;
    const total = chartData.reduce((sum, m) => sum + m.bw, 0);
    return Math.round(total / chartData.filter(m => m.bw > 0).length || 1);
  }, [chartData]);

  const avgMonthlyColor = useMemo(() => {
    if (chartData.length === 0) return 0;
    const total = chartData.reduce((sum, m) => sum + m.color, 0);
    return Math.round(total / chartData.filter(m => m.color > 0).length || 1);
  }, [chartData]);

  if (readings.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4" />
            Consumo Copie
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">
            Nessun dato disponibile per generare il grafico
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-4 w-4" />
          Consumo Copie
        </CardTitle>
        <CardDescription className="text-xs">
          Trend mensile produzione copie
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="text-center p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
            <div className="text-lg font-bold">{avgMonthlyBw.toLocaleString()}</div>
            <div className="text-xs text-muted-foreground">Media B/N/mese</div>
          </div>
          {showColorCounter && (
            <div className="text-center p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
              <div className="text-lg font-bold text-blue-600">{avgMonthlyColor.toLocaleString()}</div>
              <div className="text-xs text-blue-700 dark:text-blue-400">Media Colore/mese</div>
            </div>
          )}
          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className={`text-lg font-bold flex items-center justify-center gap-1 ${trendData.bwTrend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              <TrendingUp className={`h-4 w-4 ${trendData.bwTrend < 0 ? 'rotate-180' : ''}`} />
              {Math.abs(trendData.bwTrend).toFixed(0)}%
            </div>
            <div className="text-xs text-muted-foreground">Trend B/N</div>
          </div>
          {showColorCounter && (
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <div className={`text-lg font-bold flex items-center justify-center gap-1 ${trendData.colorTrend >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                <TrendingUp className={`h-4 w-4 ${trendData.colorTrend < 0 ? 'rotate-180' : ''}`} />
                {Math.abs(trendData.colorTrend).toFixed(0)}%
              </div>
              <div className="text-xs text-muted-foreground">Trend Colore</div>
            </div>
          )}
        </div>

        <Tabs defaultValue="area" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="area">Area</TabsTrigger>
            <TabsTrigger value="bar">Barre</TabsTrigger>
          </TabsList>
          
          <TabsContent value="area" className="pt-4">
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 11 }} 
                  className="text-muted-foreground"
                />
                <YAxis 
                  tick={{ fontSize: 11 }} 
                  tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}
                  className="text-muted-foreground"
                />
                <Tooltip 
                  formatter={(value: number) => value.toLocaleString()}
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px'
                  }}
                />
                <Legend />
                <Area 
                  type="monotone" 
                  dataKey="bw" 
                  name="B/N" 
                  stroke="hsl(var(--foreground))" 
                  fill="hsl(var(--foreground) / 0.2)" 
                  strokeWidth={2}
                />
                {showColorCounter && (
                  <Area 
                    type="monotone" 
                    dataKey="color" 
                    name="Colore" 
                    stroke="hsl(var(--primary))" 
                    fill="hsl(var(--primary) / 0.2)" 
                    strokeWidth={2}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </TabsContent>
          
          <TabsContent value="bar" className="pt-4">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 11 }}
                  className="text-muted-foreground"
                />
                <YAxis 
                  tick={{ fontSize: 11 }} 
                  tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}
                  className="text-muted-foreground"
                />
                <Tooltip 
                  formatter={(value: number) => value.toLocaleString()}
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px'
                  }}
                />
                <Legend />
                <Bar dataKey="bw" name="B/N" fill="hsl(var(--foreground))" radius={[4, 4, 0, 0]} />
                {showColorCounter && (
                  <Bar dataKey="color" name="Colore" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
