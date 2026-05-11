import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Clock,
  Target,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Wrench,
  Users,
  AlertTriangle,
  CheckCircle,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  FileDown,
  Loader2,
} from "lucide-react";
import {
  useTicketKPIs,
  useTicketTrends,
  useClientProfitability,
  useMachineHealth,
  useTechnicianPerformance,
} from "@/hooks/useAdvancedTicketStats";
import { cn } from "@/lib/utils";

// KPI Card Component
function KPICard({
  title,
  value,
  unit,
  trend,
  trendLabel,
  icon: Icon,
  variant = "default",
}: {
  title: string;
  value: string | number;
  unit?: string;
  trend?: number;
  trendLabel?: string;
  icon: React.ElementType;
  variant?: "default" | "success" | "warning" | "danger";
}) {
  const variantStyles = {
    default: "bg-card",
    success: "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800",
    warning: "bg-yellow-50 dark:bg-yellow-950/30 border-yellow-200 dark:border-yellow-800",
    danger: "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800",
  };

  const iconVariantStyles = {
    default: "text-primary",
    success: "text-green-600 dark:text-green-400",
    warning: "text-yellow-600 dark:text-yellow-400",
    danger: "text-red-600 dark:text-red-400",
  };

  return (
    <Card className={cn("transition-all hover:shadow-md", variantStyles[variant])}>
      <CardContent className="p-4 md:p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{title}</p>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl md:text-3xl font-bold">{value}</span>
              {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
            </div>
            {trend !== undefined && (
              <div className="flex items-center gap-1">
                {trend > 0 ? (
                  <ArrowUpRight className="h-4 w-4 text-green-500" />
                ) : trend < 0 ? (
                  <ArrowDownRight className="h-4 w-4 text-red-500" />
                ) : (
                  <Minus className="h-4 w-4 text-muted-foreground" />
                )}
                <span
                  className={cn(
                    "text-xs font-medium",
                    trend > 0 ? "text-green-600" : trend < 0 ? "text-red-600" : "text-muted-foreground"
                  )}
                >
                  {Math.abs(trend)}% {trendLabel || "vs mese prec."}
                </span>
              </div>
            )}
          </div>
          <div className={cn("p-2 rounded-lg bg-background", iconVariantStyles[variant])}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Health Score Badge
function HealthScoreBadge({ score }: { score: number }) {
  if (score >= 80) {
    return <Badge className="bg-green-100 text-green-700 hover:bg-green-200">{score}%</Badge>;
  }
  if (score >= 50) {
    return <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-200">{score}%</Badge>;
  }
  return <Badge className="bg-red-100 text-red-700 hover:bg-red-200">{score}%</Badge>;
}

// Trend Icon
function TrendIcon({ trend }: { trend: "up" | "down" | "stable" | "improving" | "declining" }) {
  if (trend === "up" || trend === "improving") {
    return <TrendingUp className="h-4 w-4 text-green-500" />;
  }
  if (trend === "down" || trend === "declining") {
    return <TrendingDown className="h-4 w-4 text-red-500" />;
  }
  return <Minus className="h-4 w-4 text-muted-foreground" />;
}

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

export function TicketKPIDashboard() {
  const dashboardRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const { data: kpis, isLoading: kpisLoading } = useTicketKPIs();
  const { data: trends, isLoading: trendsLoading } = useTicketTrends(6);
  const { data: clientProfit, isLoading: profitLoading } = useClientProfitability();
  const { data: machineHealth, isLoading: healthLoading } = useMachineHealth(10);
  const { data: techPerformance, isLoading: techLoading } = useTechnicianPerformance();

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF("p", "mm", "a4");
      
      // Header
      pdf.setFontSize(20);
      pdf.setTextColor(33, 33, 33);
      pdf.text("Report KPI Ticket", 20, 25);
      
      pdf.setFontSize(10);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Generato il: ${new Date().toLocaleDateString("it-IT")}`, 20, 33);
      
      // Separator line
      pdf.setDrawColor(200, 200, 200);
      pdf.line(20, 38, 190, 38);
      
      // KPI Section
      pdf.setFontSize(14);
      pdf.setTextColor(33, 33, 33);
      pdf.text("KPI Principali", 20, 50);
      
      pdf.setFontSize(11);
      const kpiData = [
        { label: "MTTR (Mean Time To Repair)", value: `${kpis?.mttr || 0} ore` },
        { label: "First Fix Rate", value: `${kpis?.firstFixRate || 0}%` },
        { label: "SLA Compliance", value: `${kpis?.slaCompliance || 0}%` },
        { label: "Costo Medio per Ticket", value: `€ ${kpis?.avgCostPerTicket?.toFixed(2) || "0.00"}` },
        { label: "Ticket Totali (periodo)", value: `${kpis?.totalTickets || 0}` },
        { label: "Ticket Chiusi", value: `${kpis?.closedTickets || 0}` },
        { label: "SLA Violati", value: `${kpis?.slaBreachedCount || 0}` },
      ];
      
      let yPos = 60;
      kpiData.forEach((kpi) => {
        pdf.setTextColor(80, 80, 80);
        pdf.text(kpi.label + ":", 25, yPos);
        pdf.setTextColor(33, 33, 33);
        pdf.setFont("helvetica", "bold");
        pdf.text(kpi.value, 120, yPos);
        pdf.setFont("helvetica", "normal");
        yPos += 8;
      });
      
      // Trend Section
      if (trends && trends.length > 0) {
        yPos += 10;
        pdf.setFontSize(14);
        pdf.text("Trend Ultimi Mesi", 20, yPos);
        yPos += 10;
        
        pdf.setFontSize(10);
        pdf.setTextColor(100, 100, 100);
        pdf.text("Mese", 25, yPos);
        pdf.text("MTTR", 60, yPos);
        pdf.text("First Fix", 90, yPos);
        pdf.text("Ticket", 120, yPos);
        yPos += 6;
        
        pdf.setDrawColor(220, 220, 220);
        pdf.line(25, yPos - 2, 150, yPos - 2);
        
        trends.slice(0, 6).forEach((trend) => {
          pdf.setTextColor(33, 33, 33);
          pdf.text(trend.month || "", 25, yPos);
          pdf.text(`${trend.mttr || 0}h`, 60, yPos);
          pdf.text(`${trend.firstFixRate || 0}%`, 90, yPos);
          pdf.text(`${trend.ticketCount || 0}`, 120, yPos);
          yPos += 6;
        });
      }
      
      // Footer
      pdf.setFontSize(8);
      pdf.setTextColor(150, 150, 150);
      pdf.text("Report generato automaticamente dal sistema CRM", 20, 280);
      
      pdf.save(`kpi-report-${new Date().toISOString().split("T")[0]}.pdf`);
      toast.success("PDF generato con successo!");
    } catch (error) {
      console.error("Errore generazione PDF:", error);
      toast.error("Errore nella generazione del PDF");
    } finally {
      setIsExporting(false);
    }
  };

  if (kpisLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  const chartConfig = {
    mttr: { label: "MTTR (ore)", color: "#3b82f6" },
    firstFixRate: { label: "First Fix Rate (%)", color: "#10b981" },
    ticketCount: { label: "Ticket", color: "#f59e0b" },
  };

  return (
    <div ref={dashboardRef} className="space-y-6">
      {/* Export Button */}
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={handleExportPDF}
          disabled={isExporting || !kpis}
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Generando...
            </>
          ) : (
            <>
              <FileDown className="h-4 w-4 mr-2" />
              Esporta PDF
            </>
          )}
        </Button>
      </div>

      {/* Main KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="MTTR"
          value={kpis?.mttr || 0}
          unit="ore"
          trend={kpis?.mttrTrend}
          icon={Clock}
          variant={kpis?.mttr && kpis.mttr < 4 ? "success" : kpis?.mttr && kpis.mttr > 24 ? "danger" : "default"}
        />
        <KPICard
          title="First Fix Rate"
          value={kpis?.firstFixRate || 0}
          unit="%"
          trend={kpis?.firstFixRateTrend}
          icon={Target}
          variant={kpis?.firstFixRate && kpis.firstFixRate >= 80 ? "success" : kpis?.firstFixRate && kpis.firstFixRate < 50 ? "danger" : "default"}
        />
        <KPICard
          title="Costo Medio / Ticket"
          value={`€ ${kpis?.avgCostPerTicket?.toFixed(2) || 0}`}
          trend={kpis?.avgCostTrend}
          icon={DollarSign}
        />
        <KPICard
          title="SLA Compliance"
          value={kpis?.slaCompliance || 0}
          unit="%"
          icon={CheckCircle}
          variant={kpis?.slaCompliance && kpis.slaCompliance >= 95 ? "success" : kpis?.slaCompliance && kpis.slaCompliance < 80 ? "danger" : "warning"}
        />
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/30">
              <Activity className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ticket Totali</p>
              <p className="text-xl font-bold">{kpis?.totalTickets || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
              <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Chiusi</p>
              <p className="text-xl font-bold">{kpis?.closedTickets || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-full bg-red-100 dark:bg-red-900/30">
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">SLA Violati</p>
              <p className="text-xl font-bold">{kpis?.slaBreachedCount || 0}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for detailed views */}
      <Tabs defaultValue="trends" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="trends">Trend</TabsTrigger>
          <TabsTrigger value="machines">Macchine</TabsTrigger>
          <TabsTrigger value="clients">Profittabilità</TabsTrigger>
          <TabsTrigger value="technicians">Tecnici</TabsTrigger>
        </TabsList>

        <TabsContent value="trends">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Trend Ultimi 6 Mesi
              </CardTitle>
            </CardHeader>
            <CardContent>
              {trendsLoading ? (
                <Skeleton className="h-64" />
              ) : (
                <ChartContainer config={chartConfig} className="h-64 w-full">
                  <LineChart data={trends || []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="month" className="text-xs" />
                    <YAxis yAxisId="left" className="text-xs" />
                    <YAxis yAxisId="right" orientation="right" className="text-xs" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Legend />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="mttr"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={{ fill: "#3b82f6" }}
                      name="MTTR (ore)"
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="firstFixRate"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ fill: "#10b981" }}
                      name="First Fix Rate (%)"
                    />
                  </LineChart>
                </ChartContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="machines">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wrench className="h-5 w-5" />
                Top 10 Macchine Problematiche
              </CardTitle>
            </CardHeader>
            <CardContent>
              {healthLoading ? (
                <Skeleton className="h-64" />
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {(machineHealth || []).map((machine, idx) => (
                      <div
                        key={machine.machineId}
                        className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold">
                            {idx + 1}
                          </div>
                          <div>
                            <p className="font-medium">
                              {machine.machineBrand} {machine.machineModel}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {machine.machineSerial} • {machine.clientName}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                          <div className="text-center">
                            <p className="font-bold text-red-600">{machine.ticketCount}</p>
                            <p className="text-xs text-muted-foreground">Ticket</p>
                          </div>
                          <div className="text-center">
                            <p className="font-bold">{machine.avgMttrHours}h</p>
                            <p className="text-xs text-muted-foreground">MTTR</p>
                          </div>
                          <div className="text-center">
                            <p className="font-bold">€{machine.totalCost.toFixed(0)}</p>
                            <p className="text-xs text-muted-foreground">Costo</p>
                          </div>
                          <HealthScoreBadge score={machine.healthScore} />
                          <TrendIcon trend={machine.trend} />
                        </div>
                      </div>
                    ))}
                    {(!machineHealth || machineHealth.length === 0) && (
                      <p className="text-center text-muted-foreground py-8">
                        Nessuna macchina con problemi rilevanti
                      </p>
                    )}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="clients">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Profittabilità Clienti
              </CardTitle>
            </CardHeader>
            <CardContent>
              {profitLoading ? (
                <Skeleton className="h-64" />
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {(clientProfit || []).slice(0, 15).map((client) => (
                      <div
                        key={client.clientId}
                        className={cn(
                          "flex items-center justify-between p-3 rounded-lg border transition-colors",
                          client.netProfit < 0
                            ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800"
                            : "bg-card hover:bg-accent/50"
                        )}
                      >
                        <div>
                          <p className="font-medium">{client.clientName}</p>
                          <p className="text-sm text-muted-foreground">
                            {client.ticketCount} ticket • {client.avgResolutionHours}h media
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                          <div className="text-center">
                            <p className="font-bold text-green-600">€{client.contractRevenue.toFixed(0)}</p>
                            <p className="text-xs text-muted-foreground">Ricavi</p>
                          </div>
                          <div className="text-center">
                            <p className="font-bold text-red-600">€{client.ticketCost.toFixed(0)}</p>
                            <p className="text-xs text-muted-foreground">Costi</p>
                          </div>
                          <div className="text-center">
                            <p
                              className={cn(
                                "font-bold",
                                client.netProfit >= 0 ? "text-green-600" : "text-red-600"
                              )}
                            >
                              €{client.netProfit.toFixed(0)}
                            </p>
                            <p className="text-xs text-muted-foreground">Margine</p>
                          </div>
                          <Badge
                            variant={client.profitMargin >= 20 ? "default" : client.profitMargin >= 0 ? "secondary" : "destructive"}
                          >
                            {client.profitMargin.toFixed(0)}%
                          </Badge>
                          <TrendIcon trend={client.trend} />
                        </div>
                      </div>
                    ))}
                    {(!clientProfit || clientProfit.length === 0) && (
                      <p className="text-center text-muted-foreground py-8">
                        Nessun dato di profittabilità disponibile
                      </p>
                    )}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="technicians">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Performance Tecnici
              </CardTitle>
            </CardHeader>
            <CardContent>
              {techLoading ? (
                <Skeleton className="h-64" />
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {(techPerformance || []).map((tech, idx) => (
                      <div
                        key={tech.technicianId}
                        className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold">
                            {idx + 1}
                          </div>
                          <div>
                            <p className="font-medium">{tech.technicianName}</p>
                            <p className="text-sm text-muted-foreground">
                              {tech.ticketsAssigned} assegnati • {tech.ticketsClosed} chiusi
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                          <div className="text-center">
                            <p className="font-bold">{tech.avgResolutionHours}h</p>
                            <p className="text-xs text-muted-foreground">Media</p>
                          </div>
                          <div className="text-center">
                            <p className="font-bold">{tech.firstFixRate}%</p>
                            <p className="text-xs text-muted-foreground">1st Fix</p>
                          </div>
                          <div className="text-center">
                            <p
                              className={cn(
                                "font-bold",
                                tech.slaCompliance >= 90 ? "text-green-600" : tech.slaCompliance >= 70 ? "text-yellow-600" : "text-red-600"
                              )}
                            >
                              {tech.slaCompliance}%
                            </p>
                            <p className="text-xs text-muted-foreground">SLA</p>
                          </div>
                          {tech.customerSatisfaction > 0 && (
                            <div className="text-center">
                              <p className="font-bold">{tech.customerSatisfaction}/5</p>
                              <p className="text-xs text-muted-foreground">Rating</p>
                            </div>
                          )}
                          <TrendIcon trend={tech.trend} />
                        </div>
                      </div>
                    ))}
                    {(!techPerformance || techPerformance.length === 0) && (
                      <p className="text-center text-muted-foreground py-8">
                        Nessun tecnico trovato
                      </p>
                    )}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
