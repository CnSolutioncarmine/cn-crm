import { format } from "date-fns";
import { it } from "date-fns/locale";
import { ArrowUpCircle, ArrowDownCircle, Clock, Gift, Star, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatPoints,
  getTransactionTypeColor,
  getTransactionTypeLabel,
  type LoyaltyTransaction,
} from "@/hooks/useLoyalty";
import { cn } from "@/lib/utils";

interface LoyaltyTransactionsListProps {
  transactions: LoyaltyTransaction[];
  isLoading?: boolean;
  maxHeight?: string;
}

const transactionIcons: Record<LoyaltyTransaction['transaction_type'], React.ReactNode> = {
  earned: <ArrowUpCircle className="h-4 w-4 text-green-600" />,
  spent: <ArrowDownCircle className="h-4 w-4 text-red-600" />,
  expired: <Clock className="h-4 w-4 text-gray-400" />,
  bonus: <Gift className="h-4 w-4 text-purple-600" />,
  manual_add: <ArrowUpCircle className="h-4 w-4 text-green-600" />,
  manual_remove: <ArrowDownCircle className="h-4 w-4 text-red-600" />,
  referral: <Users className="h-4 w-4 text-blue-600" />,
  welcome: <Star className="h-4 w-4 text-amber-500" />,
};

export function LoyaltyTransactionsList({
  transactions,
  isLoading,
  maxHeight = "400px",
}: LoyaltyTransactionsListProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Storico movimenti</CardTitle>
        </CardHeader>
        <CardContent>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3 py-3 border-b last:border-0">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-4 w-48 mb-1" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-5 w-16" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (transactions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Storico movimenti</CardTitle>
        </CardHeader>
        <CardContent className="text-center py-8">
          <Clock className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground">Nessun movimento registrato</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Storico movimenti</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea style={{ maxHeight }}>
          <div className="divide-y">
            {transactions.map((transaction) => (
              <div
                key={transaction.id}
                className="flex items-center gap-3 px-6 py-3 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted">
                  {transactionIcons[transaction.transaction_type]}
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
      </CardContent>
    </Card>
  );
}
