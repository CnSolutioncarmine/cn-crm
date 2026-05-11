import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { Droplets, Cog, Package } from "lucide-react";
import { cn } from "@/lib/utils";

interface TecnicoTonerMiniProps {
  machineId: string;
  variant?: "compact" | "expanded";
  machineBrand?: string | null;
  machineModel?: string | null;
}

export interface DeviceSupplyLevels {
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  waste_toner: number | null;
  drum_black: number | null;
  drum_cyan: number | null;
  drum_magenta: number | null;
  drum_yellow: number | null;
  fuser_unit: number | null;
  transfer_belt: number | null;
  maintenance_kit_level: number | null;
  last_update: string | null;
}

const tonerDefs = [
  { key: "toner_black" as const, label: "K", barColor: "bg-gray-800 dark:bg-gray-300", dotColor: "bg-gray-800 dark:bg-gray-400" },
  { key: "toner_cyan" as const, label: "C", barColor: "bg-cyan-500", dotColor: "bg-cyan-500" },
  { key: "toner_magenta" as const, label: "M", barColor: "bg-pink-500", dotColor: "bg-pink-500" },
  { key: "toner_yellow" as const, label: "Y", barColor: "bg-yellow-400", dotColor: "bg-yellow-400" },
];

const wearDefs = [
  { key: "waste_toner" as const, label: "Vaschetta Recupero", icon: "🗑" },
  { key: "drum_black" as const, label: "Tamburo", icon: "🥁" },
  { key: "fuser_unit" as const, label: "Fusore", icon: "🔥" },
  { key: "transfer_belt" as const, label: "Cinghia Trasf.", icon: "⚙" },
  { key: "maintenance_kit_level" as const, label: "Kit Manut.", icon: "🔧" },
];

function levelColor(level: number | null): string {
  if (level === null) return "text-muted-foreground";
  if (level < 10) return "text-destructive";
  if (level < 25) return "text-amber-500";
  return "text-muted-foreground";
}

function levelBadgeClass(level: number | null): string {
  if (level === null) return "bg-muted text-muted-foreground";
  if (level < 10) return "bg-destructive/10 text-destructive";
  if (level < 25) return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
  return "bg-muted text-muted-foreground";
}

export function useDeviceSupplyLevels(machineId: string | undefined | null) {
  return useQuery({
    queryKey: ["mps_supply_levels", machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("toner_black, toner_cyan, toner_magenta, toner_yellow, waste_toner, drum_black, drum_cyan, drum_magenta, drum_yellow, fuser_unit, transfer_belt, maintenance_kit_level, last_update")
        .eq("machine_id", machineId!)
        .maybeSingle();
      if (error) throw error;
      return data as DeviceSupplyLevels | null;
    },
    staleTime: 5 * 60 * 1000,
    enabled: !!machineId,
  });
}

interface StockItem {
  name: string;
  color: string | null;
  consumable_type: string;
  total_stock: number;
}

function useCompatibleStock(brand: string | null | undefined, model: string | null | undefined) {
  return useQuery({
    queryKey: ["compatible_stock", brand, model],
    queryFn: async () => {
      if (!brand && !model) return [];
      
      // Get consumables compatible with this machine's brand/model
      let query = supabase
        .from("consumables")
        .select("id, name, color, consumable_type, compatible_brands, compatible_models");
      
      const { data: consumables, error } = await query;
      if (error) throw error;
      if (!consumables?.length) return [];
      
      // Filter by brand/model compatibility
      const compatible = consumables.filter(c => {
        const brandMatch = !c.compatible_brands?.length || 
          c.compatible_brands.some((b: string) => b.toUpperCase().includes((brand || '').toUpperCase()));
        const modelMatch = !c.compatible_models?.length || 
          c.compatible_models.some((m: string) => (model || '').toUpperCase().includes(m.toUpperCase()) || m.toUpperCase().includes((model || '').toUpperCase()));
        return brandMatch && modelMatch;
      });
      
      if (!compatible.length) return [];
      
      // Get stock for compatible consumables
      const consumableIds = compatible.map(c => c.id);
      const { data: inventory, error: invError } = await supabase
        .from("warehouse_inventory")
        .select("consumable_id, quantity")
        .in("consumable_id", consumableIds);
      
      if (invError) throw invError;
      
      const stockMap = new Map<string, number>();
      (inventory || []).forEach(inv => {
        stockMap.set(inv.consumable_id, (stockMap.get(inv.consumable_id) || 0) + (inv.quantity || 0));
      });
      
      return compatible.map(c => ({
        name: c.name,
        color: c.color,
        consumable_type: c.consumable_type,
        total_stock: stockMap.get(c.id) || 0,
      })) as StockItem[];
    },
    staleTime: 5 * 60 * 1000,
    enabled: !!(brand || model),
  });
}

