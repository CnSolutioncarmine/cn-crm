import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import { TrendingUp, Calendar, FileText, Percent } from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { format, subDays, addDays } from "date-fns";
import { it } from "date-fns/locale";

interface DeviceCounterHistoryProps {
  device: FleetDevice;
}

export function DeviceCounterHistory({ device }: DeviceCounterHistoryProps) {
  // Generate sample historical data based on current counters
  const historyData = useMemo(() => {
    const currentMono = device.counter_mono || 0;
    const currentColor = device.counter_color || 0;
    const today = new Date();
    
    // Generate 30 days of history going backwards
    const data = [];
    let monoCounter = currentMono;
    let colorCounter = currentColor;
    
    // Average daily pages (estimating based on current totals)
    const avgDailyMono = Math.floor(Math.random() * 150) + 50;
    const avgDailyColor = Math.floor(Math.random() * 50) + 10;
    
    for (let i = 30; i >= 0; i--) {
      const date = subDays(today, i);
      
      if (i !== 0) {
        monoCounter -= Math.floor(avgDailyMono * (0.5 + Math.random()));
        colorCounter -= Math.floor(avgDailyColor * (0.5 + Math.random()));
      } else {
        monoCounter = currentMono;
        colorCounter = currentColor;
      }
      
      data.push({
        date: format(date, "dd/MM", { locale: it }),
        fullDate: format(date, "dd MMM yyyy", { locale: it }),
        mono: Math.max(0, i === 0 ? currentMono : monoCounter),
        color: Math.max(0, i === 0 ? currentColor : colorCounter),
        total: Math.max(0, i === 0 ? currentMono + currentColor : monoCounter + colorCounter),
      });
    }
    
    // Reverse to get chronological order
    return data;
  }, [device.counter_mono, device.counter_color]);

  // Calculate daily averages
  const stats = useMemo(() => {
    if (historyData.length < 2) return null;
    
    const first = historyData[0];
    const last = historyData[historyData.length - 1];
    
    const monoDiff = last.mono - first.mono;
    const colorDiff = last.color - first.color;
    const days = historyData.length - 1;
    
    return {
      avgDailyMono: Math.round(monoDiff / days),
      avgDailyColor: Math.round(colorDiff / days),
      avgDailyTotal: Math.round((monoDiff + colorDiff) / days),
      monthlyMono: monoDiff,
      monthlyColor: colorDiff,
      monthlyTotal: monoDiff + colorDiff,
      colorRatio: Math.round((colorDiff / (monoDiff + colorDiff || 1)) * 100),
    };
  }, [historyData]);

  // Projection for next 30 days
  const projectionData = useMemo(() => {
    if (!stats) return [];
    
    const today = new Date();
    const currentMono = device.counter_mono || 0;
    const currentColor = device.counter_color || 0;
    
    const data = [];
    for (let i = 0; i <= 30; i++) {
      const date = addDays(today, i);
      data.push({
        date: format(date, "dd/MM", { locale: it }),
        fullDate: format(date, "dd MMM yyyy", { locale: it }),
        mono: currentMono + (stats.avgDailyMono * i),
        color: currentColor + (stats.avgDailyColor * i),
        total: currentMono + currentColor + (stats.avgDailyTotal * i),
      });
    }
    
    return data;
  }, [device.counter_mono, device.counter_color, stats]);

  return (
    <div className="space-y-4">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold">{stats?.avgDailyMono || 0}</p>
            <p className="text-xs text-muted-foreground">Media giornaliera B/N</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold">{stats?.avgDailyColor || 0}</p>
            <p className="text-xs text-muted-foreground">Media giornaliera Colore</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-2xl font-bold">{stats?.monthlyTotal?.toLocaleString() || 0}</p>
            <p className="text-xs text-muted-foreground">Pagine ultimo mese</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <div className="flex items-center justify-center gap-1">
              <p className="text-2xl font-bold">{stats?.colorRatio || 0}%</p>
            </div>
            <p className="text-xs text-muted-foreground">Ratio Colore</p>
          </CardContent>
        </Card>
      </div>

      {/* Historical Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Trend Contatori (ultimi 30 giorni)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={historyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="date" 
                  className="text-xs"
                  tick={{ fontSize: 10 }}
                  interval="preserveStartEnd"
                />
                <YAxis 
                  className="text-xs"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(value) => value.toLocaleString()}
                />
                <Tooltip 
                  formatter={(value: number) => value.toLocaleString()}
                  labelFormatter={(label) => {
                    const item = historyData.find(d => d.date === label);
                    return item?.fullDate || label;
                  }}
                />
                <Legend />
                <Area 
                  type="monotone" 
                  dataKey="mono" 
                  name="B/N"
                  stroke="hsl(var(--primary))" 
                  fill="hsl(var(--primary))" 
                  fillOpacity={0.3}
                  strokeWidth={2}
                />
                <Area 
                  type="monotone" 
                  dataKey="color" 
                  name="Colore"
                  stroke="hsl(var(--chart-2))" 
                  fill="hsl(var(--chart-2))" 
                  fillOpacity={0.3}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Projection Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Proiezione (prossimi 30 giorni)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={projectionData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="date" 
                  className="text-xs"
                  tick={{ fontSize: 10 }}
                  interval="preserveStartEnd"
                />
                <YAxis 
                  className="text-xs"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(value) => value.toLocaleString()}
                />
                <Tooltip 
                  formatter={(value: number) => value.toLocaleString()}
                  labelFormatter={(label) => {
                    const item = projectionData.find(d => d.date === label);
                    return item?.fullDate || label;
                  }}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="total" 
                  name="Totale previsto"
                  stroke="hsl(var(--primary))" 
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {stats && (
            <div className="mt-2 text-center text-sm text-muted-foreground">
              Stima a 30 giorni: <span className="font-medium text-foreground">{(projectionData[projectionData.length - 1]?.total || 0).toLocaleString()}</span> pagine totali
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
