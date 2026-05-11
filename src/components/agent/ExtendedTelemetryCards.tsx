import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart3, Printer, HardDrive, AlertTriangle, Wrench, Layers } from "lucide-react";

interface ExtendedTelemetryProps {
  telemetry: any;
  allSupplies?: any[];
}

export default function ExtendedTelemetryCards({ telemetry, allSupplies = [] }: ExtendedTelemetryProps) {
  if (!telemetry && allSupplies.length === 0) return null;

  const t = telemetry || {};
  // Epson stores mono/color in epson_data; fallback to those values
  const epson = t.epson_data || {};
  const realMono = t.real_mono ?? epson.monoPages ?? null;
  const realColor = t.real_color ?? epson.colorPages ?? null;

  return (
    <div className="space-y-4">
      {/* Real counters breakdown */}
      {(realMono != null || realColor != null || t.total_pages || t.counter_total) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />Contatori reali
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold">{(t.total_pages || t.counter_total)?.toLocaleString() ?? "—"}</div>
                <div className="text-xs text-muted-foreground">Totale pagine</div>
              </div>
              <div>
                <div className="text-2xl font-bold">{realMono?.toLocaleString() ?? "—"}</div>
                <div className="text-xs text-muted-foreground">Mono (B/N)</div>
              </div>
              <div>
                <div className="text-2xl font-bold">{realColor?.toLocaleString() ?? "—"}</div>
                <div className="text-xs text-muted-foreground">Colore</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Counters by format */}
      {t.counters_by_format && Object.keys(t.counters_by_format).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Layers className="h-4 w-4" />Contatori per formato
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Formato</TableHead>
                  <TableHead className="text-right">B/N Singolo</TableHead>
                  <TableHead className="text-right">Colore Singolo</TableHead>
                  <TableHead className="text-right">B/N Fronte-retro</TableHead>
                  <TableHead className="text-right">Colore Fronte-retro</TableHead>
                  <TableHead className="text-right">Totale</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(t.counters_by_format).map(([format, data]: [string, any]) => (
                  <TableRow key={format}>
                    <TableCell className="font-medium">{format}</TableCell>
                    <TableCell className="text-right">{data.bw_single?.toLocaleString() ?? "—"}</TableCell>
                    <TableCell className="text-right">{data.color_single?.toLocaleString() ?? "—"}</TableCell>
                    <TableCell className="text-right">{data.bw_duplex?.toLocaleString() ?? "—"}</TableCell>
                    <TableCell className="text-right">{data.color_duplex?.toLocaleString() ?? "—"}</TableCell>
                    <TableCell className="text-right font-semibold">{data.total?.toLocaleString() ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Counters by usage */}
      {t.counters_by_usage && Object.keys(t.counters_by_usage).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Printer className="h-4 w-4" />Contatori per tipo uso
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {t.counters_by_usage.print_total != null && (
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <div className="text-lg font-bold">{t.counters_by_usage.print_total.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">🖨️ Stampa</div>
                </div>
              )}
              {t.counters_by_usage.copy_total != null && (
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <div className="text-lg font-bold">{t.counters_by_usage.copy_total.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">📋 Copia</div>
                </div>
              )}
              {t.counters_by_usage.fax_total != null && (
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <div className="text-lg font-bold">{t.counters_by_usage.fax_total.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">📠 Fax</div>
                </div>
              )}
              {t.counters_by_usage.scan_total != null && (
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <div className="text-lg font-bold">{t.counters_by_usage.scan_total.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">📄 Scansione</div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* All supplies (dynamic) */}
      {(allSupplies.length > 0 || (t.all_supplies && t.all_supplies.length > 0)) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <HardDrive className="h-4 w-4" />Tutti i consumabili rilevati
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(allSupplies.length > 0 ? allSupplies : t.all_supplies || []).map((supply: any, idx: number) => {
                const supplyType = getSupplyTypeName(supply.supplyClass);
                const color = getSupplyBarColor(supply.description || supply.colorant || '');
                return (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-40 text-xs truncate" title={supply.description}>
                      {supply.description || `Supply #${supply.index}`}
                    </div>
                    <Badge variant="outline" className="text-[10px] px-1.5">{supplyType}</Badge>
                    <div className="flex-1 h-3 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${color}`}
                        style={{ width: `${Math.max(supply.pct || 0, 2)}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono w-10 text-right">{supply.pct ?? "?"}%</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Paper trays */}
      {t.paper_trays && Object.keys(t.paper_trays).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Layers className="h-4 w-4" />Cassetti carta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {Object.entries(t.paper_trays).map(([tray, count]: [string, any]) => (
                <div key={tray} className="text-center p-2 rounded border">
                  <div className="text-lg font-bold">{count?.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground capitalize">{tray.replace('tray', 'Cassetto ')}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Scan counters */}
      {t.scan_counters && Object.keys(t.scan_counters).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Contatori scansione</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
              {t.scan_counters.flatbed != null && (
                <div><span className="text-muted-foreground">Piano:</span> <strong>{t.scan_counters.flatbed.toLocaleString()}</strong></div>
              )}
              {t.scan_counters.adf_pages != null && (
                <div><span className="text-muted-foreground">ADF pagine:</span> <strong>{t.scan_counters.adf_pages.toLocaleString()}</strong></div>
              )}
              {t.scan_counters.adf_sheets != null && (
                <div><span className="text-muted-foreground">ADF fogli:</span> <strong>{t.scan_counters.adf_sheets.toLocaleString()}</strong></div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Periodic parts */}
      {t.periodic_parts && Object.keys(t.periodic_parts).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Wrench className="h-4 w-4" />Parti di ricambio periodiche
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(t.periodic_parts).map(([part, pct]: [string, any]) => (
                <div key={part} className="flex items-center gap-3">
                  <span className="text-sm w-40 capitalize">{formatPartName(part)}</span>
                  <div className="flex-1">
                    <Progress value={pct} className="h-3" />
                  </div>
                  <span className={`text-sm font-mono w-14 text-right ${pct < 20 ? 'text-destructive font-bold' : ''}`}>
                    {typeof pct === 'number' ? `${pct.toFixed(1)}%` : '—'}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error history */}
      {t.error_history && t.error_history.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />Cronologia errori
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-[300px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Codice</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Pagine</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {t.error_history.map((err: any, idx: number) => (
                    <TableRow key={idx}>
                      <TableCell className="font-mono text-xs">{err.code}</TableCell>
                      <TableCell className="text-xs">{err.date || "—"}</TableCell>
                      <TableCell className="text-xs">{err.type || "—"}</TableCell>
                      <TableCell className="text-xs">{err.page_count?.toLocaleString() || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Firmware */}
      {t.firmware && (
        <div className="text-xs text-muted-foreground">
          Firmware: <span className="font-mono">{t.firmware}</span>
        </div>
      )}
    </div>
  );
}

function getSupplyTypeName(cls: number): string {
  switch (cls) {
    case 3: return 'Toner';
    case 4: return 'Drum';
    case 5: return 'Ink';
    case 8: case 20: return 'Waste';
    default: return 'Supply';
  }
}

function getSupplyBarColor(desc: string): string {
  const d = desc.toLowerCase();
  if (d.includes('black') || d.includes('nero') || d.includes(' bk')) return 'bg-gray-800';
  if (d.includes('cyan') || d.includes('ciano')) return 'bg-cyan-500';
  if (d.includes('magenta')) return 'bg-pink-500';
  if (d.includes('yellow') || d.includes('giallo')) return 'bg-yellow-400';
  return 'bg-primary';
}

function formatPartName(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}
