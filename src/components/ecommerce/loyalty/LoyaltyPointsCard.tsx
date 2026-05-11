import { Star, TrendingUp, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPoints, type LoyaltyAccount, type LoyaltyTier } from "@/hooks/useLoyalty";
import { cn } from "@/lib/utils";

interface LoyaltyPointsCardProps {
  account: LoyaltyAccount | null;
  isLoading?: boolean;
  compact?: boolean;
  onViewDetails?: () => void;
}

export function LoyaltyPointsCard({ 
  account, 
  isLoading, 
  compact = false,
  onViewDetails 
}: LoyaltyPointsCardProps) {
  if (isLoading) {
    return compact ? (
      <Skeleton className="h-8 w-24" />
    ) : (
      <Card>
        <CardContent className="p-4">
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!account) {
    return null;
  }

  const tier = account.current_tier as LoyaltyTier | undefined;

  if (compact) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="gap-2 font-medium"
        onClick={onViewDetails}
      >
        <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
        <span>{formatPoints(account.available_points)} punti</span>
        {tier && (
          <Badge 
            variant="secondary" 
            className="text-xs"
            style={{ backgroundColor: tier.badge_color + '20', color: tier.badge_color }}
          >
            {tier.name}
          </Badge>
        )}
      </Button>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div 
          className="p-4"
          style={{ 
            background: tier 
              ? `linear-gradient(135deg, ${tier.badge_color}15, ${tier.badge_color}05)` 
              : undefined 
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div 
                className={cn(
                  "flex items-center justify-center w-12 h-12 rounded-full",
                  "bg-gradient-to-br from-amber-400 to-amber-600 shadow-lg"
                )}
              >
                <Star className="h-6 w-6 text-white fill-white" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">I tuoi punti</p>
                <p className="text-2xl font-bold">
                  {formatPoints(account.available_points)}
                </p>
              </div>
            </div>
            
            {tier && (
              <Badge 
                className="text-sm px-3 py-1"
                style={{ 
                  backgroundColor: tier.badge_color,
                  color: tier.badge_color === '#FFD700' || tier.badge_color === '#E5E4E2' ? '#000' : '#fff'
                }}
              >
                {tier.name}
              </Badge>
            )}
          </div>

          {account.points_expiring_soon > 0 && account.next_expiry_date && (
            <div className="mt-3 flex items-center gap-2 text-sm text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
              <TrendingUp className="h-4 w-4" />
              <span>
                {formatPoints(account.points_expiring_soon)} punti in scadenza il{" "}
                {new Date(account.next_expiry_date).toLocaleDateString("it-IT")}
              </span>
            </div>
          )}

          {onViewDetails && (
            <Button 
              variant="ghost" 
              className="w-full mt-3 justify-between"
              onClick={onViewDetails}
            >
              Visualizza dettagli e premi
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
