import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { History, TrendingUp, TrendingDown, Minus, Sparkles, Upload, Edit, Layers } from "lucide-react";

interface PriceChange {
  id: string;
  previous_price: number | null;
  new_price: number;
  change_source: string;
  change_reason: string | null;
  competitor_avg_at_change: number | null;
  competitor_min_at_change: number | null;
  margin_percent_at_change: number | null;
  created_at: string;
}

interface ProductPriceChangeHistoryProps {
  productId: string;
  refreshKey?: number;
}

const sourceLabels: Record<string, { label: string; icon: typeof Sparkles }> = {
  ai_suggested: { label: "AI Suggerito", icon: Sparkles },
  manual: { label: "Manuale", icon: Edit },
  import: { label: "Import", icon: Upload },
  bulk_update: { label: "Aggiornamento Massivo", icon: Layers },
  scheduled_update: { label: "Aggiornamento Automatico", icon: Layers },
};

export function ProductPriceChangeHistory({ productId, refreshKey }: ProductPriceChangeHistoryProps) {
  const [changes, setChanges] = useState<PriceChange[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("product_price_changes")
        .select("*")
        .eq("product_id", productId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!error && data) {
        setChanges(data);
      }
      setLoading(false);
    };

    if (productId) {
      fetchHistory();
    }
  }, [productId, refreshKey]);

  const formatPrice = (value: number) =>
    `€ ${value.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const getPriceChange = (prev: number | null, curr: number) => {
    if (!prev) return null;
    const diff = ((curr - prev) / prev) * 100;
    return diff;
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3 sm:pb-6">
        <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
          <History className="h-4 w-4 sm:h-5 sm:w-5" />
          Storico Modifiche Prezzo
        </CardTitle>
      </CardHeader>
      <CardContent className="px-3 sm:px-6">
        {changes.length > 0 ? (
          <div className="space-y-3">
            {changes.map((change) => {
              const percentChange = getPriceChange(change.previous_price, change.new_price);
              const sourceInfo = sourceLabels[change.change_source] || { label: change.change_source, icon: Edit };
              const SourceIcon = sourceInfo.icon;

              return (
                <div
                  key={change.id}
                  className="p-3 sm:p-4 border rounded-lg space-y-2 sm:space-y-3"
                >
                  {/* Header row */}
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="gap-1 text-xs">
                      <SourceIcon className="h-3 w-3" />
                      {sourceInfo.label}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(change.created_at), "dd MMM yyyy HH:mm", { locale: it })}
                    </span>
                  </div>

                  {/* Price change row */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 sm:gap-3 flex-1">
                      {change.previous_price !== null ? (
                        <>
                          <span className="text-sm text-muted-foreground line-through">
                            {formatPrice(change.previous_price)}
                          </span>
                          <span className="text-muted-foreground">→</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Nuovo: </span>
                      )}
                      <span className="font-bold text-sm sm:text-base">
                        {formatPrice(change.new_price)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">+ IVA</span>
                    </div>

                    {percentChange !== null && (
                      <div className={`flex items-center gap-1 text-sm font-medium ${
                        percentChange > 0 ? "text-destructive" : 
                        percentChange < 0 ? "text-green-600" : "text-muted-foreground"
                      }`}>
                        {percentChange > 0 ? (
                          <TrendingUp className="h-4 w-4" />
                        ) : percentChange < 0 ? (
                          <TrendingDown className="h-4 w-4" />
                        ) : (
                          <Minus className="h-4 w-4" />
                        )}
                        {percentChange > 0 ? "+" : ""}{percentChange.toFixed(1)}%
                      </div>
                    )}
                  </div>

                  {/* Details row */}
                  {(change.margin_percent_at_change !== null || change.competitor_avg_at_change !== null) && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1 border-t">
                      {change.margin_percent_at_change !== null && (
                        <span>
                          Margine: <span className={change.margin_percent_at_change >= 10 ? "text-green-600" : "text-yellow-600"}>
                            {change.margin_percent_at_change.toFixed(1)}%
                          </span>
                        </span>
                      )}
                      {change.competitor_avg_at_change !== null && (
                        <span>Media concorr.: {formatPrice(change.competitor_avg_at_change)}</span>
                      )}
                      {change.competitor_min_at_change !== null && (
                        <span>Min concorr.: {formatPrice(change.competitor_min_at_change)}</span>
                      )}
                    </div>
                  )}

                  {/* Reason */}
                  {change.change_reason && (
                    <p className="text-xs text-muted-foreground italic">
                      "{change.change_reason}"
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <History className="h-10 w-10 mx-auto mb-3 opacity-50" />
            <p className="text-sm">Nessuna modifica prezzo registrata</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
