import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { 
  TrendingUp, 
  TrendingDown,
  Minus,
  Award,
  Target,
  BarChart3,
  Users,
  Printer
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend } from 'recharts';
import { FleetDevice, FleetStats } from '@/hooks/useMPSFleetStats';

interface FleetBenchmarkTabProps {
  devices: FleetDevice[];
  stats: FleetStats | null;
  isLoading?: boolean;
}

interface BenchmarkMetric {
  name: string;
  value: number;
  benchmark: number;
  unit: string;
  higherIsBetter: boolean;
}

export function FleetBenchmarkTab({ devices, stats, isLoading }: FleetBenchmarkTabProps) {
  const [compareBy, setCompareBy] = useState<'client' | 'model'>('client');

  // Calculate metrics
  const totalDevices = devices.length;
  const onlineRate = totalDevices > 0 ? (devices.filter(d => !d.is_offline).length / totalDevices) * 100 : 0;
  
  const avgTonerLevel = devices.length > 0
    ? devices.reduce((acc, d) => {
        const levels = [d.toner_black, d.toner_cyan, d.toner_magenta, d.toner_yellow].filter(l => l !== null && l !== undefined) as number[];
        return acc + (levels.length > 0 ? levels.reduce((a, b) => a + b, 0) / levels.length : 0);
      }, 0) / devices.length
    : 0;

  const avgPrintsPerDevice = devices.length > 0
    ? devices.reduce((acc, d) => acc + (d.counter_mono || 0) + (d.counter_color || 0), 0) / devices.length
    : 0;

  const colorRatio = devices.reduce((acc, d) => acc + (d.counter_color || 0), 0) / 
    Math.max(1, devices.reduce((acc, d) => acc + (d.counter_mono || 0) + (d.counter_color || 0), 0)) * 100;

  // Benchmark data (industry averages)
  const benchmarks: BenchmarkMetric[] = [
    { name: 'Uptime Rate', value: onlineRate, benchmark: 85, unit: '%', higherIsBetter: true },
    { name: 'Livello Toner Medio', value: avgTonerLevel, benchmark: 45, unit: '%', higherIsBetter: true },
    { name: 'Stampe/Dispositivo', value: Math.round(avgPrintsPerDevice), benchmark: 15000, unit: '', higherIsBetter: true },
    { name: 'Ratio Colore', value: colorRatio, benchmark: 35, unit: '%', higherIsBetter: false },
    { name: 'Dispositivi Critici', value: stats?.criticalToner || 0, benchmark: totalDevices * 0.1, unit: '', higherIsBetter: false },
  ];

  // Radar chart data
  const radarData = [
    { metric: 'Uptime', you: Math.min(100, onlineRate), benchmark: 85 },
    { metric: 'Toner', you: Math.min(100, avgTonerLevel), benchmark: 45 },
    { metric: 'Efficienza', you: Math.min(100, (avgPrintsPerDevice / 200)), benchmark: 75 },
    { metric: 'Costo/Stampa', you: 70, benchmark: 65 },
    { metric: 'Manutenzione', you: 85, benchmark: 70 },
  ];

  // Comparison by client or model
  const comparisonData = compareBy === 'client'
    ? Object.entries(
        devices.reduce((acc, d) => {
          const key = d.client_name || d.customer_description || 'Sconosciuto';
          if (!acc[key]) {
            acc[key] = { devices: 0, prints: 0, online: 0, avgToner: [] as number[] };
          }
          acc[key].devices++;
          acc[key].prints += (d.counter_mono || 0) + (d.counter_color || 0);
          if (!d.is_offline) acc[key].online++;
          const levels = [d.toner_black, d.toner_cyan, d.toner_magenta, d.toner_yellow].filter(l => l !== null && l !== undefined) as number[];
          if (levels.length > 0) acc[key].avgToner.push(levels.reduce((a, b) => a + b, 0) / levels.length);
          return acc;
        }, {} as Record<string, { devices: number; prints: number; online: number; avgToner: number[] }>)
      ).map(([name, data]) => ({
        name: name.length > 12 ? name.substring(0, 12) + '...' : name,
        fullName: name,
        devices: data.devices,
        prints: data.prints,
        uptime: Math.round((data.online / data.devices) * 100),
        avgToner: Math.round(data.avgToner.length > 0 ? data.avgToner.reduce((a, b) => a + b, 0) / data.avgToner.length : 0),
      })).sort((a, b) => b.prints - a.prints).slice(0, 8)
    : Object.entries(
        devices.reduce((acc, d) => {
          const key = d.product_model || 'Sconosciuto';
          if (!acc[key]) {
            acc[key] = { devices: 0, prints: 0, online: 0, avgToner: [] as number[] };
          }
          acc[key].devices++;
          acc[key].prints += (d.counter_mono || 0) + (d.counter_color || 0);
          if (!d.is_offline) acc[key].online++;
          const levels = [d.toner_black, d.toner_cyan, d.toner_magenta, d.toner_yellow].filter(l => l !== null && l !== undefined) as number[];
          if (levels.length > 0) acc[key].avgToner.push(levels.reduce((a, b) => a + b, 0) / levels.length);
          return acc;
        }, {} as Record<string, { devices: number; prints: number; online: number; avgToner: number[] }>)
      ).map(([name, data]) => ({
        name: name.length > 12 ? name.substring(0, 12) + '...' : name,
        fullName: name,
        devices: data.devices,
        prints: data.prints,
        uptime: Math.round((data.online / data.devices) * 100),
        avgToner: Math.round(data.avgToner.length > 0 ? data.avgToner.reduce((a, b) => a + b, 0) / data.avgToner.length : 0),
      })).sort((a, b) => b.prints - a.prints).slice(0, 8);

  // Top performers
  const topPerformers = [...devices]
    .map(d => ({
      ...d,
      score: ((!d.is_offline ? 30 : 0) + 
              (((d.toner_black || 0) + (d.toner_cyan || 0) + (d.toner_magenta || 0) + (d.toner_yellow || 0)) / 4 * 0.3) +
              Math.min(40, ((d.counter_mono || 0) + (d.counter_color || 0)) / 1000))
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const getBenchmarkStatus = (metric: BenchmarkMetric) => {
    const diff = metric.higherIsBetter 
      ? metric.value - metric.benchmark 
      : metric.benchmark - metric.value;
    
    if (diff > 5) return { status: 'excellent', icon: TrendingUp, color: 'text-green-600' };
    if (diff > -5) return { status: 'good', icon: Minus, color: 'text-amber-600' };
    return { status: 'below', icon: TrendingDown, color: 'text-red-600' };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overall Score */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-500" />
            Punteggio Complessivo Flotta
          </CardTitle>
          <CardDescription>
            Confronto con i benchmark di settore
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Radar Chart */}
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} />
                  <Radar name="La tua Flotta" dataKey="you" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.5} />
                  <Radar name="Benchmark" dataKey="benchmark" stroke="#9ca3af" fill="#9ca3af" fillOpacity={0.2} />
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            {/* Metrics List */}
            <div className="space-y-4">
              {benchmarks.map((metric, index) => {
                const status = getBenchmarkStatus(metric);
                const StatusIcon = status.icon;
                const progress = Math.min(100, (metric.value / (metric.benchmark * 1.5)) * 100);
                
                return (
                  <div key={index} className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">{metric.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">
                          {metric.value.toFixed(0)}{metric.unit}
                        </span>
                        <StatusIcon className={`h-4 w-4 ${status.color}`} />
                      </div>
                    </div>
                    <Progress value={progress} className="h-2" />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Benchmark: {metric.benchmark}{metric.unit}</span>
                      <span className={status.color}>
                        {status.status === 'excellent' ? 'Eccellente' : 
                         status.status === 'good' ? 'Nella media' : 'Sotto media'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Comparison Chart */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Confronto Performance
              </CardTitle>
              <CardDescription>
                Analisi comparativa per {compareBy === 'client' ? 'cliente' : 'modello'}
              </CardDescription>
            </div>
            <Select value={compareBy} onValueChange={(v) => setCompareBy(v as 'client' | 'model')}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="client">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Per Cliente
                  </div>
                </SelectItem>
                <SelectItem value="model">
                  <div className="flex items-center gap-2">
                    <Printer className="h-4 w-4" />
                    Per Modello
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 11 }} />
                <Tooltip 
                  formatter={(value: number, name: string) => {
                    if (name === 'uptime' || name === 'avgToner') return `${value}%`;
                    return value.toLocaleString();
                  }}
                  labelFormatter={(label) => {
                    const item = comparisonData.find(d => d.name === label);
                    return item?.fullName || label;
                  }}
                />
                <Legend />
                <Bar dataKey="prints" name="Stampe Totali" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Top Performers & Improvement Areas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Performers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              Top Performer
            </CardTitle>
            <CardDescription>
              Dispositivi con le migliori performance
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {topPerformers.map((device, index) => (
                <div key={device.id} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm
                    ${index === 0 ? 'bg-amber-500 text-white' : 
                      index === 1 ? 'bg-gray-400 text-white' : 
                      index === 2 ? 'bg-amber-700 text-white' : 'bg-muted text-muted-foreground'}`}>
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{device.product_model}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {device.client_name || device.customer_description || 'N/A'} • {device.serial_number}
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-green-500/10 text-green-600">
                    Score: {Math.round(device.score)}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Comparison Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              Dettaglio Confronto
            </CardTitle>
            <CardDescription>
              Metriche dettagliate per {compareBy === 'client' ? 'cliente' : 'modello'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2">Nome</th>
                    <th className="text-center py-2">Dispositivi</th>
                    <th className="text-center py-2">Uptime</th>
                    <th className="text-center py-2">Toner</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonData.slice(0, 6).map((item, index) => (
                    <tr key={index} className="border-b last:border-0">
                      <td className="py-2 font-medium" title={item.fullName}>{item.name}</td>
                      <td className="text-center py-2">{item.devices}</td>
                      <td className="text-center py-2">
                        <Badge variant="outline" className={
                          item.uptime >= 90 ? 'bg-green-500/10 text-green-600' :
                          item.uptime >= 70 ? 'bg-amber-500/10 text-amber-600' :
                          'bg-red-500/10 text-red-600'
                        }>
                          {item.uptime}%
                        </Badge>
                      </td>
                      <td className="text-center py-2">
                        <Badge variant="outline" className={
                          item.avgToner >= 50 ? 'bg-green-500/10 text-green-600' :
                          item.avgToner >= 20 ? 'bg-amber-500/10 text-amber-600' :
                          'bg-red-500/10 text-red-600'
                        }>
                          {item.avgToner}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
