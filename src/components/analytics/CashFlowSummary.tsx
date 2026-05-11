import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Euro, FileText, Building2, Receipt } from "lucide-react";
import { useCashFlowMetrics } from "@/hooks/useCashFlowAnalytics";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string;
  trend?: number;
  icon: React.ReactNode;
  subtitle?: string;
  variant?: "default" | "primary" | "success" | "warning";
}

function MetricCard({ title, value, trend, icon, subtitle, variant = "default" }: MetricCardProps) {
  const isPositive = trend !== undefined && trend >= 0;

  const variantStyles = {
    default: "bg-card",
    primary: "bg-primary/5 border-primary/20",
    success: "bg-green-500/5 border-green-500/20",
    warning: "bg-orange-500/5 border-orange-500/20",
  };

  return (
    <Card className={cn("border", variantStyles[variant])}>
      <CardContent className="p-4 md:p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl md:text-3xl font-bold tracking-tight">{value}</p>
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className={cn(
              "p-2 rounded-lg",
              variant === "primary" && "bg-primary/10 text-primary",
              variant === "success" && "bg-green-500/10 text-green-600",
              variant === "warning" && "bg-orange-500/10 text-orange-600",
              variant === "default" && "bg-muted"
            )}>
              {icon}
            </div>
            {trend !== undefined && (
              <div className={cn(
                "flex items-center gap-1 text-xs font-medium",
                isPositive ? "text-green-600" : "text-red-600"
              )}>
                {isPositive ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                <span>{isPositive ? "+" : ""}{trend.toFixed(1)}%</span>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MetricCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-4 md:p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-10 w-10 rounded-lg" />
        </div>
      </CardContent>
    </Card>
  );
}

export function CashFlowSummary() {
  const { data: metrics, isLoading } = useCashFlowMetrics();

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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCardSkeleton />
        <MetricCardSkeleton />
        <MetricCardSkeleton />
        <MetricCardSkeleton />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <MetricCard
        title="MRR"
        value={formatCurrency(metrics?.mrr || 0)}
        trend={metrics?.mrrTrend}
        icon={<Euro className="w-5 h-5" />}
        subtitle={`ARR: ${formatCurrency(metrics?.arr || 0)}`}
        variant="primary"
      />
      <MetricCard
        title="Cash Flow Netto"
        value={formatCurrency(metrics?.netCashFlow || 0)}
        trend={metrics?.cashFlowTrend}
        icon={<TrendingUp className="w-5 h-5" />}
        subtitle="Mese corrente"
        variant={(metrics?.netCashFlow || 0) >= 0 ? "success" : "warning"}
      />
      <MetricCard
        title="Fatture da Incassare"
        value={formatCurrency(metrics?.pendingInvoices || 0)}
        icon={<Receipt className="w-5 h-5" />}
        subtitle={`${metrics?.pendingInvoicesCount || 0} fatture`}
        variant="warning"
      />
      <MetricCard
        title="Contratti Attivi"
        value={String(metrics?.activeContracts || 0)}
        icon={<FileText className="w-5 h-5" />}
        subtitle={`${metrics?.activeClients || 0} clienti • Media: ${formatCurrency(metrics?.avgContractValue || 0)}`}
      />
    </div>
  );
}
