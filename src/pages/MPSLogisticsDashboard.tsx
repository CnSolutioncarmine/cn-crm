import { useQuery } from "@tanstack/react-query";
import MPSSupplyForecastPanel from "@/components/agent/MPSSupplyForecastPanel";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Truck, Package, AlertTriangle, Clock, Droplets, CheckCircle2
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";

export default function MPSLogisticsDashboard() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  const { data: deliveries = [] } = useQuery({
    queryKey: ["mps-log-deliveries", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_supply_deliveries").select("*")
        .eq("company_id", companyId).order("created_at", { ascending: false }).limit(100);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: criticalDevices = [] } = useQuery({
    queryKey: ["mps-log-critical", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache")
        .select("mps_device_id, serial_number, product_model, ip_address, toner_black, toner_cyan, toner_magenta, toner_yellow, last_seen")
        .eq("company_id", companyId)
        .or("toner_black.lte.10,toner_cyan.lte.10,toner_magenta.lte.10,toner_yellow.lte.10");
      return data || [];
    },
    enabled: !!companyId,
  });

  const pendingDeliveries = deliveries.filter((d: any) => d.status === "pending" || d.status === "scheduled");
  const installedToday = deliveries.filter((d: any) =>
    d.toner_installed && d.installed_at &&
    new Date(d.installed_at).toDateString() === new Date().toDateString()
  );

  // Estimate days remaining for critical toner
  const tonerForecasts = criticalDevices.map((d: any) => {
    const levels = [
      { color: "Black", level: d.toner_black },
      { color: "Cyan", level: d.toner_cyan },
      { color: "Magenta", level: d.toner_magenta },
      { color: "Yellow", level: d.toner_yellow },
    ].filter(t => t.level != null && t.level <= 10);

    const minLevel = Math.min(...levels.map(t => t.level));
    // rough estimate: 2% per day average consumption
    const daysRemaining = Math.max(0, Math.round(minLevel / 2));

    return { ...d, lowestLevel: minLevel, daysRemaining, criticalColors: levels };
  }).sort((a, b) => a.daysRemaining - b.daysRemaining);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard Logistica MPS</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-warning" />
              <div>
                <p className="text-sm text-muted-foreground">Consegne Pendenti</p>
                <p className="text-2xl font-bold">{pendingDeliveries.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              <div>
                <p className="text-sm text-muted-foreground">Toner Critici</p>
                <p className="text-2xl font-bold">{criticalDevices.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Installati Oggi</p>
                <p className="text-2xl font-bold">{installedToday.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Consegne Totali</p>
                <p className="text-2xl font-bold">{deliveries.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Forecast Esaurimento Toner</CardTitle></CardHeader>
        <CardContent>
          {tonerForecasts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nessun toner critico</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Modello</TableHead>
                  <TableHead>Seriale</TableHead>
                  <TableHead>Colori Critici</TableHead>
                  <TableHead>Livello Min.</TableHead>
                  <TableHead>Stima Giorni</TableHead>
                  <TableHead>Urgenza</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tonerForecasts.map((d: any) => (
                  <TableRow key={d.mps_device_id}>
                    <TableCell className="font-medium">{d.product_model || "N/A"}</TableCell>
                    <TableCell className="font-mono text-xs">{d.serial_number || "—"}</TableCell>
                    <TableCell>
                      {d.criticalColors.map((c: any) => (
                        <Badge key={c.color} variant="outline" className="mr-1 text-xs">{c.color}: {c.level}%</Badge>
                      ))}
                    </TableCell>
                    <TableCell className="font-bold">{d.lowestLevel}%</TableCell>
                    <TableCell>~{d.daysRemaining} gg</TableCell>
                    <TableCell>
                      <Badge variant={d.daysRemaining <= 2 ? "destructive" : d.daysRemaining <= 5 ? "secondary" : "outline"}>
                        {d.daysRemaining <= 2 ? "URGENTE" : d.daysRemaining <= 5 ? "Breve" : "OK"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Consegne Recenti</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Consumabile</TableHead>
                <TableHead>Dispositivo</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Installato</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deliveries.slice(0, 20).map((d: any) => (
                <TableRow key={d.id}>
                  <TableCell><Badge variant="outline">{d.delivery_type || d.supply_type}</Badge></TableCell>
                  <TableCell>{d.supply_name || d.supply_type}</TableCell>
                  <TableCell className="font-mono text-xs">{d.serial_number || "—"}</TableCell>
                  <TableCell>{d.client_name || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={d.status === "consegnato" ? "default" : d.status === "pending" ? "secondary" : "outline"}>
                      {d.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {d.toner_installed ? <CheckCircle2 className="h-4 w-4 text-primary" /> : <Clock className="h-4 w-4 text-muted-foreground" />}
                  </TableCell>
                  <TableCell className="text-xs">
                    {formatDistanceToNow(new Date(d.created_at), { locale: it, addSuffix: true })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <MPSSupplyForecastPanel />
    </div>
  );
}
