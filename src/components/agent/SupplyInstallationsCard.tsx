import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  mpsDeviceId: string;
  companyId: string;
}

const COLOR_MAP: Record<string, { label: string; dot: string }> = {
  black: { label: "Nero", dot: "bg-gray-800" },
  cyan: { label: "Ciano", dot: "bg-cyan-500" },
  magenta: { label: "Magenta", dot: "bg-pink-500" },
  yellow: { label: "Giallo", dot: "bg-yellow-400" },
};

const TYPE_MAP: Record<string, { label: string; dot: string }> = {
  waste: { label: "Vaschetta Recupero", dot: "bg-stone-500" },
  drum: { label: "Tamburo", dot: "bg-slate-500" },
  fuser: { label: "Fusore", dot: "bg-orange-500" },
};

export default function SupplyInstallationsCard({ mpsDeviceId, companyId }: Props) {
  const { data: installations, isLoading } = useQuery({
    queryKey: ["supply-installations", mpsDeviceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("device_supply_installations")
        .select("*")
        .eq("mps_device_id", mpsDeviceId)
        .eq("company_id", companyId)
        .order("installed_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!mpsDeviceId && !!companyId,
  });

  // Aggregate: count per supply_color for toner type + count per supply_type for non-toner
  const tonerCounts = (installations || [])
    .filter((i: any) => i.supply_type === "toner")
    .reduce<Record<string, number>>((acc, i: any) => {
      const color = i.supply_color || "unknown";
      acc[color] = (acc[color] || 0) + 1;
      return acc;
    }, {});

  const otherCounts = (installations || [])
    .filter((i: any) => i.supply_type !== "toner")
    .reduce<Record<string, number>>((acc, i: any) => {
      const type = i.supply_type || "other";
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});

  if (isLoading) return null;
  if (!installations || installations.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <RefreshCw className="h-4 w-4" />
          Sostituzioni consumabili rilevate
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary counters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(tonerCounts).map(([color, count]) => {
            const info = COLOR_MAP[color] || { label: color, dot: "bg-primary" };
            return (
              <div key={color} className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                <div className={`w-3 h-3 rounded-full ${info.dot}`} />
                <div>
                  <div className="text-lg font-bold">{count}</div>
                  <div className="text-xs text-muted-foreground">{info.label}</div>
                </div>
              </div>
            );
          })}
          {Object.entries(otherCounts).map(([type, count]) => {
            const info = TYPE_MAP[type] || { label: type, dot: "bg-muted-foreground" };
            return (
              <div key={type} className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                <div className={`w-3 h-3 rounded-full ${info.dot}`} />
                <div>
                  <div className="text-lg font-bold">{count}</div>
                  <div className="text-xs text-muted-foreground">{info.label}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Detailed history */}
        <div className="max-h-[250px] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Consumabile</TableHead>
                <TableHead>Colore</TableHead>
                <TableHead>Data installazione</TableHead>
                <TableHead>Metodo</TableHead>
                <TableHead className="text-right">Livello</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {installations.map((inst: any) => {
                const colorInfo = inst.supply_type === 'toner' 
                  ? (COLOR_MAP[inst.supply_color] || { label: inst.supply_color || "—", dot: "bg-muted" })
                  : (TYPE_MAP[inst.supply_type] || { label: inst.supply_type || "—", dot: "bg-muted" });
                return (
                  <TableRow key={inst.id}>
                    <TableCell className="text-xs font-mono">{inst.supply_description}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <div className={`w-2.5 h-2.5 rounded-full ${colorInfo.dot}`} />
                        <span className="text-xs">{colorInfo.label}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {format(new Date(inst.installed_at), "dd/MM/yyyy HH:mm", { locale: it })}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {inst.detection_method === "level_jump" ? "Salto livello" : "Contatore"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      {inst.level_before != null && inst.level_after != null
                        ? `${inst.level_before}% → ${inst.level_after}%`
                        : "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
