import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Calculator, Download, Search, TrendingUp, TrendingDown, Minus, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";

interface DeviceCoverageRow {
  mps_device_id: string | null;
  serial_number: string | null;
  brand: string | null;
  model: string | null;
  customer: string | null;
  black: number | null;
  cyan: number | null;
  magenta: number | null;
  yellow: number | null;
  average: number | null;
  pages_total: number;
  samples: number;
}

function badgeForCoverage(c: number | null) {
  if (c == null) return <Badge variant="outline" className="text-[10px]">N/D</Badge>;
  if (c > 10) return <Badge variant="destructive" className="text-[10px]">{c}% <TrendingUp className="h-3 w-3 ml-1" /></Badge>;
  if (c > 7) return <Badge className="text-[10px] bg-orange-500 text-white hover:bg-orange-600">{c}%</Badge>;
  if (c < 3) return <Badge variant="secondary" className="text-[10px]">{c}% <TrendingDown className="h-3 w-3 ml-1" /></Badge>;
  return <Badge variant="outline" className="text-[10px]">{c}% <Minus className="h-3 w-3 ml-1" /></Badge>;
}

async function computeDeviceCoverage(
  field: "mps_device_id" | "serial_number",
  value: string,
  windowDays = 60
): Promise<{ black: number | null; cyan: number | null; magenta: number | null; yellow: number | null; pages: number; samples: number }> {
  const since = new Date(Date.now() - windowDays * 86400000).toISOString();
  const { data: rs } = await supabase
    .from("agent_readings_history")
    .select("toner_black, toner_cyan, toner_magenta, toner_yellow, counter_mono, counter_color, reading_at")
    .eq(field, value)
    .gte("reading_at", since)
    .order("reading_at", { ascending: true })
    .limit(120);
  if (!rs || rs.length < 2) return { black: null, cyan: null, magenta: null, yellow: null, pages: 0, samples: rs?.length || 0 };

  const first = rs[0];
  const last = rs[rs.length - 1];
  const monoPages = Math.max(0, (last.counter_mono ?? 0) - (first.counter_mono ?? 0));
  const colorPages = Math.max(0, (last.counter_color ?? 0) - (first.counter_color ?? 0));

  const calc = (drop: number, pages: number) => {
    if (drop <= 0 || pages <= 0) return null;
    const fullCart = (pages / drop) * 100;
    if (fullCart <= 0) return null;
    return Math.round(((5 * 6500) / fullCart) * 100) / 100;
  };

  return {
    black: calc((first.toner_black ?? 0) - (last.toner_black ?? 0), monoPages + colorPages),
    cyan: calc((first.toner_cyan ?? 0) - (last.toner_cyan ?? 0), colorPages),
    magenta: calc((first.toner_magenta ?? 0) - (last.toner_magenta ?? 0), colorPages),
    yellow: calc((first.toner_yellow ?? 0) - (last.toner_yellow ?? 0), colorPages),
    pages: monoPages + colorPages,
    samples: rs.length,
  };
}

