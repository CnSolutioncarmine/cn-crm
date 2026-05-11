import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  FileText, 
  TrendingUp, 
  TrendingDown,
  Printer,
  DollarSign,
  AlertTriangle,
  CheckCircle,
  BarChart3,
  PieChart,
  Activity
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RechartsPie, Pie, Cell, LineChart, Line, Legend, AreaChart, Area } from 'recharts';
import { FleetDevice } from '@/hooks/useMPSFleetStats';

interface FleetReportTabProps {
  devices: FleetDevice[];
  isLoading?: boolean;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export function FleetReportTab({ devices, isLoading }: FleetReportTabProps) {
  const [reportPeriod, setReportPeriod] = useState('month');

  // Calculate report data
  const totalDevices = devices.length;
  const onlineDevices = devices.filter(d => !d.is_offline).length;
  const offlineDevices = devices.filter(d => d.is_offline).length;
  
  const totalPrintsMono = devices.reduce((acc, d) => acc + (d.counter_mono || 0), 0);
  const totalPrintsColor = devices.reduce((acc, d) => acc + (d.counter_color || 0), 0);
  const totalPrints = totalPrintsMono + totalPrintsColor;

  // Device status distribution
  const statusData = [
    { name: 'Online', value: onlineDevices, color: '#10b981' },
    { name: 'Offline', value: offlineDevices, color: '#ef4444' },
  ].filter(d => d.value > 0);

  // Prints by client
  const printsByClient = devices.reduce((acc, device) => {
    const client = device.client_name || device.customer_description || 'Sconosciuto';
    if (!acc[client]) {
      acc[client] = { mono: 0, color: 0 };
    }
    acc[client].mono += device.counter_mono || 0;
    acc[client].color += device.counter_color || 0;
    return acc;
  }, {} as Record<string, { mono: number; color: number }>);

  const clientPrintsData = Object.entries(printsByClient)
    .map(([name, data]) => ({
      name: name.length > 15 ? name.substring(0, 15) + '...' : name,
      fullName: name,
      mono: data.mono,
      color: data.color,
      total: data.mono + data.color
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  // Toner consumption trend (simulated monthly data)
  const tonerTrendData = [
    { month: 'Gen', cyan: 85, magenta: 78, yellow: 82, black: 65 },
    { month: 'Feb', cyan: 72, magenta: 68, yellow: 75, black: 58 },
    { month: 'Mar', cyan: 65, magenta: 62, yellow: 68, black: 52 },
    { month: 'Apr', cyan: 58, magenta: 55, yellow: 60, black: 45 },
    { month: 'Mag', cyan: 52, magenta: 48, yellow: 55, black: 40 },
    { month: 'Giu', cyan: 45, magenta: 42, yellow: 48, black: 35 },
  ];

  // Device models distribution
  const modelDistribution = devices.reduce((acc, device) => {
    const model = device.product_model || 'Sconosciuto';
    acc[model] = (acc[model] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const modelData = Object.entries(modelDistribution)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  // Daily prints trend (simulated)
  const dailyPrintsData = Array.from({ length: 30 }, (_, i) => ({
    day: i + 1,
    mono: Math.floor(Math.random() * 5000) + 3000,
    color: Math.floor(Math.random() * 2000) + 1000,
  }));

  // KPIs
  const avgTonerLevel = devices.length > 0
    ? Math.round(devices.reduce((acc, d) => {
        const levels = [d.toner_black, d.toner_cyan, d.toner_magenta, d.toner_yellow].filter(l => l !== null && l !== undefined) as number[];
        return acc + (levels.length > 0 ? levels.reduce((a, b) => a + b, 0) / levels.length : 0);
      }, 0) / devices.length)
    : 0;

  const criticalDevices = devices.filter(d => 
    (d.toner_black !== null && d.toner_black < 10) || 
    (d.toner_cyan !== null && d.toner_cyan < 10) || 
    (d.toner_magenta !== null && d.toner_magenta < 10) || 
    (d.toner_yellow !== null && d.toner_yellow < 10)
  ).length;

  const colorRatio = totalPrints > 0 ? Math.round((totalPrintsColor / totalPrints) * 100) : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Report Controls */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between">
        <div className="flex gap-2">
          <Select value={reportPeriod} onValueChange={setReportPeriod}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Ultima Settimana</SelectItem>
              <SelectItem value="month">Ultimo Mese</SelectItem>
              <SelectItem value="quarter">Ultimo Trimestre</SelectItem>
              <SelectItem value="year">Ultimo Anno</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <FileText className="h-4 w-4 mr-2" />
            Esporta PDF
          </Button>
        </div>
      </div>

      {/* Executive Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Riepilogo Esecutivo
          </CardTitle>
          <CardDescription>
            Panoramica delle performance della flotta nel periodo selezionato
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-3xl font-bold text-primary">{totalDevices}</div>
              <div className="text-sm text-muted-foreground">Dispositivi Totali</div>
              <div className="flex items-center justify-center gap-1 mt-1">
                <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600">
                  {onlineDevices} online
                </Badge>
              </div>
            </div>
            
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-3xl font-bold text-primary">
                {totalPrints.toLocaleString()}
              </div>
              <div className="text-sm text-muted-foreground">Stampe Totali</div>
              <div className="flex items-center justify-center gap-1 mt-1 text-xs text-muted-foreground">
                <TrendingUp className="h-3 w-3 text-green-500" />
                +12% vs periodo precedente
              </div>
            </div>
            
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-3xl font-bold text-primary">{avgTonerLevel}%</div>
              <div className="text-sm text-muted-foreground">Livello Toner Medio</div>
              <div className="flex items-center justify-center gap-1 mt-1">
                <Badge variant="outline" className="text-xs bg-red-500/10 text-red-600">
                  {criticalDevices} critici
                </Badge>
              </div>
            </div>
            
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-3xl font-bold text-primary">{colorRatio}%</div>
              <div className="text-sm text-muted-foreground">Ratio Colore</div>
              <div className="flex items-center justify-center gap-1 mt-1 text-xs text-muted-foreground">
                <TrendingDown className="h-3 w-3 text-green-500" />
                -3% vs periodo precedente
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Prints by Client */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Printer className="h-4 w-4" />
              Stampe per Cliente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={clientPrintsData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip 
                    formatter={(value: number) => value.toLocaleString()}
                    labelFormatter={(label) => {
                      const item = clientPrintsData.find(d => d.name === label);
                      return item?.fullName || label;
                    }}
                  />
                  <Legend />
                  <Bar dataKey="mono" name="B/N" fill="#64748b" stackId="a" />
                  <Bar dataKey="color" name="Colore" fill="#3b82f6" stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <PieChart className="h-4 w-4" />
              Distribuzione Stato Dispositivi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPie>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value, percent }) => `${name}: ${value} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </RechartsPie>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Toner Consumption Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Trend Consumo Toner
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={tonerTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip formatter={(value) => `${value}%`} />
                  <Legend />
                  <Line type="monotone" dataKey="black" name="Nero" stroke="#1f2937" strokeWidth={2} />
                  <Line type="monotone" dataKey="cyan" name="Cyan" stroke="#06b6d4" strokeWidth={2} />
                  <Line type="monotone" dataKey="magenta" name="Magenta" stroke="#ec4899" strokeWidth={2} />
                  <Line type="monotone" dataKey="yellow" name="Giallo" stroke="#eab308" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Model Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Printer className="h-4 w-4" />
              Distribuzione Modelli
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPie>
                  <Pie
                    data={modelData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {modelData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </RechartsPie>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Prints Trend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Trend Stampe Giornaliere (Ultimo Mese)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyPrintsData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip formatter={(value: number) => value.toLocaleString()} />
                <Legend />
                <Area type="monotone" dataKey="mono" name="B/N" stroke="#64748b" fill="#64748b" fillOpacity={0.3} />
                <Area type="monotone" dataKey="color" name="Colore" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Key Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">📊 Insights Chiave</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3 p-3 bg-green-500/10 rounded-lg">
              <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
              <div>
                <div className="font-medium">Uptime Eccellente</div>
                <div className="text-sm text-muted-foreground">
                  Il {totalDevices > 0 ? Math.round((onlineDevices / totalDevices) * 100) : 0}% dei dispositivi è online, 
                  superiore alla media del settore (85%)
                </div>
              </div>
            </div>
            
            <div className="flex items-start gap-3 p-3 bg-blue-500/10 rounded-lg">
              <TrendingDown className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <div className="font-medium">Riduzione Stampe Colore</div>
                <div className="text-sm text-muted-foreground">
                  Il ratio colore è sceso del 3%, indicando un'ottimizzazione dei costi di stampa
                </div>
              </div>
            </div>
            
            <div className="flex items-start gap-3 p-3 bg-amber-500/10 rounded-lg">
              <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
              <div>
                <div className="font-medium">Attenzione Toner</div>
                <div className="text-sm text-muted-foreground">
                  {criticalDevices} dispositivi richiedono rifornimento urgente di toner
                </div>
              </div>
            </div>
            
            <div className="flex items-start gap-3 p-3 bg-purple-500/10 rounded-lg">
              <DollarSign className="h-5 w-5 text-purple-600 mt-0.5" />
              <div>
                <div className="font-medium">Opportunità di Risparmio</div>
                <div className="text-sm text-muted-foreground">
                  Consolidando i dispositivi a basso utilizzo si potrebbero risparmiare circa €{Math.round(devices.length * 15)}/mese
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
