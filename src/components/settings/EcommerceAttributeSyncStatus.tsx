import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, CheckCircle2, Loader2, AlertCircle, Tags } from "lucide-react";
import { toast } from "sonner";

export function EcommerceAttributeSyncStatus() {
  const [isSyncing, setIsSyncing] = useState(false);

  const { data: syncStats, refetch } = useQuery({
    queryKey: ["attribute-sync-status"],
    queryFn: async () => {
      // Get offset and total counts
      const [offsetResult, countResult] = await Promise.all([
        supabase
          .from("app_settings")
          .select("value")
          .eq("key", "ftp_image_sync_offset")
          .maybeSingle(),
        supabase
          .from("products")
          .select("technical_specs", { count: "exact", head: false })
          .eq("is_active", true)
      ]);

      const currentOffset = parseInt(offsetResult.data?.value || "0");
      const totalProducts = countResult.count || 0;

      // Count products with attributes
      const { count: withAttributes } = await supabase
        .from("products")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true)
        .not("technical_specs", "is", null)
        .like("technical_specs", '%"attributes":%');

      return {
        currentOffset,
        totalProducts,
        withAttributes: withAttributes || 0,
        progress: totalProducts > 0 ? Math.round((withAttributes || 0) / totalProducts * 100) : 0,
      };
    },
    refetchInterval: isSyncing ? 10000 : false,
  });

  const handleManualSync = async () => {
    setIsSyncing(true);
    toast.info("Avvio sincronizzazione batch...");
    
    try {
      const { error } = await supabase.functions.invoke("ftp-sync-images", {
        body: { batch_size: 500 }
      });
      
      if (error) throw error;
      toast.success("Batch completato! Prossimo batch automatico tra 2 minuti.");
      refetch();
    } catch (err) {
      toast.error("Errore: " + (err instanceof Error ? err.message : "Sconosciuto"));
    } finally {
      setIsSyncing(false);
    }
  };

  const isComplete = syncStats?.progress === 100;
  const isInProgress = (syncStats?.currentOffset || 0) > 0 && !isComplete;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Tags className="w-4 h-4" />
          Sincronizzazione Attributi
          {isComplete && <Badge variant="default" className="bg-primary"><CheckCircle2 className="w-3 h-3 mr-1" />Completato</Badge>}
          {isInProgress && <Badge variant="secondary"><Loader2 className="w-3 h-3 mr-1 animate-spin" />In corso</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Prodotti con attributi</span>
            <span className="font-medium">{syncStats?.withAttributes?.toLocaleString()} / {syncStats?.totalProducts?.toLocaleString()}</span>
          </div>
          <Progress value={syncStats?.progress || 0} className="h-2" />
          <p className="text-xs text-muted-foreground">
            {syncStats?.progress}% completato • Offset corrente: {syncStats?.currentOffset}
          </p>
        </div>

        {!isComplete && (
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleManualSync}
              disabled={isSyncing}
            >
              {isSyncing ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Esegui Batch Manuale
            </Button>
            <span className="text-xs text-muted-foreground">
              Il cron automatico esegue ogni 2 minuti
            </span>
          </div>
        )}

        {isComplete && (
          <div className="flex items-center gap-2 text-sm text-primary">
            <CheckCircle2 className="w-4 h-4" />
            Tutti i prodotti hanno gli attributi sincronizzati
          </div>
        )}
      </CardContent>
    </Card>
  );
}
