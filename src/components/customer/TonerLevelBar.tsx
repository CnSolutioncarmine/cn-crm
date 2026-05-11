import { cn } from '@/lib/utils';
import { Package, RefreshCw, TrendingUp } from 'lucide-react';

interface TonerLevelBarProps {
  label: string;
  level: number | null;
  color?: 'black' | 'cyan' | 'magenta' | 'yellow' | 'default';
  estimatedDate?: string | null;
  orderStatus?: string | null;
  orderDocument?: string | null;
  // New props
  replacementsCount?: number | null;
  stockQuantity?: number | null;
  coverage?: number | null;
}

const colorClasses: Record<string, string> = {
  black: 'bg-gray-800',
  cyan: 'bg-cyan-500',
  magenta: 'bg-pink-500',
  yellow: 'bg-yellow-400',
  default: 'bg-primary'
};

export function TonerLevelBar({ 
  label, 
  level, 
  color = 'default',
  estimatedDate,
  orderStatus,
  orderDocument,
  replacementsCount,
  stockQuantity,
  coverage
}: TonerLevelBarProps) {
  if (level === null || level === undefined) {
    return null;
  }

  const getStatusColor = () => {
    if (level > 50) return 'text-green-600';
    if (level > 20) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getBarColor = () => {
    if (color !== 'default') return colorClasses[color];
    if (level > 50) return 'bg-green-500';
    if (level > 20) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getCoverageColor = () => {
    if (!coverage) return 'text-muted-foreground';
    if (coverage <= 5) return 'text-green-600';
    if (coverage <= 15) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-1.5 p-2 bg-muted/30 rounded-lg">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className={cn("font-semibold", getStatusColor())}>
          {level}%
        </span>
      </div>
      
      <div className="h-2.5 bg-muted rounded-full overflow-hidden">
        <div 
          className={cn("h-full rounded-full transition-all duration-500", getBarColor())}
          style={{ width: `${Math.min(100, Math.max(0, level))}%` }}
        />
      </div>
      
      {/* Stats row - Badge chiari per clienti */}
      <div className="flex flex-wrap items-center gap-2 mt-2">
        {replacementsCount !== null && replacementsCount !== undefined && (
          <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/30">
            <RefreshCw className="h-3.5 w-3.5 text-blue-500" />
            <span className="text-xs">
              <strong>{replacementsCount}</strong> sostituzioni
            </span>
          </div>
        )}
        {stockQuantity !== null && stockQuantity !== undefined && (
          <div className={cn(
            "inline-flex items-center gap-1.5 px-2 py-1 rounded-md",
            stockQuantity > 0 
              ? "bg-emerald-50 dark:bg-emerald-950/30" 
              : "bg-red-50 dark:bg-red-950/30"
          )}>
            <Package className={cn(
              "h-3.5 w-3.5",
              stockQuantity > 0 ? "text-emerald-600" : "text-red-500"
            )} />
            <span className={cn(
              "text-xs",
              stockQuantity > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"
            )}>
              <strong>{stockQuantity}</strong> in magazzino
            </span>
          </div>
        )}
        {coverage !== null && coverage !== undefined && (
          <div className={cn(
            "inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted/50"
          )}>
            <TrendingUp className={cn("h-3.5 w-3.5", getCoverageColor())} />
            <span className={cn("text-xs", getCoverageColor())}>
              <strong>{coverage}%</strong> copertura
            </span>
          </div>
        )}
      </div>

      {/* Status row */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        {estimatedDate && (
          <span>Stima esaurimento: {estimatedDate}</span>
        )}
        {orderStatus && (
          <span className={cn(
            "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium",
            orderStatus === 'shipped' ? 'bg-green-100 text-green-700' :
            orderStatus === 'ordered' ? 'bg-blue-100 text-blue-700' :
            'bg-yellow-100 text-yellow-700'
          )}>
            {orderStatus === 'shipped' ? '🚚 Spedito' :
             orderStatus === 'ordered' ? '📋 Ordinato' :
             '⏳ In elaborazione'}
            {orderDocument && ` (${orderDocument})`}
          </span>
        )}
      </div>
    </div>
  );
}
