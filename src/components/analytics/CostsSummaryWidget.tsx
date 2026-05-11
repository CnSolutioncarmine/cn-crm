import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TrendingUp,
  TrendingDown,
  Repeat,
  Wallet,
  PiggyBank,
  Calendar,
} from "lucide-react";
import { useCostsSummary } from "@/hooks/useCashFlowEntries";

export function CostsSummaryWidget() {
  const { data, isLoading } = useCostsSummary();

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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-4 w-24 mb-2" />
              <Skeleton className="h-8 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const metrics = [
    {
      title: "Costi Fissi Mensili",
      value: data?.fixedMonthly || 0,
      icon: Repeat,
      subtitle: `${data?.recurringCount || 0} voci ricorrenti`,
      iconClassName: "text-blue-500",
      bgClassName: "bg-blue-500/10",
    },
    {
      title: "Costi Variabili",
      value: data?.variableThisMonth || 0,
      icon: Wallet,
      subtitle: "Questo mese",
      iconClassName: "text-orange-500",
      bgClassName: "bg-orange-500/10",
    },
    {
      title: "Totale Mese",
      value: data?.totalThisMonth || 0,
      icon: PiggyBank,
      subtitle:
        data?.trend !== 0 ? (
          <span
            className={
              data?.trend && data.trend > 0 ? "text-destructive" : "text-emerald-600"
            }
          >
            {data?.trend && data.trend > 0 ? (
              <TrendingUp className="w-3 h-3 inline mr-1" />
            ) : (
              <TrendingDown className="w-3 h-3 inline mr-1" />
            )}
            {Math.abs(data?.trend || 0).toFixed(1)}% vs mese prec.
          </span>
        ) : (
          "Primo mese"
        ),
      iconClassName: "text-purple-500",
      bgClassName: "bg-purple-500/10",
    },
    {
      title: "Proiezione Annuale",
      value: data?.annualProjection || 0,
      icon: Calendar,
      subtitle: "Stima basata su trend",
      iconClassName: "text-emerald-500",
      bgClassName: "bg-emerald-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card key={metric.title}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">
                  {metric.title}
                </span>
                <div className={`p-2 rounded-lg ${metric.bgClassName}`}>
                  <Icon className={`w-4 h-4 ${metric.iconClassName}`} />
                </div>
              </div>
              <p className="text-2xl font-bold">
                {formatCurrency(metric.value)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {metric.subtitle}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
