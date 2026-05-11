import React from 'react';
import { Sparkles, TrendingUp, Gift, Package, ShoppingBag, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface QuickReply {
  id: string;
  label: string;
  value: string;
  icon?: 'trending' | 'gift' | 'package' | 'bag' | 'sparkles';
  badge?: string;
  badgeVariant?: 'default' | 'secondary' | 'destructive' | 'outline';
  category?: 'suggestion' | 'offer' | 'action';
}

interface QuickRepliesPanelProps {
  replies: QuickReply[];
  onSelect: (value: string) => void;
  isLoading?: boolean;
  title?: string;
  compact?: boolean;
  className?: string;
}

const iconMap = {
  trending: TrendingUp,
  gift: Gift,
  package: Package,
  bag: ShoppingBag,
  sparkles: Sparkles,
};

export function QuickRepliesPanel({
  replies,
  onSelect,
  isLoading,
  title = 'Suggerimenti',
  compact = false,
  className,
}: QuickRepliesPanelProps) {
  if (isLoading) {
    return (
      <div className={cn("space-y-2", className)}>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 animate-pulse" />
          <span>Caricamento suggerimenti...</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3].map(i => (
            <div 
              key={i}
              className="h-8 w-24 bg-muted rounded-full animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (replies.length === 0) return null;

  // Group replies by category
  const offers = replies.filter(r => r.category === 'offer');
  const suggestions = replies.filter(r => r.category === 'suggestion' || !r.category);
  const actions = replies.filter(r => r.category === 'action');

  return (
    <div className={cn("space-y-3", className)}>
      {/* Offers Section */}
      {offers.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-orange-600 dark:text-orange-400">
            <Gift className="h-3.5 w-3.5" />
            <span>Offerte del Momento</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {offers.map(reply => {
              const Icon = reply.icon ? iconMap[reply.icon] : Gift;
              return (
                <Button
                  key={reply.id}
                  variant="outline"
                  size="sm"
                  onClick={() => onSelect(reply.value)}
                  className={cn(
                    "h-auto py-2 px-3 text-xs rounded-xl",
                    "bg-gradient-to-r from-orange-50 to-amber-50",
                    "border-orange-200 hover:border-orange-400",
                    "hover:bg-orange-100 group transition-all",
                    "dark:from-orange-950/50 dark:to-amber-950/50",
                    "dark:border-orange-800 dark:hover:border-orange-600"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 mr-1.5 text-orange-500" />
                  <span>{reply.label}</span>
                  {reply.badge && (
                    <Badge 
                      variant={reply.badgeVariant || "destructive"} 
                      className="ml-2 text-[10px] px-1.5 py-0"
                    >
                      {reply.badge}
                    </Badge>
                  )}
                  <ArrowRight className="h-3 w-3 ml-1 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Suggestions Section */}
      {suggestions.length > 0 && (
        <div className="space-y-2">
          {!compact && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>{title}</span>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {suggestions.map(reply => {
              const Icon = reply.icon ? iconMap[reply.icon] : null;
              return (
                <Button
                  key={reply.id}
                  variant="outline"
                  size="sm"
                  onClick={() => onSelect(reply.value)}
                  className={cn(
                    "h-auto py-1.5 px-3 text-xs rounded-full",
                    "hover:bg-primary/10 hover:border-primary/50",
                    "transition-all group"
                  )}
                >
                  {Icon && <Icon className="h-3 w-3 mr-1.5 text-primary/70" />}
                  <span>{reply.label}</span>
                  {reply.badge && (
                    <Badge 
                      variant={reply.badgeVariant || "secondary"} 
                      className="ml-1.5 text-[10px] px-1.5 py-0"
                    >
                      {reply.badge}
                    </Badge>
                  )}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions Section */}
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {actions.map(reply => {
            const Icon = reply.icon ? iconMap[reply.icon] : null;
            return (
              <Button
                key={reply.id}
                variant="ghost"
                size="sm"
                onClick={() => onSelect(reply.value)}
                className="h-auto py-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                {Icon && <Icon className="h-3 w-3 mr-1" />}
                <span>{reply.label}</span>
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
