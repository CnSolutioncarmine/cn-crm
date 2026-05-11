import { useState } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  Star, 
  Plus, 
  Minus, 
  History, 
  Medal, 
  Gift,
  TrendingUp,
  ArrowUpCircle,
  ArrowDownCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useClientLoyaltyAccount,
  useClientLoyaltyTransactions,
  useCreateClientLoyaltyAccount,
  useAdjustClientPoints,
} from "@/hooks/useLoyaltyAdmin";
import { useLoyaltyTiers, formatPoints, getNextTier, getTransactionTypeLabel, getTransactionTypeColor } from "@/hooks/useLoyalty";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { cn } from "@/lib/utils";
import type { LoyaltyTier, LoyaltyTransaction } from "@/hooks/useLoyalty";

interface ClientLoyaltyTabProps {
  clientId: string;
}

export function ClientLoyaltyTab({ clientId }: ClientLoyaltyTabProps) {
  const { currentCompany } = useCompanyContext();
  const { data: account, isLoading: loadingAccount } = useClientLoyaltyAccount(clientId);
  const { data: transactions = [], isLoading: loadingTransactions } = useClientLoyaltyTransactions(account?.id);
  const { data: tiers = [] } = useLoyaltyTiers(currentCompany?.id);
  
  const createAccount = useCreateClientLoyaltyAccount();
  const adjustPoints = useAdjustClientPoints();

  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [adjustType, setAdjustType] = useState<'add' | 'remove'>('add');
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  if (loadingAccount) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  // No loyalty account yet
  if (!account) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Star className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
          <h3 className="font-medium text-lg">Nessun account fedeltà</h3>
          <p className="text-muted-foreground mt-2 mb-4">
            Questo cliente non ha ancora un account fedeltà attivo.
          </p>
          <Button 
            onClick={() => createAccount.mutate(clientId)}
            disabled={createAccount.isPending}
          >
            <Plus className="h-4 w-4 mr-2" />
            Crea account fedeltà
          </Button>
        </CardContent>
      </Card>
    );
  }

  const currentTier = account.current_tier as LoyaltyTier | undefined;
  const { tier: nextTier, pointsNeeded } = getNextTier(currentTier || null, tiers, account.lifetime_points);
  
  const progressPercent = nextTier 
    ? Math.min(100, ((account.lifetime_points - (currentTier?.min_points || 0)) / 
        (nextTier.min_points - (currentTier?.min_points || 0))) * 100)
    : 100;

  const handleAdjustPoints = async () => {
    const amount = parseInt(adjustAmount);
    if (isNaN(amount) || amount <= 0) return;

    await adjustPoints.mutateAsync({
      accountId: account.id,
      points: amount,
      type: adjustType,
      description: adjustReason || (adjustType === 'add' ? 'Aggiunta manuale' : 'Rimozione manuale'),
    });

    setAdjustDialogOpen(false);
    setAdjustAmount("");
    setAdjustReason("");
  };

  return (
    <div className="space-y-6">
      {/* Stats cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-100">
                <Star className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Punti disponibili</p>
                <p className="text-2xl font-bold">{formatPoints(account.available_points)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100">
                <TrendingUp className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Punti totali (lifetime)</p>
                <p className="text-2xl font-bold">{formatPoints(account.lifetime_points)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              {currentTier && (
                <div 
                  className="p-2 rounded-lg"
                  style={{ backgroundColor: currentTier.badge_color + '20' }}
                >
                  <Medal 
                    className="h-5 w-5" 
                    style={{ color: currentTier.badge_color }}
                  />
                </div>
              )}
              <div>
                <p className="text-sm text-muted-foreground">Livello attuale</p>
                <p className="text-xl font-bold">{currentTier?.name || "Nessuno"}</p>
                {currentTier && (
                  <p className="text-xs text-muted-foreground">
                    x{currentTier.points_multiplier.toFixed(2)} moltiplicatore
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Progress to next tier */}
      {nextTier && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Progresso verso {nextTier.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Progress value={progressPercent} className="h-3" />
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>{formatPoints(currentTier?.min_points || 0)} pt</span>
                <span className="font-medium text-foreground">
                  {formatPoints(pointsNeeded)} punti mancanti
                </span>
                <span>{formatPoints(nextTier.min_points)} pt</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <Button
          onClick={() => {
            setAdjustType('add');
            setAdjustDialogOpen(true);
          }}
          className="gap-2"
        >
          <Plus className="h-4 w-4" />
          Aggiungi punti
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setAdjustType('remove');
            setAdjustDialogOpen(true);
          }}
          className="gap-2"
        >
          <Minus className="h-4 w-4" />
          Rimuovi punti
        </Button>
      </div>

      {/* Transactions history */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <History className="h-5 w-5" />
            Storico movimenti
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loadingTransactions ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              Nessun movimento registrato
            </div>
          ) : (
            <ScrollArea className="max-h-80">
              <div className="divide-y">
                {transactions.map((transaction: LoyaltyTransaction) => (
                  <div
                    key={transaction.id}
                    className="flex items-center gap-3 px-6 py-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted">
                      {transaction.points > 0 ? (
                        <ArrowUpCircle className="h-4 w-4 text-green-600" />
                      ) : (
                        <ArrowDownCircle className="h-4 w-4 text-red-600" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {transaction.description || getTransactionTypeLabel(transaction.transaction_type)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(transaction.created_at), "dd MMM yyyy, HH:mm", {
                          locale: it,
                        })}
                      </p>
                    </div>

                    <div className="text-right">
                      <p
                        className={cn(
                          "font-semibold",
                          getTransactionTypeColor(transaction.transaction_type)
                        )}
                      >
                        {transaction.points > 0 ? "+" : ""}
                        {formatPoints(transaction.points)}
                      </p>
                      <Badge variant="secondary" className="text-xs">
                        {getTransactionTypeLabel(transaction.transaction_type)}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Adjust points dialog */}
      <Dialog open={adjustDialogOpen} onOpenChange={setAdjustDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {adjustType === 'add' ? 'Aggiungi punti' : 'Rimuovi punti'}
            </DialogTitle>
            <DialogDescription>
              {adjustType === 'add' 
                ? 'Aggiungi punti manualmente all\'account del cliente'
                : 'Rimuovi punti dall\'account del cliente'
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Quantità punti</label>
              <Input
                type="number"
                min="1"
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                placeholder="Es: 100"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Motivazione</label>
              <Textarea
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Es: Compensazione per disservizio"
                rows={3}
              />
            </div>

            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm">
                <span className="text-muted-foreground">Saldo attuale: </span>
                <span className="font-medium">{formatPoints(account.available_points)} punti</span>
              </p>
              {adjustAmount && !isNaN(parseInt(adjustAmount)) && (
                <p className="text-sm mt-1">
                  <span className="text-muted-foreground">Nuovo saldo: </span>
                  <span className="font-medium">
                    {formatPoints(
                      adjustType === 'add'
                        ? account.available_points + parseInt(adjustAmount)
                        : Math.max(0, account.available_points - parseInt(adjustAmount))
                    )} punti
                  </span>
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleAdjustPoints}
              disabled={!adjustAmount || adjustPoints.isPending}
              variant={adjustType === 'remove' ? 'destructive' : 'default'}
            >
              {adjustPoints.isPending ? 'Salvataggio...' : 'Conferma'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
