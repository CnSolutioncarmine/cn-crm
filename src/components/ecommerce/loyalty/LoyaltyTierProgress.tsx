import { Medal, ChevronRight, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { 
  formatPoints, 
  getNextTier, 
  type LoyaltyAccount, 
  type LoyaltyTier 
} from "@/hooks/useLoyalty";
import { cn } from "@/lib/utils";

interface LoyaltyTierProgressProps {
  account: LoyaltyAccount;
  tiers: LoyaltyTier[];
  showAllTiers?: boolean;
}

export function LoyaltyTierProgress({ 
  account, 
  tiers,
  showAllTiers = false 
}: LoyaltyTierProgressProps) {
  const currentTier = account.current_tier as LoyaltyTier | undefined;
  const { tier: nextTier, pointsNeeded } = getNextTier(currentTier || null, tiers, account.lifetime_points);

  const progressPercent = nextTier 
    ? Math.min(100, ((account.lifetime_points - (currentTier?.min_points || 0)) / 
        (nextTier.min_points - (currentTier?.min_points || 0))) * 100)
    : 100;

  const sortedTiers = [...tiers].sort((a, b) => a.min_points - b.min_points);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Medal className="h-5 w-5" />
          Il tuo livello fedeltà
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current tier info */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {currentTier && (
              <div 
                className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ backgroundColor: currentTier.badge_color }}
              >
                <Medal className={cn(
                  "h-5 w-5",
                  currentTier.badge_color === '#FFD700' || currentTier.badge_color === '#E5E4E2' 
                    ? 'text-black' 
                    : 'text-white'
                )} />
              </div>
            )}
            <div>
              <p className="font-semibold">{currentTier?.name || "Nessun livello"}</p>
              <p className="text-sm text-muted-foreground">
                Moltiplicatore punti: x{currentTier?.points_multiplier?.toFixed(2) || '1.00'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Punti totali</p>
            <p className="font-semibold">{formatPoints(account.lifetime_points)}</p>
          </div>
        </div>

        {/* Progress to next tier */}
        {nextTier && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Prossimo livello: <span className="font-medium text-foreground">{nextTier.name}</span>
              </span>
              <span className="text-muted-foreground">
                {formatPoints(pointsNeeded)} punti mancanti
              </span>
            </div>
            <Progress value={progressPercent} className="h-2" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{formatPoints(currentTier?.min_points || 0)} pt</span>
              <span>{formatPoints(nextTier.min_points)} pt</span>
            </div>
          </div>
        )}

        {!nextTier && (
          <div className="flex items-center gap-2 text-green-600 bg-green-50 rounded-lg px-3 py-2">
            <Check className="h-4 w-4" />
            <span className="text-sm font-medium">
              Hai raggiunto il livello massimo!
            </span>
          </div>
        )}

        {/* All tiers visualization */}
        {showAllTiers && (
          <div className="pt-4 border-t">
            <p className="text-sm font-medium mb-3">Tutti i livelli</p>
            <div className="space-y-2">
              {sortedTiers.map((tier, index) => {
                const isCurrentTier = tier.id === currentTier?.id;
                const isAchieved = account.lifetime_points >= tier.min_points;
                const isNext = nextTier?.id === tier.id;

                return (
                  <div
                    key={tier.id}
                    className={cn(
                      "flex items-center justify-between p-3 rounded-lg border transition-colors",
                      isCurrentTier && "bg-primary/5 border-primary",
                      isNext && "border-dashed border-amber-400",
                      !isCurrentTier && !isNext && isAchieved && "bg-muted/50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div 
                        className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold",
                          isAchieved ? "opacity-100" : "opacity-40"
                        )}
                        style={{ backgroundColor: tier.badge_color }}
                      >
                        {isAchieved ? (
                          <Check className={cn(
                            "h-4 w-4",
                            tier.badge_color === '#FFD700' || tier.badge_color === '#E5E4E2' 
                              ? 'text-black' 
                              : 'text-white'
                          )} />
                        ) : (
                          <span className={cn(
                            tier.badge_color === '#FFD700' || tier.badge_color === '#E5E4E2' 
                              ? 'text-black' 
                              : 'text-white'
                          )}>
                            {index + 1}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className={cn(
                          "font-medium",
                          !isAchieved && "text-muted-foreground"
                        )}>
                          {tier.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          da {formatPoints(tier.min_points)} punti
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge 
                        variant={isCurrentTier ? "default" : "secondary"}
                        className="text-xs"
                      >
                        x{tier.points_multiplier.toFixed(2)}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tier benefits */}
        {currentTier?.benefits && (currentTier.benefits as string[]).length > 0 && (
          <div className="pt-4 border-t">
            <p className="text-sm font-medium mb-2">I tuoi vantaggi</p>
            <ul className="space-y-1">
              {(currentTier.benefits as string[]).map((benefit, idx) => (
                <li key={idx} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ChevronRight className="h-3 w-3" />
                  {benefit}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
