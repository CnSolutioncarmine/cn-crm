import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Star, Gift, History, Medal } from "lucide-react";
import { LoyaltyPointsCard } from "./LoyaltyPointsCard";
import { LoyaltyTierProgress } from "./LoyaltyTierProgress";
import { LoyaltyRewardsCatalog } from "./LoyaltyRewardsCatalog";
import { LoyaltyTransactionsList } from "./LoyaltyTransactionsList";
import { 
  useLoyaltyAccount, 
  useLoyaltyTiers, 
  useLoyaltyRewards, 
  useLoyaltyTransactions,
  useLoyaltyRedemptions,
  type LoyaltyRedemption
} from "@/hooks/useLoyalty";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

interface LoyaltyDashboardProps {
  companyId: string;
}

export function LoyaltyDashboard({ companyId }: LoyaltyDashboardProps) {
  const { data: account, isLoading: loadingAccount } = useLoyaltyAccount(companyId);
  const { data: tiers = [], isLoading: loadingTiers } = useLoyaltyTiers(companyId);
  const { data: rewards = [], isLoading: loadingRewards } = useLoyaltyRewards(companyId);
  const { data: transactions = [], isLoading: loadingTransactions } = useLoyaltyTransactions(account?.id);
  const { data: redemptions = [], isLoading: loadingRedemptions } = useLoyaltyRedemptions(account?.id);

  const isLoading = loadingAccount || loadingTiers;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!account) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Star className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
          <h3 className="font-medium text-lg">Programma fedeltà</h3>
          <p className="text-muted-foreground mt-2">
            Effettua il tuo primo acquisto per attivare il programma fedeltà e iniziare ad accumulare punti!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Points overview */}
      <LoyaltyPointsCard account={account} />

      {/* Tier progress */}
      {tiers.length > 0 && (
        <LoyaltyTierProgress account={account} tiers={tiers} showAllTiers />
      )}

      {/* Tabs for rewards, history, redemptions */}
      <Tabs defaultValue="rewards" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="rewards" className="gap-2">
            <Gift className="h-4 w-4" />
            <span className="hidden sm:inline">Premi</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">Storico</span>
          </TabsTrigger>
          <TabsTrigger value="redemptions" className="gap-2">
            <Medal className="h-4 w-4" />
            <span className="hidden sm:inline">I miei premi</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rewards">
          <LoyaltyRewardsCatalog 
            rewards={rewards} 
            account={account} 
            isLoading={loadingRewards} 
          />
        </TabsContent>

        <TabsContent value="history">
          <LoyaltyTransactionsList 
            transactions={transactions} 
            isLoading={loadingTransactions}
            maxHeight="500px"
          />
        </TabsContent>

        <TabsContent value="redemptions">
          <RedemptionsList 
            redemptions={redemptions} 
            isLoading={loadingRedemptions} 
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface RedemptionsListProps {
  redemptions: LoyaltyRedemption[];
  isLoading?: boolean;
}

function RedemptionsList({ redemptions, isLoading }: RedemptionsListProps) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-20 w-full mb-3" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (redemptions.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Medal className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
          <h3 className="font-medium">Nessun premio riscattato</h3>
          <p className="text-sm text-muted-foreground mt-1">
            I premi che riscatterai appariranno qui
          </p>
        </CardContent>
      </Card>
    );
  }

  const statusLabels: Record<LoyaltyRedemption['status'], string> = {
    pending: "In attesa",
    approved: "Approvato",
    shipped: "Spedito",
    completed: "Completato",
    cancelled: "Annullato",
    expired: "Scaduto",
  };

  const statusColors: Record<LoyaltyRedemption['status'], string> = {
    pending: "bg-yellow-100 text-yellow-800",
    approved: "bg-blue-100 text-blue-800",
    shipped: "bg-purple-100 text-purple-800",
    completed: "bg-green-100 text-green-800",
    cancelled: "bg-red-100 text-red-800",
    expired: "bg-gray-100 text-gray-800",
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">I miei premi riscattati</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y">
          {redemptions.map((redemption) => (
            <div key={redemption.id} className="p-4 hover:bg-muted/50 transition-colors">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium">
                    {redemption.reward?.name || "Premio"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(redemption.created_at), "dd MMMM yyyy", { locale: it })}
                  </p>
                  {redemption.coupon_code && (
                    <div className="mt-2">
                      <p className="text-xs text-muted-foreground">Codice coupon:</p>
                      <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                        {redemption.coupon_code}
                      </code>
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <Badge className={statusColors[redemption.status]}>
                    {statusLabels[redemption.status]}
                  </Badge>
                  <p className="text-sm text-muted-foreground mt-1">
                    -{redemption.points_spent} punti
                  </p>
                </div>
              </div>
              {redemption.expires_at && redemption.status !== 'completed' && redemption.status !== 'cancelled' && (
                <p className="text-xs text-amber-600 mt-2">
                  Valido fino al {format(new Date(redemption.expires_at), "dd/MM/yyyy")}
                </p>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
