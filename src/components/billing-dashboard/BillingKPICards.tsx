import { Card, CardContent } from "@/components/ui/card";
import { Receipt, TrendingUp, AlertTriangle, CheckCircle2, Activity, XCircle, Landmark } from "lucide-react";
import { BillingPredictionStats } from "@/hooks/useBillingPredictions";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface BillingKPICardsProps {
  stats: BillingPredictionStats;
  isLoading: boolean;
}

export function BillingKPICards({ stats, isLoading }: BillingKPICardsProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const standardContractsCount = stats.contractsCount - stats.financedContractsCount;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="relative overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-9 w-9 rounded-xl" />
                </div>
                <Skeleton className="h-8 w-32 mb-1" />
                <Skeleton className="h-3 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="relative overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-9 w-9 rounded-xl" />
                </div>
                <Skeleton className="h-8 w-32 mb-1" />
                <Skeleton className="h-3 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const primaryCards = [
    {
      title: "Canoni da Fatturare",
      value: formatCurrency(stats.totalFeeAmount),
      description: `${standardContractsCount} contratti standard`,
      icon: Receipt,
      iconColor: "text-blue-500",
      bgColor: "bg-blue-500/10"
    },
    {
      title: "Eccedenze Previste",
      value: formatCurrency(stats.totalExcessAmount),
      description: "Stima basata su trend MPS",
      icon: TrendingUp,
      iconColor: stats.totalExcessAmount > 0 ? "text-amber-500" : "text-emerald-500",
      bgColor: stats.totalExcessAmount > 0 ? "bg-amber-500/10" : "bg-emerald-500/10"
    },
    {
      title: "Totale Fatturazione",
      value: formatCurrency(stats.totalInvoiceAmount),
      description: "Canoni + Eccedenze",
      icon: Receipt,
      iconColor: "text-primary",
      bgColor: "bg-primary/10",
      highlight: true
    },
    {
      title: "Contratti Finanziati",
      value: `${stats.financedContractsCount}`,
      description: `Eccedenze: ${formatCurrency(stats.financedExcessAmount)}`,
      icon: Landmark,
      iconColor: "text-blue-600",
      bgColor: "bg-blue-600/10"
    }
  ];

  const operationalCards = [
    {
      title: "Letture Mancanti",
      value: `${stats.readingsMissing}`,
      description: `${stats.readingsWarning} da verificare • ${stats.readingsOk} OK`,
      icon: stats.readingsMissing > 0 ? XCircle : CheckCircle2,
      iconColor: stats.readingsMissing > 0 ? "text-red-500" : "text-emerald-500",
      bgColor: stats.readingsMissing > 0 ? "bg-red-500/10" : "bg-emerald-500/10"
    },
    {
      title: "Contratti a Rischio",
      value: `${stats.contractsAtRisk}`,
      description: `${stats.contractsCritical} critici`,
      icon: stats.contractsAtRisk > 0 ? AlertTriangle : CheckCircle2,
      iconColor: stats.contractsAtRisk > 0 ? "text-destructive" : "text-emerald-500",
      bgColor: stats.contractsAtRisk > 0 ? "bg-destructive/10" : "bg-emerald-500/10"
    },
    {
      title: "Affidabilità Dati",
      value: `${Math.round(stats.avgConfidence)}%`,
      description: `${stats.contractsWithoutData} senza dati`,
      icon: Activity,
      iconColor: stats.avgConfidence >= 70 ? "text-emerald-500" : stats.avgConfidence >= 40 ? "text-amber-500" : "text-destructive",
      bgColor: stats.avgConfidence >= 70 ? "bg-emerald-500/10" : stats.avgConfidence >= 40 ? "bg-amber-500/10" : "bg-destructive/10",
      showProgress: true,
      progressValue: stats.avgConfidence
    }
  ];

  const renderCard = (card: typeof primaryCards[0] & { highlight?: boolean; showProgress?: boolean; progressValue?: number }) => (
    <Card key={card.title} className={cn(
      "relative overflow-hidden transition-shadow hover:shadow-md",
      card.highlight && "ring-1 ring-primary/20"
    )}>
      {/* Decorative circle */}
      <div className={cn("absolute -right-3 -top-3 w-16 h-16 rounded-full opacity-[0.07]", card.bgColor.replace('/10', ''))} />
      <CardContent className="p-5 relative">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-muted-foreground">{card.title}</span>
          <div className={cn("p-2 rounded-xl", card.bgColor)}>
            <card.icon className={cn("h-4 w-4", card.iconColor)} />
          </div>
        </div>
        <div className={cn("text-2xl font-bold tracking-tight", card.highlight && "text-primary")}>
          {card.value}
        </div>
        <p className="text-xs text-muted-foreground mt-1">{card.description}</p>
        {card.showProgress && card.progressValue !== undefined && (
          <div className="mt-3">
            <Progress 
              value={card.progressValue} 
              className={cn(
                "h-2",
                card.progressValue >= 70 ? "[&>div]:bg-emerald-500" :
                card.progressValue >= 40 ? "[&>div]:bg-amber-500" : "[&>div]:bg-destructive"
              )}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-4">
      {/* Row 1: Financial KPIs */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {primaryCards.map(renderCard)}
      </div>
      {/* Row 2: Operational KPIs */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        {operationalCards.map(renderCard)}
      </div>
    </div>
  );
}
