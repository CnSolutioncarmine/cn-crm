import React, { useState } from "react";
import { useTicketTrends, useTicketAdvancedStats } from "@/hooks/useTicketTrends";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { 
  TrendingUp, 
  Clock, 
  CheckCircle2, 
  AlertTriangle,
  Users,
  Target
} from "lucide-react";
import { cn } from "@/lib/utils";

const statusColors: Record<string, string> = {
  aperto: "#facc15",
  assegnato: "#3b82f6",
  in_lavorazione: "#a855f7",
  in_attesa_ricambi: "#f97316",
  risolto: "#22c55e",
  chiuso: "#64748b",
};

const priorityColors: Record<string, string> = {
  bassa: "#64748b",
  normale: "#3b82f6",
  alta: "#f97316",
  fermo_macchina: "#ef4444",
};

const statusLabels: Record<string, string> = {
  aperto: "Aperto",
  assegnato: "Assegnato",
  in_lavorazione: "In Lavorazione",
  in_attesa_ricambi: "Attesa Ricambi",
  risolto: "Risolto",
  chiuso: "Chiuso",
};

const priorityLabels: Record<string, string> = {
  bassa: "Bassa",
  normale: "Normale",
  alta: "Alta",
  fermo_macchina: "Fermo Macchina",
};

export function TicketTrendsWidget() {
  const [days, setDays] = useState(30);
  const { data: trends = [], isLoading: trendsLoading } = useTicketTrends(days);
  const { data: stats, isLoading: statsLoading } = useTicketAdvancedStats();

  const isLoading = trendsLoading || statsLoading;

  // Prepare pie chart data
  const statusPieData = stats
    ? Object.entries(stats.byStatus).map(([key, value]) => ({
        name: statusLabels[key] || key,
        value,
        color: statusColors[key] || "#64748b",
      }))
    : [];

  const priorityPieData = stats
    ? Object.entries(stats.byPriority).map(([key, value]) => ({
        name: priorityLabels[key] || key,
        value,
        color: priorityColors[key] || "#64748b",
      }))
    : [];

  return (
    <Card className="col-span-full">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Statistiche Ticket
        </CardTitle>
        <Select value={days.toString()} onValueChange={(v) => setDays(parseInt(v))}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Ultimi 7 giorni</SelectItem>
            <SelectItem value="14">Ultimi 14 giorni</SelectItem>
            <SelectItem value="30">Ultimi 30 giorni</SelectItem>
            <SelectItem value="90">Ultimi 90 giorni</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-[400px] flex items-center justify-center text-muted-foreground">
            Caricamento...
          </div>
        ) : (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-muted/50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Clock className="h-4 w-4" />
                  <span className="text-sm">Aperti</span>
                </div>
                <p className="text-2xl font-bold text-yellow-600">{stats?.totalOpen || 0}</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="text-sm">Chiusi</span>
                </div>
                <p className="text-2xl font-bold text-green-600">{stats?.totalClosed || 0}</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <AlertTriangle className="h-4 w-4" />
                  <span className="text-sm">Tempo Medio</span>
                </div>
                <p className="text-2xl font-bold">
                  {stats?.avgResolutionTime ? `${stats.avgResolutionTime.toFixed(1)}h` : "-"}
                </p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Target className="h-4 w-4" />
                  <span className="text-sm">SLA Rispettati</span>
                </div>
                <p className={cn(
                  "text-2xl font-bold",
                  (stats?.slaCompliance || 0) >= 90 ? "text-green-600" : 
                  (stats?.slaCompliance || 0) >= 70 ? "text-yellow-600" : "text-red-600"
                )}>
                  {stats?.slaCompliance ? `${stats.slaCompliance.toFixed(0)}%` : "-"}
                </p>
              </div>
            </div>

            <Tabs defaultValue="trend" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="trend">Trend</TabsTrigger>
                <TabsTrigger value="status">Per Stato</TabsTrigger>
                <TabsTrigger value="priority">Per Priorità</TabsTrigger>
                <TabsTrigger value="technician">Per Tecnico</TabsTrigger>
              </TabsList>

              <TabsContent value="trend" className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(v) => new Date(v).toLocaleDateString("it-IT", { day: "2-digit", month: "short" })}
                    />
                    <YAxis />
                    <Tooltip 
                      labelFormatter={(v) => new Date(v).toLocaleDateString("it-IT")}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="opened" 
                      name="Aperti" 
                      stroke="#facc15" 
                      strokeWidth={2}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="closed" 
                      name="Chiusi" 
                      stroke="#22c55e" 
                      strokeWidth={2}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="fermoMacchina" 
                      name="Fermo Macchina" 
                      stroke="#ef4444" 
                      strokeWidth={2}
                      strokeDasharray="5 5"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </TabsContent>

              <TabsContent value="status" className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {statusPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </TabsContent>

              <TabsContent value="priority" className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={priorityPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {priorityPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </TabsContent>

              <TabsContent value="technician" className="h-[300px]">
                {stats?.byTechnician && stats.byTechnician.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.byTechnician.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis dataKey="name" type="category" width={120} />
                      <Tooltip 
                        formatter={(value, name) => [
                          name === "count" ? value : `${Number(value).toFixed(1)}h`,
                          name === "count" ? "Ticket" : "Tempo Medio"
                        ]}
                      />
                      <Legend />
                      <Bar dataKey="count" name="Ticket" fill="#3b82f6" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nessun dato tecnici disponibile</p>
                    </div>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
