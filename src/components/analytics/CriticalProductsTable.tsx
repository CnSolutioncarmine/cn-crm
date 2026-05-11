import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { useCriticalProducts } from "@/hooks/usePricingAnalytics";
import { AlertTriangle, ExternalLink, ChevronLeft, ChevronRight, Wrench, Loader2, CheckCircle, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

interface FixResult {
  product_id: string;
  sku: string;
  name: string;
  old_price: number;
  new_price: number;
  margin_percent: number;
  source: string;
}

export function CriticalProductsTable() {
  const [page, setPage] = useState(0);
  const limit = 10;
  const { data, isLoading } = useCriticalProducts(limit, page * limit);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [fixDialogOpen, setFixDialogOpen] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [fixResults, setFixResults] = useState<FixResult[]>([]);
  const [fixStats, setFixStats] = useState<{ total_critical: number; total_fixed: number } | null>(null);
  const [isDryRun, setIsDryRun] = useState(true);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  const getMarginBadge = (margin: number) => {
    if (margin < 0) {
      return <Badge variant="destructive">{margin.toFixed(1)}%</Badge>;
    }
    return <Badge variant="secondary">{margin.toFixed(1)}%</Badge>;
  };

  const runFixPrices = async (dryRun: boolean) => {
    setFixing(true);
    setIsDryRun(dryRun);
    setFixResults([]);
    setFixStats(null);

    try {
      const { data: result, error } = await supabase.functions.invoke("fix-critical-prices", {
        body: { dry_run: dryRun },
      });

      if (error) throw error;

      if (result.success) {
        setFixResults(result.details || []);
        setFixStats({ total_critical: result.total_critical, total_fixed: result.total_fixed });

        if (!dryRun) {
          toast.success(`${result.total_fixed} prezzi corretti con successo`);
          queryClient.invalidateQueries({ queryKey: ["critical-products"] });
          queryClient.invalidateQueries({ queryKey: ["pricing-analytics-summary"] });
          queryClient.invalidateQueries({ queryKey: ["margin-distribution"] });
        }
      } else {
        throw new Error(result.error || "Errore sconosciuto");
      }
    } catch (err: any) {
      console.error("Fix prices error:", err);
      toast.error(`Errore: ${err.message}`);
    } finally {
      setFixing(false);
    }
  };

  const handleOpenFixDialog = () => {
    setFixDialogOpen(true);
    setFixResults([]);
    setFixStats(null);
    setIsDryRun(true);
    // Auto-run preview
    runFixPrices(true);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Prodotti Critici
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Prodotti Critici
            <Badge variant="secondary" className="ml-2">
              Margine &lt; 10%
            </Badge>
          </CardTitle>
          {data && data.length > 0 && (
            <Button size="sm" onClick={handleOpenFixDialog}>
              <Wrench className="h-4 w-4 mr-2" />
              Correggi Prezzi
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {data && data.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>SKU</TableHead>
                      <TableHead>Prodotto</TableHead>
                      <TableHead>Brand</TableHead>
                      <TableHead className="text-right">Acquisto + IVA</TableHead>
                      <TableHead className="text-right">Vendita + IVA</TableHead>
                      <TableHead className="text-right">Margine</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((product) => (
                      <TableRow key={product.id}>
                        <TableCell className="font-mono text-xs">
                          {product.sku?.slice(0, 15) || "-"}
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          {product.name}
                        </TableCell>
                        <TableCell>{product.brand || "-"}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(product.purchase_price)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(product.sale_price)}
                        </TableCell>
                        <TableCell className="text-right">
                          {getMarginBadge(product.margin_pct)}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/prodotti/${product.id}`)}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-end gap-2 mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(Math.max(0, page - 1))}
                  disabled={page === 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm text-muted-foreground">
                  Pagina {page + 1}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={data.length < limit}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <AlertTriangle className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Nessun prodotto critico trovato</p>
              <p className="text-sm">Tutti i prodotti hanno margine ≥ 10%</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fix Prices Dialog */}
      <Dialog open={fixDialogOpen} onOpenChange={setFixDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              Correggi Prezzi Critici
            </DialogTitle>
            <DialogDescription>
              Applica le regole di markup configurate ai prodotti con margine inferiore al 10%. 
              Se nessuna regola corrisponde, viene applicato un markup del 10% come fallback.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-hidden flex flex-col gap-4">
            {fixing && (
              <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span className="text-sm">Analisi in corso...</span>
              </div>
            )}

            {fixStats && (
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">
                  Prodotti critici: {fixStats.total_critical}
                </Badge>
                <Badge variant="default" className="bg-green-600">
                  Da correggere: {fixStats.total_fixed}
                </Badge>
                {isDryRun && (
                  <Badge variant="secondary">
                    <Eye className="h-3 w-3 mr-1" />
                    Anteprima
                  </Badge>
                )}
              </div>
            )}

            {fixResults.length > 0 && (
              <ScrollArea className="flex-1 border rounded-lg max-h-[400px]">
                <div className="p-2 space-y-2">
                  {fixResults.map((r, i) => (
                    <div key={i} className="p-3 bg-muted/30 rounded-lg text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate font-mono text-xs">{r.sku || "—"}</p>
                          <p className="text-muted-foreground truncate text-xs">{r.name}</p>
                        </div>
                        <Badge variant="secondary" className="shrink-0 text-[10px]">
                          {r.source.split("(")[0].replace("_rule", "").replace("_", " ")}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-muted-foreground line-through text-xs">
                          {formatCurrency(r.old_price)}
                        </span>
                        <span className="text-xs">→</span>
                        <span className="font-bold text-primary text-xs">
                          {formatCurrency(r.new_price)}
                        </span>
                        <span className="text-[10px] text-muted-foreground">+ IVA</span>
                        <span className="ml-auto text-green-600 text-xs font-medium">
                          +{r.margin_percent.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}

            {!fixing && fixStats && fixResults.length === 0 && (
              <div className="text-center py-6 text-muted-foreground">
                <CheckCircle className="h-10 w-10 mx-auto mb-2 text-green-500" />
                <p>Nessuna correzione necessaria</p>
              </div>
            )}
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            {isDryRun && fixResults.length > 0 && !fixing && (
              <Button onClick={() => runFixPrices(false)} className="w-full sm:w-auto">
                <CheckCircle className="h-4 w-4 mr-2" />
                Applica {fixStats?.total_fixed || 0} Correzioni
              </Button>
            )}
            {!isDryRun && fixStats && !fixing && (
              <div className="flex items-center gap-2 text-sm text-green-600">
                <CheckCircle className="h-4 w-4" />
                {fixStats.total_fixed} prezzi aggiornati con successo
              </div>
            )}
            <Button variant="outline" onClick={() => setFixDialogOpen(false)}>
              Chiudi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
