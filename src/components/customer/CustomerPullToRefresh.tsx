import { Loader2, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CustomerPullToRefreshProps {
  pullDistance: number;
  isRefreshing: boolean;
  threshold?: number;
}

export function CustomerPullToRefresh({ pullDistance, isRefreshing, threshold = 80 }: CustomerPullToRefreshProps) {
  if (pullDistance === 0 && !isRefreshing) return null;
  
  const progress = Math.min(pullDistance / threshold, 1);
  const ready = pullDistance >= threshold;

  return (
    <div 
      className="flex items-center justify-center overflow-hidden transition-all"
      style={{ height: pullDistance }}
    >
      <div className={cn(
        "flex items-center gap-2 text-xs text-muted-foreground transition-all",
        ready && "text-primary"
      )}>
        {isRefreshing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Aggiornamento...</span>
          </>
        ) : (
          <>
            <ArrowDown 
              className={cn("h-4 w-4 transition-transform", ready && "rotate-180")}
              style={{ opacity: progress }}
            />
            <span>{ready ? 'Rilascia per aggiornare' : 'Trascina per aggiornare'}</span>
          </>
        )}
      </div>
    </div>
  );
}
