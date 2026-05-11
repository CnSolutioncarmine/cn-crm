import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  FileText, 
  Download, 
  BarChart3, 
  PieChart, 
  TrendingUp,
  Printer,
  Calendar,
  Filter
} from "lucide-react";
import { FleetDevice, FleetStats } from "@/hooks/useMPSFleetStats";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line
} from "recharts";

interface FleetReportsTabProps {
  devices: FleetDevice[];
  stats: FleetStats;
  isLoading?: boolean;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

export function FleetReportsTab({ devices, stats, isLoading }: FleetReportsTabProps) {
  const [reportPeriod, setReportPeriod] = useState("month");
  const [reportType, setReportType] = useState("overview");

  // Prepare data for charts
  const statusData = [
    { name: 'Online', value: stats.onlineDevices, color: '#22c55e' },
    { name: 'Offline', value: stats.offlineDevices, color: '#ef4444' },
  ];

  const tonerStatusData = [
    { name: 'Critico (<10%)', value: stats.criticalToner, color: '#ef4444' },
    { name: 'Basso (10-20%)', value: stats.lowToner, color: '#f59e0b' },
    { name: 'OK (>20%)', value: stats.totalDevices - stats.criticalToner - stats.lowToner, color: '#22c55e' },
  ];

  // Group by client
  const clientData = Object.entries(stats.devicesByClient)
    .map(([name, count]) => ({ name: name.substring(0, 20), count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Group by model
  const modelData = Object.entries(stats.devicesByModel)
    .map(([name, count]) => ({ name: name.substring(0, 15), count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Simulated monthly trend data
  const trendData = [
    { month: 'Gen', pages: Math.round(stats.totalPages * 0.08) },
    { month: 'Feb', pages: Math.round(stats.totalPages * 0.09) },
    { month: 'Mar', pages: Math.round(stats.totalPages * 0.10) },
    { month: 'Apr', pages: Math.round(stats.totalPages * 0.08) },
    { month: 'Mag', pages: Math.round(stats.totalPages * 0.09) },
    { month: 'Giu', pages: Math.round(stats.totalPages * 0.07) },
  ];

  const handleExportPdf = () => {
    // TODO: Implement PDF export
    console.log("Export PDF report");
  };

  const handleExportExcel = () => {
    // TODO: Implement Excel export
    console.log("Export Excel report");
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          Caricamento report...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Report Controls */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Report Fleet
              </CardTitle>
              <CardDescription>
                Analisi e statistiche del parco stampanti
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select value={reportPeriod} onValueChange={setReportPeriod}>
                <SelectTrigger className="w-[140px]">
                  <Calendar className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="week">Settimana</SelectItem>
                  <SelectItem value="month">Mese</SelectItem>
                  <SelectItem value="quarter">Trimestre</SelectItem>
                  <SelectItem value="year">Anno</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={handleExportPdf}>
                <FileText className="h-4 w-4 mr-2" />
                PDF
              </Button>
              <Button variant="outline" onClick={handleExportExcel}>
                <Download className="h-4 w-4 mr-2" />
                Excel
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Device Status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Stato Dispositivi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPie>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </RechartsPie>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-4 mt-2">
              {statusData.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-sm">{item.name}: {item.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Toner Status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Stato Toner</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPie>
                  <Pie
                    data={tonerStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${value}`}
                  >
                    {tonerStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </RechartsPie>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-center gap-4 mt-2">
              {tonerStatusData.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-sm">{item.name}: {item.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Devices by Client */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dispositivi per Cliente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={clientData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Devices by Model */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dispositivi per Modello</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={80} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Page Volume Trend */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Trend Volume Pagine
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(value: number) => [value.toLocaleString(), 'Pagine']} />
                  <Line 
                    type="monotone" 
                    dataKey="pages" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--primary))' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Summary Stats */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Riepilogo Statistiche</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <Printer className="h-6 w-6 mx-auto text-primary mb-2" />
              <p className="text-2xl font-bold">{stats.totalDevices}</p>
              <p className="text-sm text-muted-foreground">Dispositivi Totali</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <FileText className="h-6 w-6 mx-auto text-blue-500 mb-2" />
              <p className="text-2xl font-bold">{stats.totalPages.toLocaleString()}</p>
              <p className="text-sm text-muted-foreground">Pagine Totali</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <PieChart className="h-6 w-6 mx-auto text-green-500 mb-2" />
              <p className="text-2xl font-bold">{stats.avgTonerLevel}%</p>
              <p className="text-sm text-muted-foreground">Media Toner</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <BarChart3 className="h-6 w-6 mx-auto text-purple-500 mb-2" />
              <p className="text-2xl font-bold">{Object.keys(stats.devicesByClient).length}</p>
              <p className="text-sm text-muted-foreground">Clienti Attivi</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
