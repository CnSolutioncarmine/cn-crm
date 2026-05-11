import { useState } from "react";
import { usePipelines } from "@/hooks/usePipelines";
import { 
  useSalesFunnel, 
  useSalesPerformance, 
  useSourceAnalysis, 
  useMonthlyTrend 
} from "@/hooks/useCommercialReports";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Target, 
  Filter,
  Download
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
  FunnelChart,
  Funnel,
  LabelList
} from "recharts";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { format } from "date-fns";
import { it } from "date-fns/locale";

const COLORS = ['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export default function ReportCommerciale() {
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);
  
  const { data: pipelines } = usePipelines();
  const { data: funnel, isLoading: funnelLoading } = useSalesFunnel(selectedPipelineId);
  const { data: performance, isLoading: performanceLoading } = useSalesPerformance();
  const { data: sources, isLoading: sourcesLoading } = useSourceAnalysis();
  const { data: trends, isLoading: trendsLoading } = useMonthlyTrend(12);

  // Calculate summary stats
  const totalOpportunities = funnel?.reduce((sum, s) => sum + s.count, 0) || 0;
  const totalValue = funnel?.reduce((sum, s) => sum + s.value, 0) || 0;
  const totalWon = performance?.reduce((sum, p) => sum + p.total_value, 0) || 0;
  const avgConversionRate = performance?.length 
    ? performance.reduce((sum, p) => sum + p.conversion_rate, 0) / performance.length 
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            Report Commerciale
          </h1>
          <p className="text-muted-foreground">
            Analisi performance vendite e conversioni
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={selectedPipelineId || "all"}
            onValueChange={(v) => setSelectedPipelineId(v === "all" ? null : v)}
          >
            <SelectTrigger className="w-[200px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Tutte le pipeline" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte le pipeline</SelectItem>
              {pipelines?.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Esporta PDF
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Opportunità Totali</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalOpportunities}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Valore Pipeline</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalValue)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Valore Vinto</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{formatCurrency(totalWon)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Conversion Rate Medio</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPercent(avgConversionRate)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="funnel" className="space-y-4">
        <TabsList>
          <TabsTrigger value="funnel" className="gap-2">
            <Target className="h-4 w-4" />
            Funnel
          </TabsTrigger>
          <TabsTrigger value="performance" className="gap-2">
            <Users className="h-4 w-4" />
            Performance
          </TabsTrigger>
          <TabsTrigger value="sources" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            Fonti
          </TabsTrigger>
          <TabsTrigger value="trends" className="gap-2">
            <TrendingUp className="h-4 w-4" />
            Trend
          </TabsTrigger>
        </TabsList>

        {/* Funnel Tab */}
        <TabsContent value="funnel" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            {/* Funnel Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Funnel Conversione</CardTitle>
                <CardDescription>Distribuzione opportunità per stage</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                {funnelLoading ? (
                  <Skeleton className="h-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={funnel}
                      margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis type="category" dataKey="stage_name" />
                      <Tooltip 
                        formatter={(value: number, name: string) => {
                          if (name === 'count') return [value, 'Opportunità'];
                          return [formatCurrency(value), 'Valore'];
                        }}
                      />
                      <Bar dataKey="count" fill="hsl(var(--primary))" name="count" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Funnel Table */}
            <Card>
              <CardHeader>
                <CardTitle>Dettaglio Stage</CardTitle>
                <CardDescription>Conteggio e valore per stage</CardDescription>
              </CardHeader>
              <CardContent>
                {funnelLoading ? (
                  <Skeleton className="h-[300px]" />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Stage</TableHead>
                        <TableHead className="text-right">N°</TableHead>
                        <TableHead className="text-right">Valore</TableHead>
                        <TableHead className="text-right">%</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {funnel?.map((stage) => (
                        <TableRow key={stage.stage_id}>
                          <TableCell className="font-medium">{stage.stage_name}</TableCell>
                          <TableCell className="text-right">{stage.count}</TableCell>
                          <TableCell className="text-right">{formatCurrency(stage.value)}</TableCell>
                          <TableCell className="text-right">
                            <Badge variant="secondary">{formatPercent(stage.conversion_rate)}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance Commerciali</CardTitle>
              <CardDescription>Risultati per commerciale</CardDescription>
            </CardHeader>
            <CardContent>
              {performanceLoading ? (
                <Skeleton className="h-[400px]" />
              ) : performance?.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <Users className="h-12 w-12 mb-4" />
                  <p>Nessun dato disponibile</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Commerciale</TableHead>
                      <TableHead className="text-right">Vinte</TableHead>
                      <TableHead className="text-right">Perse</TableHead>
                      <TableHead className="text-right">Valore Totale</TableHead>
                      <TableHead className="text-right">Deal Medio</TableHead>
                      <TableHead className="text-right">Conversion</TableHead>
                      <TableHead className="text-right">Giorni Medi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {performance?.map((user) => (
                      <TableRow key={user.user_id}>
                        <TableCell className="font-medium">{user.user_name}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="default" className="bg-green-500">
                            {user.opportunities_won}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="destructive">{user.opportunities_lost}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatCurrency(user.total_value)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(user.avg_deal_size)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatPercent(user.conversion_rate)}
                        </TableCell>
                        <TableCell className="text-right">
                          {user.avg_days_to_close.toFixed(0)} gg
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Sources Tab */}
        <TabsContent value="sources" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            {/* Pie Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Distribuzione Fonti</CardTitle>
                <CardDescription>Origine delle opportunità</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px]">
                {sourcesLoading ? (
                  <Skeleton className="h-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sources}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        outerRadius={120}
                        fill="#8884d8"
                        dataKey="count"
                        nameKey="source"
                        label={({ source, percent }) => `${source} (${(percent * 100).toFixed(0)}%)`}
                      >
                        {sources?.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Sources Table */}
            <Card>
              <CardHeader>
                <CardTitle>Analisi Fonti</CardTitle>
                <CardDescription>Performance per fonte lead</CardDescription>
              </CardHeader>
              <CardContent>
                {sourcesLoading ? (
                  <Skeleton className="h-[300px]" />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Fonte</TableHead>
                        <TableHead className="text-right">N°</TableHead>
                        <TableHead className="text-right">Valore</TableHead>
                        <TableHead className="text-right">Vinte</TableHead>
                        <TableHead className="text-right">Win Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sources?.map((source) => (
                        <TableRow key={source.source}>
                          <TableCell className="font-medium">{source.source}</TableCell>
                          <TableCell className="text-right">{source.count}</TableCell>
                          <TableCell className="text-right">{formatCurrency(source.value)}</TableCell>
                          <TableCell className="text-right">{source.won_count}</TableCell>
                          <TableCell className="text-right">
                            <Badge 
                              variant={source.won_rate > 30 ? "default" : "secondary"}
                              className={source.won_rate > 30 ? "bg-green-500" : ""}
                            >
                              {formatPercent(source.won_rate)}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Trends Tab */}
        <TabsContent value="trends" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Trend Mensile</CardTitle>
              <CardDescription>Andamento vendite ultimi 12 mesi</CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
              {trendsLoading ? (
                <Skeleton className="h-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="month" 
                      tickFormatter={(value) => format(new Date(value + '-01'), 'MMM', { locale: it })}
                    />
                    <YAxis tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`} />
                    <Tooltip 
                      labelFormatter={(label) => format(new Date(label + '-01'), 'MMMM yyyy', { locale: it })}
                      formatter={(value: number, name: string) => {
                        const labels: Record<string, string> = {
                          won_value: 'Vinto',
                          lost_value: 'Perso',
                          pipeline_value: 'Pipeline'
                        };
                        return [formatCurrency(value), labels[name] || name];
                      }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="won_value" 
                      stroke="hsl(var(--chart-2))" 
                      strokeWidth={2}
                      name="Vinto"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="lost_value" 
                      stroke="hsl(var(--destructive))" 
                      strokeWidth={2}
                      name="Perso"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="pipeline_value" 
                      stroke="hsl(var(--primary))" 
                      strokeWidth={2}
                      name="Nuove Opp."
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Monthly stats table */}
          <Card>
            <CardHeader>
              <CardTitle>Dettaglio Mensile</CardTitle>
            </CardHeader>
            <CardContent>
              {trendsLoading ? (
                <Skeleton className="h-[200px]" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mese</TableHead>
                      <TableHead className="text-right">Nuove</TableHead>
                      <TableHead className="text-right">Vinte</TableHead>
                      <TableHead className="text-right">Perse</TableHead>
                      <TableHead className="text-right">Valore Vinto</TableHead>
                      <TableHead className="text-right">Valore Perso</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {trends?.slice(-6).reverse().map((month) => (
                      <TableRow key={month.month}>
                        <TableCell className="font-medium">
                          {format(new Date(month.month + '-01'), 'MMMM yyyy', { locale: it })}
                        </TableCell>
                        <TableCell className="text-right">{month.new_count}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="default" className="bg-green-500">{month.won_count}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="destructive">{month.lost_count}</Badge>
                        </TableCell>
                        <TableCell className="text-right text-green-600">
                          {formatCurrency(month.won_value)}
                        </TableCell>
                        <TableCell className="text-right text-destructive">
                          {formatCurrency(month.lost_value)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
