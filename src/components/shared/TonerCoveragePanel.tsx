import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Calculator, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTonerCoverage } from "@/hooks/useTonerCoverage";

interface TonerCoveragePanelProps {
  serialNumber?: string | null;
  mpsDeviceId?: string | null;
  compact?: boolean;
}

function trendIcon(actual: number | null, nominal: number | null) {
  if (actual == null || nominal == null) return <Minus className="h-3 w-3 text-muted-foreground" />;
  const ratio = actual / 5; // 5% = nominale standard
  if (ratio > 1.4) return <TrendingUp className="h-3 w-3 text-destructive" />;
  if (ratio < 0.7) return <TrendingDown className="h-3 w-3 text-emerald-500" />;
  return <Minus className="h-3 w-3 text-muted-foreground" />;
}

function coverageColor(c: number | null): string {
  if (c == null) return "text-muted-foreground";
  if (c > 10) return "text-destructive";
  if (c > 7) return "text-orange-500";
  if (c < 3) return "text-emerald-500";
  return "text-primary";
}

export function TonerCoveragePanel({ serialNumber, mpsDeviceId, compact = false }: TonerCoveragePanelProps) {
  // Resolve brand/model/companyId for nominal yield lookup
  const [meta, setMeta] = useState<{ brand: string | null; model: string | null; companyId: string | null }>({
    brand: null,
    model: null,
    companyId: null,
  });

  useEffect(() => {
    if (!serialNumber && !mpsDeviceId) return;
    let cancelled = false;
    (async () => {
      const q = supabase
        .from("mps_device_cache")
        .select("product_brand, product_model, company_id")
        .limit(1);
      const { data } = mpsDeviceId
        ? await q.eq("mps_device_id", mpsDeviceId)
        : await q.eq("serial_number", serialNumber!);
      if (cancelled) return;
      const row = data?.[0];
      setMeta({
        brand: row?.product_brand || null,
        model: row?.product_model || null,
        companyId: row?.company_id || null,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [mpsDeviceId, serialNumber]);

  const { coverage, loading, averageCoverage, method } = useTonerCoverage({
    serialNumber,
    mpsDeviceId,
    brand: meta.brand,
    model: meta.model,
    companyId: meta.companyId,
  });

  if (!serialNumber && !mpsDeviceId) return null;

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className={compact ? "p-3 pb-1" : "pb-2"}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className={compact ? "text-xs flex items-center gap-1.5" : "text-sm flex items-center gap-2"}>
            <Calculator className={compact ? "h-3 w-3" : "h-4 w-4"} />
            Copertura Toner
          </CardTitle>
          <div className="flex items-center gap-1.5 flex-wrap">
            {method && (
              <Badge variant="outline" className="text-[9px]">
                {method === "between_replacements" ? "📊 Tra sostituzioni" : "📈 Delta livelli"}
              </Badge>
            )}
            <Badge variant="outline" className="text-[10px]">
              Media: {averageCoverage != null ? `${averageCoverage}%` : "N/D"}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className={compact ? "p-3 pt-0" : ""}>
        <p className="text-[10px] text-muted-foreground mb-2">
          Copertura calcolata per singolo colore. Confronto vs nominale (5%) ove disponibile la resa cartuccia.
        </p>

        {coverage.length === 0 ? (
          <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
            <div className="font-medium text-foreground mb-1">Calcolo non ancora disponibile</div>
            Per calcolare la copertura servono:
            <ul className="list-disc ml-4 mt-1 space-y-0.5">
              <li>almeno 2 letture storiche con variazione toner &gt; 0</li>
              <li>contatori pagine in incremento (mono / colore)</li>
              <li>oppure 2 sostituzioni toner registrate in consegne</li>
            </ul>
            <div className="mt-2 text-[10px]">Il valore comparirà automaticamente non appena saranno disponibili dati di consumo sufficienti.</div>
          </div>
        ) : (
          <div className={`grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
            {coverage.map((item) => (
              <div key={item.label} className="border rounded-lg p-2.5 space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.hex }} />
                  <span className="text-xs font-medium">{item.label}</span>
                  {item.currentLevel > 0 && (
                    <Badge variant={item.currentLevel > 20 ? "secondary" : "destructive"} className="text-[9px] ml-auto">
                      {item.currentLevel}%
                    </Badge>
                  )}
                </div>

                {item.currentLevel > 0 && (
                  <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${item.currentLevel}%`,
                        backgroundColor: item.hex,
                        opacity: item.currentLevel > 20 ? 0.8 : 1,
                      }}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1">
                    {trendIcon(item.coveragePercent, item.nominalYield)}
                    <span className={`text-sm font-bold ${coverageColor(item.coveragePercent)}`}>
                      {item.coveragePercent != null ? `${item.coveragePercent}%` : "N/D"}
                    </span>
                    <span className="text-[9px] text-muted-foreground">cop.</span>
                  </div>
                  {item.coveragePercent == null && item.method === "level_delta" ? (
                    <span className="text-[9px] text-muted-foreground italic">
                      campione insufficiente
                    </span>
                  ) : item.nominalYield ? (
                    <span className="text-[9px] text-muted-foreground">
                      vs 5% nom.
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
                  {item.nominalYield && (
                    <div>
                      <span className="text-muted-foreground">Resa nom.:</span>
                      <span className="ml-1 font-medium">{item.nominalYield.toLocaleString()}</span>
                    </div>
                  )}
                  {item.realPagesPerCartridge && (
                    <div>
                      <span className="text-muted-foreground">Resa reale:</span>
                      <span className="ml-1 font-medium">{Math.round(item.realPagesPerCartridge).toLocaleString()}</span>
                    </div>
                  )}
                  {item.estimatedPagesRemaining > 0 && (
                    <div>
                      <span className="text-muted-foreground">Pag. stim.:</span>
                      <span className="ml-1 font-semibold text-primary">{item.estimatedPagesRemaining.toLocaleString()}</span>
                    </div>
                  )}
                  {item.estimatedDaysRemaining > 0 && (
                    <div>
                      <span className="text-muted-foreground">Giorni:</span>
                      <span
                        className={`ml-1 font-semibold ${
                          item.estimatedDaysRemaining < 7
                            ? "text-destructive"
                            : item.estimatedDaysRemaining < 14
                            ? "text-orange-500"
                            : "text-primary"
                        }`}
                      >
                        {item.estimatedDaysRemaining}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
