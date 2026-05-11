import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Droplets, Cog, Package, Clock, AlertTriangle } from "lucide-react";

interface MachineCardMPSPreviewProps {
  machineId: string;
  machineBrand?: string | null;
  machineModel?: string | null;
}

const tonerDefs = [
  { key: "toner_black" as const, label: "K", dotColor: "bg-gray-800 dark:bg-gray-300" },
  { key: "toner_cyan" as const, label: "C", dotColor: "bg-cyan-500" },
  { key: "toner_magenta" as const, label: "M", dotColor: "bg-pink-500" },
  { key: "toner_yellow" as const, label: "Y", dotColor: "bg-yellow-400" },
];

const wearDefs = [
  { key: "waste_toner" as const, label: "Vaschetta", icon: "🗑" },
  { key: "drum_black" as const, label: "Tamburo", icon: "🥁" },
  { key: "fuser_unit" as const, label: "Fusore", icon: "🔥" },
  { key: "maintenance_kit_level" as const, label: "Kit Manut.", icon: "🔧" },
];

type SupplyData = {
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  waste_toner: number | null;
  drum_black: number | null;
  fuser_unit: number | null;
  maintenance_kit_level: number | null;
  last_update: string | null;
};

function levelColor(level: number | null): string {
  if (level === null) return "text-muted-foreground";
  if (level < 10) return "text-destructive font-bold";
  if (level < 25) return "text-amber-500";
  return "text-muted-foreground";
}

export function MachineCardMPSPreview({ machineId, machineBrand, machineModel }: MachineCardMPSPreviewProps) {
  // Fetch MPS data
  const { data: mps } = useQuery({
    queryKey: ["mps_machine_preview", machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("toner_black, toner_cyan, toner_magenta, toner_yellow, waste_toner, drum_black, fuser_unit, maintenance_kit_level, last_update")
        .eq("machine_id", machineId)
        .maybeSingle();
      if (error) throw error;
      return data as SupplyData | null;
    },
    staleTime: 5 * 60 * 1000,
  });

  // Fetch stock count
  const { data: stockCount } = useQuery({
    queryKey: ["machine_stock_count", machineBrand, machineModel],
    queryFn: async () => {
      if (!machineBrand && !machineModel) return 0;
      
      const { data: consumables, error } = await supabase
        .from("consumables")
        .select("id, compatible_brands, compatible_models");
      if (error) throw error;
      if (!consumables?.length) return 0;

      const compatible = consumables.filter(c => {
        const brandMatch = !c.compatible_brands?.length ||
          c.compatible_brands.some((b: string) => b.toUpperCase().includes((machineBrand || '').toUpperCase()));
        const modelMatch = !c.compatible_models?.length ||
          c.compatible_models.some((m: string) => (machineModel || '').toUpperCase().includes(m.toUpperCase()) || m.toUpperCase().includes((machineModel || '').toUpperCase()));
        return brandMatch && modelMatch;
      });

      if (!compatible.length) return 0;

      const consumableIds = compatible.map(c => c.id);
      const { data: inventory, error: invError } = await supabase
        .from("warehouse_inventory")
        .select("quantity")
        .in("consumable_id", consumableIds);
      if (invError) throw invError;

      return (inventory || []).reduce((sum, inv) => sum + (inv.quantity || 0), 0);
    },
    staleTime: 5 * 60 * 1000,
    enabled: !!(machineBrand || machineModel),
  });

  if (!mps) return null;

  const hasAnyToner = tonerDefs.some(t => mps[t.key] !== null);
  const hasAnyWear = wearDefs.some(w => mps[w.key] !== null);
  const hasCritical = [
    ...tonerDefs.map(t => mps[t.key]).filter(v => v !== null && v < 10),
    ...wearDefs.map(w => mps[w.key]).filter(v => v !== null && v < 15),
  ].length > 0;

  if (!hasAnyToner && !hasAnyWear) return null;

  return (
    <div className="mt-2 pt-2 border-t border-border/50 space-y-1.5" onClick={(e) => e.stopPropagation()}>
      {/* Toner row */}
      {hasAnyToner && (
        <div className="flex items-center gap-1.5">
          <Droplets className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          <div className="flex items-center gap-2">
            {tonerDefs.map(t => {
              const level = mps[t.key];
              if (level === null) return null;
              return (
                <div key={t.key} className="flex items-center gap-0.5">
                  <div className={cn("w-2 h-2 rounded-full", t.dotColor)} />
                  <span className={cn("text-[10px] tabular-nums", levelColor(level))}>
                    {level}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Wear components row */}
      {hasAnyWear && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Cog className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          <div className="flex items-center gap-2 flex-wrap">
            {wearDefs.map(w => {
              const level = mps[w.key];
              if (level === null) return null;
              return (
                <div key={w.key} className="flex items-center gap-0.5">
                  <span className="text-[9px]">{w.icon}</span>
                  <span className={cn("text-[10px] tabular-nums", levelColor(level))}>
                    {level}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom row: last update + stock + critical alert */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Clock className="h-2.5 w-2.5 text-muted-foreground" />
          <span className="text-[9px] text-muted-foreground">
            {mps.last_update
              ? format(new Date(mps.last_update), "dd/MM HH:mm", { locale: it })
              : "N/D"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {(stockCount !== undefined && stockCount !== null) && (
            <div className="flex items-center gap-0.5">
              <Package className="h-2.5 w-2.5 text-muted-foreground" />
              <span className={cn("text-[9px]", stockCount > 0 ? "text-emerald-600" : "text-destructive")}>
                {stockCount > 0 ? `${stockCount} scorte` : "No scorte"}
              </span>
            </div>
          )}
          {hasCritical && (
            <div className="flex items-center gap-0.5">
              <AlertTriangle className="h-2.5 w-2.5 text-destructive" />
              <span className="text-[9px] text-destructive font-medium">Critico</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
