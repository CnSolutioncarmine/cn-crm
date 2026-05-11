import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface TwinDeviceComparisonProps {
  mpsDeviceId: string;
  productBrand: string | null;
  productModel: string | null;
  monthlyMono: number | null;
  monthlyColor: number | null;
  pageCoverage: number | null;
  colorCoverage: number | null;
}

interface TwinStats {
  count: number;
  avgMonthlyMono: number | null;
  avgMonthlyColor: number | null;
  avgPageCoverage: number | null;
  avgColorCoverage: number | null;
  bestMonthlyMono: number | null;
  worstMonthlyMono: number | null;
}

function DeltaIndicator({ value, avg, suffix = "", invert = false }: { value: number | null; avg: number | null; suffix?: string; invert?: boolean }) {
  if (value == null || avg == null || avg === 0) return <span className="text-xs text-muted-foreground">—</span>;
  const deltaPct = ((value - avg) / avg) * 100;
  const isHigh = Math.abs(deltaPct) > 15;
  const isPositive = invert ? deltaPct < 0 : deltaPct > 0;
  const Icon = Math.abs(deltaPct) < 5 ? Minus : deltaPct > 0 ? ArrowUp : ArrowDown;
  const color = !isHigh ? "text-muted-foreground" : isPositive ? "text-warning" : "text-success";
  return (
    <div className={`flex items-center gap-1 text-xs ${color}`}>
      <Icon className="h-3 w-3" />
      <span className="font-mono">{deltaPct > 0 ? "+" : ""}{deltaPct.toFixed(0)}%{suffix}</span>
    </div>
  );
}

export function TwinDeviceComparison({
  mpsDeviceId,
  productBrand,
  productModel,
  monthlyMono,
  monthlyColor,
  pageCoverage,
  colorCoverage,
}: TwinDeviceComparisonProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["twin-comparison", productBrand, productModel, mpsDeviceId],
    queryFn: async (): Promise<TwinStats | null> => {
      if (!productBrand || !productModel) return null;
      const { data: twins, error } = await supabase
        .from("mps_device_cache")
        .select("monthly_mono_volume,monthly_color_volume,page_coverage,color_coverage")
        .eq("product_brand", productBrand)
        .eq("product_model", productModel)
        .neq("mps_device_id", mpsDeviceId)
        .limit(200);

      if (error || !twins || twins.length === 0) return null;

      const validMono = twins.filter((t) => t.monthly_mono_volume != null).map((t) => t.monthly_mono_volume as number);
      const validColor = twins.filter((t) => t.monthly_color_volume != null).map((t) => t.monthly_color_volume as number);
      const validPageCov = twins.filter((t) => t.page_coverage != null).map((t) => Number(t.page_coverage));
      const validColorCov = twins.filter((t) => t.color_coverage != null).map((t) => Number(t.color_coverage));
      const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

      return {
        count: twins.length,
        avgMonthlyMono: avg(validMono),
        avgMonthlyColor: avg(validColor),
        avgPageCoverage: avg(validPageCov),
        avgColorCoverage: avg(validColorCov),
        bestMonthlyMono: validMono.length ? Math.min(...validMono) : null,
        worstMonthlyMono: validMono.length ? Math.max(...validMono) : null,
      };
    },
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Users className="h-4 w-4" />Macchine gemelle</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-24 w-full" /></CardContent>
      </Card>
    );
  }

  if (!data || data.count === 0) {
    return (
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Users className="h-4 w-4" />Macchine gemelle</CardTitle></CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">Nessuna macchina dello stesso modello da confrontare in flotta.</p>
        </CardContent>
      </Card>
    );
  }

  const fmt = (v: number | null) => v == null ? "—" : Math.round(v).toLocaleString();
  const fmtPct = (v: number | null) => v == null ? "—" : `${v.toFixed(1)}%`;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center gap-2"><Users className="h-4 w-4" />Confronto macchine gemelle</span>
          <Badge variant="secondary" className="font-normal">{data.count} simili</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Volume mensile B/N</div>
            <div className="flex items-baseline justify-between">
              <div>
                <div className="font-bold">{fmt(monthlyMono)}</div>
                <div className="text-[10px] text-muted-foreground">media: {fmt(data.avgMonthlyMono)}</div>
              </div>
              <DeltaIndicator value={monthlyMono} avg={data.avgMonthlyMono} invert />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Volume mensile colore</div>
            <div className="flex items-baseline justify-between">
              <div>
                <div className="font-bold">{fmt(monthlyColor)}</div>
                <div className="text-[10px] text-muted-foreground">media: {fmt(data.avgMonthlyColor)}</div>
              </div>
              <DeltaIndicator value={monthlyColor} avg={data.avgMonthlyColor} invert />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Copertura pagina</div>
            <div className="flex items-baseline justify-between">
              <div>
                <div className="font-bold">{fmtPct(pageCoverage)}</div>
                <div className="text-[10px] text-muted-foreground">media: {fmtPct(data.avgPageCoverage)}</div>
              </div>
              <DeltaIndicator value={pageCoverage} avg={data.avgPageCoverage} invert />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Copertura colore</div>
            <div className="flex items-baseline justify-between">
              <div>
                <div className="font-bold">{fmtPct(colorCoverage)}</div>
                <div className="text-[10px] text-muted-foreground">media: {fmtPct(data.avgColorCoverage)}</div>
              </div>
              <DeltaIndicator value={colorCoverage} avg={data.avgColorCoverage} invert />
            </div>
          </div>
        </div>
        {data.bestMonthlyMono != null && data.worstMonthlyMono != null && (
          <div className="pt-2 border-t flex justify-between text-[11px] text-muted-foreground">
            <span>Migliore: {fmt(data.bestMonthlyMono)} pag/mese</span>
            <span>Più alto: {fmt(data.worstMonthlyMono)} pag/mese</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
