import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calculator, BarChart3, Loader2, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useNavigate } from "react-router-dom";

/**
 * Aggregated fleet coverage widget for /mps-agent.
 * Performs a lightweight rollup using last & first reading per device in window.
 */

interface CoverageBucket {
  range: string;
  count: number;
  color: string;
}

interface FleetCoverageStats {
  totalDevices: number;
  computedDevices: number;
  averageCoverage: number | null;
  highCoverageCount: number; // > 10%
  lowCoverageCount: number; // < 3%
  buckets: CoverageBucket[];
}

export function FleetCoverageOverview() {
  const { currentCompany } = useCompanyContext();
  const navigate = useNavigate();
  const [stats, setStats] = useState<FleetCoverageStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentCompany?.id) return;
    let cancelled = false;

    (async () => {
      setLoading(true);

      // 1) Pull all devices for this company
      const { data: devices } = await supabase
        .from("mps_device_cache")
        .select("mps_device_id, serial_number")
        .eq("company_id", currentCompany.id)
        .limit(500);

      if (!devices || devices.length === 0) {
        if (!cancelled) {
          setStats({ totalDevices: 0, computedDevices: 0, averageCoverage: null, highCoverageCount: 0, lowCoverageCount: 0, buckets: [] });
          setLoading(false);
        }
        return;
      }

      // 2) For each device, take first and last reading in last 60 days
      const since = new Date(Date.now() - 60 * 86400000).toISOString();
      const coverages: number[] = [];

      for (const dev of devices) {
        const id = dev.mps_device_id || dev.serial_number;
        if (!id) continue;
        const field = dev.mps_device_id ? "mps_device_id" : "serial_number";
        const { data: rs } = await supabase
          .from("agent_readings_history")
          .select("toner_black, counter_mono, counter_color, reading_at")
          .eq(field, id)
          .gte("reading_at", since)
          .order("reading_at", { ascending: true })
          .limit(60);
        if (!rs || rs.length < 2) continue;

        const first = rs[0];
        const last = rs[rs.length - 1];
        const tonerDrop = (first.toner_black ?? 0) - (last.toner_black ?? 0);
        if (tonerDrop <= 5) continue;

        const pages = ((last.counter_mono ?? 0) - (first.counter_mono ?? 0)) +
                      ((last.counter_color ?? 0) - (first.counter_color ?? 0));
        if (pages <= 0) continue;

        // Simple coverage: drop% / pages * full_yield(default 6500@5%) — approssimato
        // Indicativo: 5 * (yield_default / pagine_per_cartuccia_estrapolata)
        const fullCartridgePages = (pages / tonerDrop) * 100;
        const cov = fullCartridgePages > 0 ? Math.round(((5 * 6500) / fullCartridgePages) * 100) / 100 : 0;
        if (cov > 0 && cov < 50) coverages.push(cov);
      }

      const avg = coverages.length > 0
        ? Math.round((coverages.reduce((s, v) => s + v, 0) / coverages.length) * 100) / 100
        : null;

      const buckets: CoverageBucket[] = [
        { range: "<3%", count: coverages.filter((c) => c < 3).length, color: "bg-emerald-500" },
        { range: "3-5%", count: coverages.filter((c) => c >= 3 && c < 5).length, color: "bg-primary" },
        { range: "5-10%", count: coverages.filter((c) => c >= 5 && c < 10).length, color: "bg-orange-500" },
        { range: ">10%", count: coverages.filter((c) => c >= 10).length, color: "bg-destructive" },
      ];

      if (!cancelled) {
        setStats({
          totalDevices: devices.length,
          computedDevices: coverages.length,
          averageCoverage: avg,
          highCoverageCount: coverages.filter((c) => c > 10).length,
          lowCoverageCount: coverages.filter((c) => c < 3).length,
          buckets,
        });
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentCompany?.id]);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-6">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!stats) return null;

  if (stats.computedDevices === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-sm flex items-center gap-2">
              <Calculator className="h-4 w-4" />
              Copertura Toner Flotta
              <Badge variant="outline" className="text-[10px] ml-2">
                0/{stats.totalDevices} disp.
              </Badge>
            </CardTitle>
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => navigate("/mps-coverage-report")}>
              <BarChart3 className="h-3 w-3" />
              Report dettagliato
              <ChevronRight className="h-3 w-3" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
            Dati insufficienti per il calcolo della copertura flotta. Servono almeno 60 giorni di letture
            con variazione toner significativa (&gt; 5%) per ciascun dispositivo.
            <div className="mt-2">
              Il calcolo migliorerà automaticamente man mano che gli agent inviano nuove letture.
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const maxBucket = Math.max(...stats.buckets.map((b) => b.count), 1);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calculator className="h-4 w-4" />
            Copertura Toner Flotta
            <Badge variant="outline" className="text-[10px] ml-2">
              {stats.computedDevices}/{stats.totalDevices} disp.
            </Badge>
          </CardTitle>
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => navigate("/mps-coverage-report")}>
            <BarChart3 className="h-3 w-3" />
            Report dettagliato
            <ChevronRight className="h-3 w-3" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Media */}
          <div className="rounded-lg border p-3 space-y-1">
            <div className="text-[10px] uppercase text-muted-foreground tracking-wide">Copertura media</div>
            <div className="text-2xl font-bold">
              {stats.averageCoverage != null ? `${stats.averageCoverage}%` : "N/D"}
            </div>
            <div className="text-[10px] text-muted-foreground">
              vs nominale 5% standard
            </div>
          </div>

          {/* Distribuzione */}
          <div className="md:col-span-2 rounded-lg border p-3">
            <div className="text-[10px] uppercase text-muted-foreground tracking-wide mb-2">
              Distribuzione per range
            </div>
            <div className="space-y-1.5">
              {stats.buckets.map((b) => (
                <div key={b.range} className="flex items-center gap-2 text-xs">
                  <span className="w-12 text-muted-foreground">{b.range}</span>
                  <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full ${b.color} transition-all`}
                      style={{ width: `${(b.count / maxBucket) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-semibold">{b.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {(stats.highCoverageCount > 0 || stats.lowCoverageCount > 0) && (
          <div className="mt-3 flex items-center gap-3 text-xs">
            {stats.highCoverageCount > 0 && (
              <Badge variant="destructive" className="text-[10px]">
                ⚠ {stats.highCoverageCount} disp. alta copertura
              </Badge>
            )}
            {stats.lowCoverageCount > 0 && (
              <Badge variant="secondary" className="text-[10px]">
                ✓ {stats.lowCoverageCount} disp. bassa copertura
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}