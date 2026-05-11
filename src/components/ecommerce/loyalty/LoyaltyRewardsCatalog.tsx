import { useState } from "react";
import { Gift, Star, Package, Truck, Percent, CreditCard, Check, AlertCircle } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  formatPoints, 
  getRewardTypeLabel,
  useRedeemReward,
  type LoyaltyReward,
  type LoyaltyAccount
} from "@/hooks/useLoyalty";
import { cn } from "@/lib/utils";

interface LoyaltyRewardsCatalogProps {
  rewards: LoyaltyReward[];
  account: LoyaltyAccount | null;
  isLoading?: boolean;
}

const rewardTypeIcons: Record<LoyaltyReward['reward_type'], React.ReactNode> = {
  discount_percent: <Percent className="h-5 w-5" />,
  discount_fixed: <CreditCard className="h-5 w-5" />,
  free_shipping: <Truck className="h-5 w-5" />,
  product: <Package className="h-5 w-5" />,
  gift_card: <Gift className="h-5 w-5" />,
};

export function LoyaltyRewardsCatalog({ 
  rewards, 
  account,
  isLoading 
}: LoyaltyRewardsCatalogProps) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedReward, setSelectedReward] = useState<LoyaltyReward | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const redeemMutation = useRedeemReward();

  const filteredRewards = rewards.filter(reward => {
    const matchesSearch = reward.name.toLowerCase().includes(search.toLowerCase()) ||
      reward.description?.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === "all" || reward.reward_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const featuredRewards = filteredRewards.filter(r => r.is_featured);
  const regularRewards = filteredRewards.filter(r => !r.is_featured);

  const handleRedeem = async () => {
    if (!selectedReward || !account) return;

    await redeemMutation.mutateAsync({
      accountId: account.id,
      rewardId: selectedReward.id,
    });

    setConfirmOpen(false);
    setSelectedReward(null);
  };

  const canRedeem = (reward: LoyaltyReward): boolean => {
    if (!account) return false;
    if (account.available_points < reward.points_cost) return false;
    if (!reward.unlimited_stock && (reward.stock ?? 0) <= 0) return false;
    return true;
  };

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-32 w-full mb-3" />
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-4 w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (rewards.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Gift className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
          <h3 className="font-medium">Nessun premio disponibile</h3>
          <p className="text-sm text-muted-foreground mt-1">
            I premi saranno disponibili a breve
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Input
          placeholder="Cerca premio..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:max-w-xs"
        />
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="sm:w-48">
            <SelectValue placeholder="Tipo premio" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i tipi</SelectItem>
            <SelectItem value="discount_percent">Sconto %</SelectItem>
            <SelectItem value="discount_fixed">Sconto fisso</SelectItem>
            <SelectItem value="free_shipping">Spedizione gratis</SelectItem>
            <SelectItem value="product">Prodotto</SelectItem>
            <SelectItem value="gift_card">Gift Card</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Featured rewards */}
      {featuredRewards.length > 0 && (
        <div>
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-500" />
            Premi in evidenza
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {featuredRewards.map(reward => (
              <RewardCard
                key={reward.id}
                reward={reward}
                availablePoints={account?.available_points || 0}
                canRedeem={canRedeem(reward)}
                featured
                onSelect={() => {
                  setSelectedReward(reward);
                  setConfirmOpen(true);
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Regular rewards */}
      {regularRewards.length > 0 && (
        <div>
          {featuredRewards.length > 0 && (
            <h3 className="font-semibold mb-3">Altri premi</h3>
          )}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {regularRewards.map(reward => (
              <RewardCard
                key={reward.id}
                reward={reward}
                availablePoints={account?.available_points || 0}
                canRedeem={canRedeem(reward)}
                onSelect={() => {
                  setSelectedReward(reward);
                  setConfirmOpen(true);
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Confirmation dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conferma riscatto</DialogTitle>
            <DialogDescription>
              Stai per riscattare questo premio
            </DialogDescription>
          </DialogHeader>
          
          {selectedReward && (
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-primary/10 rounded-lg">
                  {rewardTypeIcons[selectedReward.reward_type]}
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold">{selectedReward.name}</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedReward.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <span>Costo in punti</span>
                <span className="font-semibold text-lg">
                  {formatPoints(selectedReward.points_cost)} <Star className="inline h-4 w-4 text-amber-500" />
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <span>I tuoi punti dopo il riscatto</span>
                <span className="font-medium">
                  {formatPoints((account?.available_points || 0) - selectedReward.points_cost)}
                </span>
              </div>

              {selectedReward.terms_conditions && (
                <p className="text-xs text-muted-foreground">
                  {selectedReward.terms_conditions}
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleRedeem}
              disabled={redeemMutation.isPending || !canRedeem(selectedReward!)}
            >
              {redeemMutation.isPending ? "Riscatto in corso..." : "Conferma riscatto"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface RewardCardProps {
  reward: LoyaltyReward;
  availablePoints: number;
  canRedeem: boolean;
  featured?: boolean;
  onSelect: () => void;
}

function RewardCard({ reward, availablePoints, canRedeem, featured, onSelect }: RewardCardProps) {
  const hasEnoughPoints = availablePoints >= reward.points_cost;
  const outOfStock = !reward.unlimited_stock && (reward.stock ?? 0) <= 0;

  return (
    <Card className={cn(
      "overflow-hidden transition-shadow hover:shadow-md",
      featured && "border-amber-300 bg-gradient-to-br from-amber-50/50 to-transparent"
    )}>
      {reward.image_url && (
        <div className="aspect-video bg-muted relative">
          <img 
            src={reward.image_url} 
            alt={reward.name}
            className="w-full h-full object-cover"
          />
          {outOfStock && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <Badge variant="destructive">Esaurito</Badge>
            </div>
          )}
        </div>
      )}
      
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              {rewardTypeIcons[reward.reward_type]}
            </div>
            <Badge variant="secondary" className="text-xs">
              {getRewardTypeLabel(reward.reward_type)}
            </Badge>
          </div>
          {featured && (
            <Star className="h-5 w-5 text-amber-500 fill-amber-500" />
          )}
        </div>
        <CardTitle className="text-base mt-2">{reward.name}</CardTitle>
      </CardHeader>
      
      <CardContent className="pb-3">
        {reward.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {reward.description}
          </p>
        )}
        
        {reward.reward_value && (
          <p className="text-sm font-medium mt-2">
            {reward.reward_type === 'discount_percent' && `${reward.reward_value}% di sconto`}
            {reward.reward_type === 'discount_fixed' && `€${reward.reward_value} di sconto`}
            {reward.reward_type === 'gift_card' && `Gift Card €${reward.reward_value}`}
          </p>
        )}

        {!reward.unlimited_stock && reward.stock !== null && (
          <p className="text-xs text-muted-foreground mt-1">
            {reward.stock} disponibili
          </p>
        )}
      </CardContent>

      <CardFooter className="border-t pt-3">
        <div className="w-full flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
            <span className="font-bold">{formatPoints(reward.points_cost)}</span>
            <span className="text-sm text-muted-foreground">punti</span>
          </div>
          <Button
            size="sm"
            disabled={!canRedeem}
            onClick={onSelect}
          >
            {outOfStock ? (
              "Esaurito"
            ) : !hasEnoughPoints ? (
              <>
                <AlertCircle className="h-4 w-4 mr-1" />
                Punti insufficienti
              </>
            ) : (
              <>
                <Gift className="h-4 w-4 mr-1" />
                Riscatta
              </>
            )}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