export default function MPSCoverageReport() {
  const navigate = useNavigate();
  const { currentCompany } = useCompanyContext();
  const [rows, setRows] = useState<DeviceCoverageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!currentCompany?.id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: devices } = await supabase
        .from("mps_device_cache")
        .select("mps_device_id, serial_number, product_brand, product_model, customer_description")
        .eq("company_id", currentCompany.id)
        .order("customer_description", { ascending: true })
        .limit(500);

      if (!devices) {
        if (!cancelled) {
          setRows([]);
          setLoading(false);
        }
        return;
      }

      const computed: DeviceCoverageRow[] = [];
      for (const d of devices) {
        const id = d.mps_device_id || d.serial_number;
        if (!id) continue;
        const field = d.mps_device_id ? "mps_device_id" : "serial_number";
        const c = await computeDeviceCoverage(field as any, id);
        const valid = [c.black, c.cyan, c.magenta, c.yellow].filter((v): v is number => v != null && v > 0);
        const avg = valid.length > 0
          ? Math.round((valid.reduce((s, v) => s + v, 0) / valid.length) * 100) / 100
          : null;
        if (avg == null && c.pages === 0) continue;
        computed.push({
          mps_device_id: d.mps_device_id,
          serial_number: d.serial_number,
          brand: d.product_brand,
          model: d.product_model,
          customer: d.customer_description,
          black: c.black,
          cyan: c.cyan,
          magenta: c.magenta,
          yellow: c.yellow,
          average: avg,
          pages_total: c.pages,
          samples: c.samples,
        });
      }

      if (!cancelled) {
        setRows(computed);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentCompany?.id]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        (r.customer || "").toLowerCase().includes(q) ||
        (r.brand || "").toLowerCase().includes(q) ||
        (r.model || "").toLowerCase().includes(q) ||
        (r.serial_number || "").toLowerCase().includes(q)
    );
  }, [rows, search]);

  const stats = useMemo(() => {
    const valid = rows.map((r) => r.average).filter((v): v is number => v != null && v > 0);
    return {
      total: rows.length,
      withData: valid.length,
      avg: valid.length > 0 ? Math.round((valid.reduce((s, v) => s + v, 0) / valid.length) * 100) / 100 : null,
      high: valid.filter((v) => v > 10).length,
      low: valid.filter((v) => v < 3).length,
    };
  }, [rows]);

  const exportCSV = () => {
    const header = ["Cliente", "Brand", "Modello", "Seriale", "Black %", "Cyan %", "Magenta %", "Yellow %", "Media %", "Pagine", "Campioni"];
    const lines = [header.join(",")];
    for (const r of filtered) {
      lines.push(
        [
          `"${r.customer || ""}"`,
          `"${r.brand || ""}"`,
          `"${r.model || ""}"`,
          r.serial_number || "",
          r.black ?? "",
          r.cyan ?? "",
          r.magenta ?? "",
          r.yellow ?? "",
          r.average ?? "",
          r.pages_total,
          r.samples,
        ].join(",")
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coperture-toner-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate("/mps-agent")} className="gap-1">
            <ArrowLeft className="h-4 w-4" />
            Indietro
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Analisi Coperture Toner
            </h1>
            <p className="text-xs text-muted-foreground">
              Confronto tra coperture reali rilevate e nominale 5% standard — finestra 60 giorni
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={exportCSV} disabled={filtered.length === 0} className="gap-1">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-xs text-muted-foreground">Dispositivi totali</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold text-primary">{stats.withData}</div>
            <div className="text-xs text-muted-foreground">Con dati</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold">{stats.avg ?? "N/D"}{stats.avg ? "%" : ""}</div>
            <div className="text-xs text-muted-foreground">Copertura media</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold text-destructive">{stats.high}</div>
            <div className="text-xs text-muted-foreground">Alta &gt; 10%</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold text-emerald-600">{stats.low}</div>
            <div className="text-xs text-muted-foreground">Bassa &lt; 3%</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-sm">Dispositivi e copertura per colore</CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cerca cliente, modello, seriale..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-8 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              Nessun dispositivo con dati di copertura nella finestra 60 giorni
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Dispositivo</TableHead>
                    <TableHead className="text-center">K</TableHead>
                    <TableHead className="text-center">C</TableHead>
                    <TableHead className="text-center">M</TableHead>
                    <TableHead className="text-center">Y</TableHead>
                    <TableHead className="text-center">Media</TableHead>
                    <TableHead className="text-right">Pagine</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((r) => (
                    <TableRow key={`${r.mps_device_id}-${r.serial_number}`}>
                      <TableCell className="font-medium text-xs">{r.customer || "—"}</TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium">{r.brand} {r.model}</div>
                        <div className="text-[10px] text-muted-foreground">{r.serial_number}</div>
                      </TableCell>
                      <TableCell className="text-center">{badgeForCoverage(r.black)}</TableCell>
                      <TableCell className="text-center">{badgeForCoverage(r.cyan)}</TableCell>
                      <TableCell className="text-center">{badgeForCoverage(r.magenta)}</TableCell>
                      <TableCell className="text-center">{badgeForCoverage(r.yellow)}</TableCell>
                      <TableCell className="text-center font-semibold">{badgeForCoverage(r.average)}</TableCell>
                      <TableCell className="text-right text-xs">{r.pages_total.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}