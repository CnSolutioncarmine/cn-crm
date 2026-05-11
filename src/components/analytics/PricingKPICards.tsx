import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePricingAnalyticsSummary } from "@/hooks/usePricingAnalytics";
import { TrendingUp, TrendingDown, AlertTriangle, Package } from "lucide-react";

export function PricingKPICards() {
  const { data, isLoading } = usePricingAnalyticsSummary();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const kpis = [
    {
      title: "Margine Medio",
      value: `${data?.avg_margin?.toFixed(1) || 0}%`,
      icon: TrendingUp,
      color: (data?.avg_margin || 0) >= 20 ? "text-emerald-500" : "text-amber-500",
      bgColor: (data?.avg_margin || 0) >= 20 ? "bg-emerald-500/10" : "bg-amber-500/10",
    },
    {
      title: "Prodotti Totali",
      value: data?.total_products?.toLocaleString("it-IT") || "0",
      icon: Package,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Sotto Costo",
      value: data?.below_cost?.toLocaleString("it-IT") || "0",
      icon: TrendingDown,
      color: "text-destructive",
      bgColor: "bg-destructive/10",
      subtitle: "Margine negativo",
    },
    {
      title: "Margine < 10%",
      value: data?.low_margin?.toLocaleString("it-IT") || "0",
      icon: AlertTriangle,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
      subtitle: "Sotto soglia minima",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map((kpi, index) => (
        <Card key={index}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {kpi.title}
            </CardTitle>
            <div className={`p-2 rounded-lg ${kpi.bgColor}`}>
              <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
            </div>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${kpi.color}`}>{kpi.value}</div>
            {kpi.subtitle && (
              <p className="text-xs text-muted-foreground mt-1">{kpi.subtitle}</p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
