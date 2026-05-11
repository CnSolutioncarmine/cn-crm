import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, DollarSign, Target, Percent, Clock } from "lucide-react";

interface PipelineStatsProps {
  stats: {
    activeCount: number;
    totalValue: number;
    weightedValue: number;
    monthForecast: number;
    conversionRate: number;
    avgDaysToClose: number;
    wonCount: number;
    lostCount: number;
  };
}

export function PipelineStats({ stats }: PipelineStatsProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(value);
  };

  const statCards = [
    {
      title: "Opportunità Attive",
      value: stats.activeCount.toString(),
      icon: TrendingUp,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Valore Pipeline",
      value: formatCurrency(stats.totalValue),
      subtitle: `Ponderato: ${formatCurrency(stats.weightedValue)}`,
      icon: DollarSign,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      title: "Previsione Mese",
      value: formatCurrency(stats.monthForecast),
      icon: Target,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    },
    {
      title: "Tasso Conversione",
      value: `${stats.conversionRate.toFixed(1)}%`,
      subtitle: `${stats.wonCount} vinte / ${stats.wonCount + stats.lostCount} chiuse`,
      icon: Percent,
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
    },
    {
      title: "Tempo Medio Chiusura",
      value: `${stats.avgDaysToClose} gg`,
      icon: Clock,
      color: "text-cyan-500",
      bgColor: "bg-cyan-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
      {statCards.map((stat) => (
        <Card key={stat.title}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{stat.title}</p>
                <p className="text-xl font-bold">{stat.value}</p>
                {stat.subtitle && (
                  <p className="text-xs text-muted-foreground">{stat.subtitle}</p>
                )}
              </div>
              <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
