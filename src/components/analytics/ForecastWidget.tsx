import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useForecast, useExpiringContracts } from "@/hooks/useCashFlowAnalytics";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Calendar } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

export function ForecastWidget() {
  const { data: forecastData, isLoading: forecastLoading } = useForecast(6);
  const { data: expiringContracts, isLoading: expiringLoading } = useExpiringContracts(90);

  const isLoading = forecastLoading || expiringLoading;

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[250px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const chartData = forecastData || [];
  const criticalContracts = expiringContracts?.filter((c) => c.daysUntilExpiry <= 30) || [];

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold">Previsione Ricavi</CardTitle>
          {criticalContracts.length > 0 && (
            <Badge variant="destructive" className="flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              {criticalContracts.length} in scadenza
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Forecast Chart */}
        <div className="h-[160px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="month" 
                tick={{ fontSize: 11 }} 
                tickLine={false}
                axisLine={false}
              />
              <YAxis 
                tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`}
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(value: number) => [formatCurrency(value), "Ricavo Previsto"]}
                contentStyle={{
                  backgroundColor: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Line
                type="monotone"
                dataKey="projected"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                dot={{ fill: "hsl(var(--primary))", strokeWidth: 2, r: 4 }}
                strokeDasharray="5 5"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Expiring Contracts Alert */}
        {criticalContracts.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Contratti in scadenza (30 giorni)</p>
            <div className="space-y-1 max-h-[100px] overflow-y-auto">
              {criticalContracts.slice(0, 3).map((contract) => (
                <div
                  key={contract.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-destructive/5 border border-destructive/20"
                >
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-destructive" />
                    <div>
                      <p className="text-sm font-medium">{contract.clientName}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(contract.endDate), "d MMM yyyy", { locale: it })}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatCurrency(contract.monthlyFee)}/mese</p>
                    <p className="text-xs text-destructive">{contract.daysUntilExpiry}g</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Summary */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
          <div>
            <p className="text-sm text-muted-foreground">Proiezione 6 mesi</p>
            <p className="text-lg font-bold">
              {formatCurrency(chartData.reduce((sum, d) => sum + d.projected, 0))}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Contratti medi</p>
            <p className="text-lg font-bold">
              {Math.round(chartData.reduce((sum, d) => sum + d.contracts, 0) / chartData.length) || 0}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
