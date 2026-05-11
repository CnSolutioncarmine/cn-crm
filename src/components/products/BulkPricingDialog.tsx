import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Sparkles, Play, Loader2, CheckCircle, AlertTriangle, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface BulkPricingResult {
  product_id: string;
  sku: string;
  name: string;
  previous_price: number;
  new_price: number;
  margin_percent: number;
  source: string;
  reason: string;
}

interface BulkPricingDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerButton?: boolean;
}

export function BulkPricingDialog({ 
  open: controlledOpen, 
  onOpenChange: controlledOnOpenChange,
  triggerButton = true 
}: BulkPricingDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;
  const [minMargin, setMinMargin] = useState("10");
  const [dryRun, setDryRun] = useState(true);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<BulkPricingResult[]>([]);
  const [stats, setStats] = useState<{
    processed: number;
    updated: number;
    skipped: number;
    errors: number;
    total: number;
  } | null>(null);

  const formatPrice = (value: number) =>
    `€ ${value.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const runBulkPricing = async () => {
    setRunning(true);
    setProgress(0);
    setResults([]);
    setStats(null);

    const marginPercent = parseFloat(minMargin) || 10;
    const batchSize = 50;
    let offset = 0;
    let allResults: BulkPricingResult[] = [];
    let totalStats = { processed: 0, updated: 0, skipped: 0, errors: 0, total: 0 };

    try {
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase.functions.invoke("bulk-competitor-pricing", {
          body: {
            min_margin_percent: marginPercent,
            batch_size: batchSize,
            offset,
            dry_run: dryRun,
          },
        });

        if (error) throw error;

        if (data.success) {
          totalStats.processed += data.processed || 0;
          totalStats.updated += data.updated || 0;
          totalStats.skipped += data.skipped || 0;
          totalStats.errors += data.errors || 0;
          totalStats.total = data.total || 0;

          if (data.details) {
            allResults = [...allResults, ...data.details];
          }

          setProgress(Math.min(100, ((offset + batchSize) / (data.total || 1)) * 100));
          setResults(allResults);
          setStats(totalStats);

          hasMore = data.has_more;
          offset = data.next_offset || 0;
        } else {
          throw new Error(data.error || "Errore sconosciuto");
        }
      }

      setProgress(100);
      toast.success(
        dryRun
          ? `Anteprima completata: ${totalStats.updated} prodotti da aggiornare`
          : `Aggiornati ${totalStats.updated} prodotti su ${totalStats.total}`
      );
    } catch (error: any) {
      console.error("Bulk pricing error:", error);
      toast.error(`Errore: ${error.message}`);
    } finally {
      setRunning(false);
    }
  };

  const applyChanges = async () => {
    setDryRun(false);
    await runBulkPricing();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {triggerButton && (
        <DialogTrigger asChild>
          <Button variant="outline" className="gap-2">
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">Prezzi Competitivi</span>
            <span className="sm:hidden">AI Prezzi</span>
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Aggiornamento Prezzi Massivo
          </DialogTitle>
          <DialogDescription>
            Analizza e aggiorna automaticamente i prezzi di vendita basandosi sui dati dei concorrenti
            con un margine minimo garantito.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          {/* Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
            <div className="space-y-2">
              <Label htmlFor="minMargin">Margine Minimo (%)</Label>
              <Input
                id="minMargin"
                type="number"
                value={minMargin}
                onChange={(e) => setMinMargin(e.target.value)}
                min="0"
                max="100"
                step="1"
                disabled={running}
              />
              <p className="text-xs text-muted-foreground">
                Markup minimo sul prezzo di acquisto
              </p>
            </div>

            <div className="space-y-2">
              <Label>Modalità</Label>
              <div className="flex items-center gap-3 pt-1">
                <Switch
                  checked={dryRun}
                  onCheckedChange={setDryRun}
                  disabled={running}
                />
                <span className="text-sm">
                  {dryRun ? "Solo anteprima" : "Applica modifiche"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {dryRun 
                  ? "Mostra le modifiche senza applicarle"
                  : "Aggiorna direttamente i prezzi nel database"
                }
              </p>
            </div>
          </div>

          {/* Progress */}
          {(running || stats) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progresso</span>
                <span>{progress.toFixed(0)}%</span>
              </div>
              <Progress value={progress} />
              {stats && (
                <div className="flex flex-wrap gap-2 mt-2">
                  <Badge variant="outline">
                    Processati: {stats.processed}/{stats.total}
                  </Badge>
                  <Badge variant="default" className="bg-green-600">
                    Aggiornati: {stats.updated}
                  </Badge>
                  <Badge variant="secondary">
                    Saltati: {stats.skipped}
                  </Badge>
                  {stats.errors > 0 && (
                    <Badge variant="destructive">
                      Errori: {stats.errors}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <ScrollArea className="flex-1 border rounded-lg">
              <div className="p-2 space-y-2">
                {results.slice(0, 100).map((r, i) => (
                  <div
                    key={i}
                    className="p-2 sm:p-3 bg-muted/30 rounded-lg text-xs sm:text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{r.sku || r.name}</p>
                        <p className="text-muted-foreground truncate text-xs">
                          {r.name}
                        </p>
                      </div>
                      <Badge
                        variant={r.source === "ai_suggested" ? "default" : "secondary"}
                        className="shrink-0 text-[10px]"
                      >
                        {r.source === "ai_suggested" ? "AI" : "Margine"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-muted-foreground line-through">
                        {formatPrice(r.previous_price)}
                      </span>
                      <span>→</span>
                      <span className="font-bold text-primary">
                        {formatPrice(r.new_price)}
                      </span>
                      <span className="text-xs text-muted-foreground">+ IVA</span>
                      <span className="ml-auto text-green-600 text-xs">
                        +{r.margin_percent.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ))}
                {results.length > 100 && (
                  <p className="text-center text-xs text-muted-foreground py-2">
                    ... e altri {results.length - 100} prodotti
                  </p>
                )}
              </div>
            </ScrollArea>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              onClick={runBulkPricing}
              disabled={running}
              variant={dryRun ? "outline" : "default"}
              className="flex-1"
            >
              {running ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : dryRun ? (
                <Play className="h-4 w-4 mr-2" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              {running
                ? "Analisi in corso..."
                : dryRun
                  ? "Anteprima"
                  : "Applica Prezzi"
              }
            </Button>

            {dryRun && results.length > 0 && !running && (
              <Button onClick={applyChanges} className="flex-1">
                <CheckCircle className="h-4 w-4 mr-2" />
                Applica {stats?.updated || 0} Modifiche
              </Button>
            )}
          </div>

          {dryRun && (
            <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              Modalità anteprima attiva - nessuna modifica verrà salvata
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