export function TecnicoTonerMini({ machineId, variant = "compact", machineBrand, machineModel }: TecnicoTonerMiniProps) {
  const { data } = useDeviceSupplyLevels(machineId);
  const { data: stockItems } = useCompatibleStock(
    variant === "expanded" ? machineBrand : null,
    variant === "expanded" ? machineModel : null
  );

  if (!data && (!stockItems || stockItems.length === 0)) return null;
  
  const hasAnyToner = data ? tonerDefs.some((t) => data[t.key] !== null) : false;
  const hasAnyWear = data ? wearDefs.some((w) => data[w.key] !== null) : false;

  if (!hasAnyToner && !hasAnyWear && (!stockItems || stockItems.length === 0)) return null;

  if (variant === "expanded") {
    return <SupplyExpanded data={data} hasAnyToner={hasAnyToner} hasAnyWear={hasAnyWear} stockItems={stockItems || []} />;
  }

  return <SupplyCompact data={data} hasAnyToner={hasAnyToner} hasAnyWear={hasAnyWear} />;
}

function SupplyCompact({ data, hasAnyToner, hasAnyWear }: { data: DeviceSupplyLevels; hasAnyToner: boolean; hasAnyWear: boolean }) {
  // Count critical wear items
  const criticalWear = wearDefs.filter(w => {
    const level = data[w.key];
    return level !== null && level < 15;
  }).length;

  return (
    <div className="flex items-center gap-1.5 mt-1.5">
      {hasAnyToner && (
        <>
          <Droplets className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          <div className="flex items-center gap-1">
            {tonerDefs.map((t) => {
              const level = data[t.key];
              if (level === null) return null;
              return (
                <div key={t.key} className="flex items-center gap-0.5">
                  <div className={cn("w-2 h-2 rounded-full", t.dotColor)} />
                  <span className={cn("text-[9px] font-medium tabular-nums", levelColor(level))}>
                    {level}%
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
      {criticalWear > 0 && (
        <div className="flex items-center gap-0.5 ml-1">
          <Cog className="h-3 w-3 text-destructive" />
          <span className="text-[9px] text-destructive font-medium">{criticalWear}</span>
        </div>
      )}
    </div>
  );
}

function stockColorDot(color: string | null): string {
  if (!color) return "bg-muted-foreground";
  const c = color.toLowerCase();
  if (c === "black" || c === "nero" || c === "k") return "bg-gray-800 dark:bg-gray-300";
  if (c === "cyan" || c === "c") return "bg-cyan-500";
  if (c === "magenta" || c === "m") return "bg-pink-500";
  if (c === "yellow" || c === "giallo" || c === "y") return "bg-yellow-400";
  return "bg-muted-foreground";
}

function SupplyExpanded({ data, hasAnyToner, hasAnyWear, stockItems }: { data: DeviceSupplyLevels | null; hasAnyToner: boolean; hasAnyWear: boolean; stockItems: StockItem[] }) {
  const lastUpdate = data?.last_update ? new Date(data.last_update) : null;
  
  return (
    <div className="space-y-3">
      {/* Last update timestamp */}
      {lastUpdate && (
        <div className="text-[10px] text-muted-foreground text-right">
          Rilevamento: {format(lastUpdate, "dd MMM yyyy, HH:mm", { locale: it })}
        </div>
      )}
      {/* Toner section */}
      {hasAnyToner && data && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Droplets className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Toner</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {tonerDefs.map((t) => {
              const level = data[t.key];
              return (
                <div key={t.key} className="text-center">
                  <div className="text-[10px] text-muted-foreground mb-1">{t.label}</div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    {level !== null ? (
                      <div
                        className={cn("h-full rounded-full transition-all", t.barColor)}
                        style={{ width: `${Math.max(level, 3)}%` }}
                      />
                    ) : null}
                  </div>
                  <div className={cn("text-xs font-semibold tabular-nums mt-0.5", levelColor(level))}>
                    {level !== null ? `${level}%` : "N/D"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Wear components section */}
      {hasAnyWear && data && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Cog className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Componenti</span>
          </div>
          <div className="space-y-1.5">
            {wearDefs.map((w) => {
              const level = data[w.key];
              if (level === null) return null;
              return (
                <div key={w.key} className="flex items-center gap-2">
                  <span className="text-xs w-24 truncate text-muted-foreground">{w.label}</span>
                  <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        level < 10 ? "bg-destructive" : level < 25 ? "bg-amber-500" : "bg-primary"
                      )}
                      style={{ width: `${Math.max(level, 3)}%` }}
                    />
                  </div>
                  <span className={cn("text-xs font-semibold tabular-nums w-9 text-right", levelColor(level))}>
                    {level}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Stock section */}
      {stockItems.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Package className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Scorte a Magazzino</span>
          </div>
          <div className="space-y-1">
            {stockItems.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2">
                {item.color && (
                  <div className={cn("w-2.5 h-2.5 rounded-full flex-shrink-0", stockColorDot(item.color))} />
                )}
                <span className="text-xs flex-1 truncate text-muted-foreground">{item.name}</span>
                <span className={cn(
                  "text-xs font-semibold tabular-nums",
                  item.total_stock === 0 ? "text-destructive" : item.total_stock <= 2 ? "text-amber-500" : "text-muted-foreground"
                )}>
                  {item.total_stock} pz
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}