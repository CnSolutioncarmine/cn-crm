import { useState } from "react";
import { TrendingUp, TrendingDown, Target, Calendar, Edit2, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIncomeStatementAggregates } from "@/hooks/useIncomeStatement";
import { useCompanyTarget, useUpsertCompanyTarget } from "@/hooks/useCompanyTargets";

interface EBITDAWidgetProps {
  year: number;
  isBudget?: boolean;
}

export function EBITDAWidget({ year, isBudget = false }: EBITDAWidgetProps) {
  const { aggregates, isLoading } = useIncomeStatementAggregates(year, isBudget);
  const { data: targetData } = useCompanyTarget(year);
  const upsertTarget = useUpsertCompanyTarget();
  
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [editTargetValue, setEditTargetValue] = useState("");
  
  const targetEBITDA = targetData?.target_ebitda || 120000; // Default target from coaching
  
  const handleSaveTarget = async () => {
    const value = parseFloat(editTargetValue.replace(/[^\d.-]/g, "")) || 120000;
    await upsertTarget.mutateAsync({ year, target_ebitda: value });
    setIsEditingTarget(false);
  };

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
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  const currentMonth = new Date().getMonth(); // 0-indexed
  const ytdEBITDA = aggregates.ebitda.slice(0, currentMonth + 1).reduce((a, b) => a + b, 0);
  const projectedAnnual = currentMonth > 0 ? (ytdEBITDA / (currentMonth + 1)) * 12 : ytdEBITDA * 12;
  const progressPercent = Math.min(100, Math.max(0, (ytdEBITDA / targetEBITDA) * 100));
  const isPositive = ytdEBITDA >= 0;
  const isOnTrack = projectedAnnual >= targetEBITDA;

  // Calculate month-over-month trend
  const lastMonthEBITDA = currentMonth > 0 ? aggregates.ebitda[currentMonth - 1] : 0;
  const currentMonthEBITDA = aggregates.ebitda[currentMonth] || 0;
  const monthTrend = lastMonthEBITDA !== 0 
    ? ((currentMonthEBITDA - lastMonthEBITDA) / Math.abs(lastMonthEBITDA)) * 100 
    : 0;

  return (
    <Card className={cn(
      "border-2",
      isPositive ? "border-emerald-200 dark:border-emerald-800" : "border-red-200 dark:border-red-800"
    )}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Target className="w-5 h-5" />
            EBITDA {year}
          </span>
          <span className={cn(
            "text-sm font-normal px-2 py-1 rounded-full",
            isOnTrack 
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300" 
              : "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300"
          )}>
            {isOnTrack ? "On Track" : "Attenzione"}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Main EBITDA Display */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-muted-foreground">YTD (Gen - {["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"][currentMonth]})</p>
            <p className={cn(
              "text-3xl font-bold",
              isPositive ? "text-emerald-600" : "text-red-600"
            )}>
              {formatCurrency(ytdEBITDA)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground flex items-center gap-1 justify-end">
              <Calendar className="w-3 h-3" />
              Target Annuale
              {!isEditingTarget && (
                <Button 
                  size="icon" 
                  variant="ghost" 
                  className="h-5 w-5 ml-1"
                  onClick={() => { setEditTargetValue(String(targetEBITDA)); setIsEditingTarget(true); }}
                >
                  <Edit2 className="w-3 h-3" />
                </Button>
              )}
            </p>
            {isEditingTarget ? (
              <div className="flex items-center gap-1">
                <Input
                  value={editTargetValue}
                  onChange={(e) => setEditTargetValue(e.target.value)}
                  className="h-8 w-28 text-right"
                  autoFocus
                  onKeyDown={(e) => e.key === "Enter" && handleSaveTarget()}
                />
                <Button size="icon" className="h-8 w-8" onClick={handleSaveTarget}>
                  <Check className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <p className="text-xl font-semibold text-muted-foreground">
                {formatCurrency(targetEBITDA)}
              </p>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-sm">
            <span>Progresso</span>
            <span className="font-medium">{progressPercent.toFixed(1)}%</span>
          </div>
          <Progress 
            value={progressPercent} 
            className={cn(
              "h-3",
              isPositive ? "[&>div]:bg-emerald-500" : "[&>div]:bg-red-500"
            )}
          />
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-4 pt-2 border-t">
          {/* Monthly Trend */}
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Trend Mensile</p>
            <div className={cn(
              "flex items-center justify-center gap-1 font-semibold",
              monthTrend >= 0 ? "text-emerald-600" : "text-red-600"
            )}>
              {monthTrend >= 0 ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
              {Math.abs(monthTrend).toFixed(1)}%
            </div>
          </div>

          {/* Projected Annual */}
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Proiezione Annua</p>
            <p className={cn(
              "font-semibold",
              projectedAnnual >= targetEBITDA ? "text-emerald-600" : "text-amber-600"
            )}>
              {formatCurrency(projectedAnnual)}
            </p>
          </div>

          {/* Gap to Target */}
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Gap vs Target</p>
            <p className={cn(
              "font-semibold",
              projectedAnnual >= targetEBITDA ? "text-emerald-600" : "text-red-600"
            )}>
              {formatCurrency(projectedAnnual - targetEBITDA)}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
