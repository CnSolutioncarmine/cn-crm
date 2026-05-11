import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Coins, Info } from "lucide-react";

interface Props {
  mpsDeviceId: string;
  deviceBrand?: string | null;
  deviceModel?: string | null;
  companyId?: string | null;
}

interface CostBreakdown {
  monoCost: number | null;
  colorCost: number | null;
  details: {
    label: string;
    cost: number;
    yield: number | null;
    cpp: number | null;
    type: "mono" | "color";
  }[];
  maintenanceFee: number;
  computedFromInstalled: boolean;
}

export function CostPerPageCard({ mpsDeviceId, deviceBrand, deviceModel, companyId }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ["cost-per-page", mpsDeviceId, deviceBrand, deviceModel, companyId],
    queryFn: async (): Promise<CostBreakdown> => {
      const result: CostBreakdown = {
        monoCost: null,
        colorCost: null,
        details: [],
        maintenanceFee: 0,
        computedFromInstalled: false,
      };

      if (!companyId) return result;

      // Get installed supplies (latest unique part numbers used on device)
      const { data: device } = await supabase
        .from("mps_device_cache")
        .select(
          "toner_black_pn, toner_cyan_pn, toner_magenta_pn, toner_yellow_pn, product_brand, product_model"
        )
        .eq("mps_device_id", mpsDeviceId)
        .maybeSingle();

      const partNumbers = [
        { pn: device?.toner_black_pn, label: "Toner K", type: "mono" as const },
        { pn: device?.toner_cyan_pn, label: "Toner C", type: "color" as const },
        { pn: device?.toner_magenta_pn, label: "Toner M", type: "color" as const },
        { pn: device?.toner_yellow_pn, label: "Toner Y", type: "color" as const },
      ].filter((p) => p.pn);

      const colorTotalCpp: number[] = [];
      const monoTotalCpp: number[] = [];

      if (partNumbers.length > 0) {
        const { data: specs } = await supabase
          .from("consumable_specifications")
          .select("part_number, purchase_price, sale_price, yield_pages, color")
          .eq("company_id", companyId)
          .in(
            "part_number",
            partNumbers.map((p) => p.pn!)
          );

        for (const p of partNumbers) {
          const spec = specs?.find((s: any) => s.part_number === p.pn);
          const cost = spec?.purchase_price || spec?.sale_price || 0;
          const yieldPages = spec?.yield_pages || null;
          const cpp = cost && yieldPages ? cost / yieldPages : null;
          result.details.push({
            label: `${p.label} (${p.pn})`,
            cost,
            yield: yieldPages,
            cpp,
            type: p.type,
          });
          if (cpp != null) {
            if (p.type === "mono") monoTotalCpp.push(cpp);
            else colorTotalCpp.push(cpp);
          }
        }
        result.computedFromInstalled = result.details.some((d) => d.cpp != null);
      }

      // Fallback: search by brand/model
      if (!result.computedFromInstalled && deviceBrand && deviceModel) {
        const { data: specs } = await supabase
          .from("consumable_specifications")
          .select("part_number, purchase_price, sale_price, yield_pages, color, compatible_models")
          .eq("company_id", companyId)
          .ilike("brand", deviceBrand)
          .eq("consumable_type", "toner")
          .eq("is_active", true)
          .limit(20);

        const matching = specs?.filter((s: any) =>
          (s.compatible_models || []).some((m: string) =>
            m.toLowerCase().includes((deviceModel || "").toLowerCase())
          )
        );

        for (const s of matching || []) {
          const cost = s.purchase_price || s.sale_price || 0;
          const cpp = cost && s.yield_pages ? cost / s.yield_pages : null;
          const isColor = s.color && !["k", "black", "nero"].includes(s.color.toLowerCase());
          result.details.push({
            label: `${s.color || "Toner"} (${s.part_number})`,
            cost,
            yield: s.yield_pages,
            cpp,
            type: isColor ? "color" : "mono",
          });
          if (cpp != null) {
            if (isColor) colorTotalCpp.push(cpp);
            else monoTotalCpp.push(cpp);
          }
        }
      }

      result.monoCost = monoTotalCpp.length
        ? monoTotalCpp.reduce((a, b) => a + b, 0)
        : null;
      // Color page = K + C + M + Y (use avg color toner cpp * 3 + mono cpp)
      if (colorTotalCpp.length) {
        const avgColor = colorTotalCpp.reduce((a, b) => a + b, 0) / colorTotalCpp.length;
        const monoBase = result.monoCost || avgColor;
        result.colorCost = monoBase + avgColor * 3;
      }

      return result;
    },
    enabled: !!companyId,
    staleTime: 30 * 60 * 1000,
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Coins className="h-4 w-4 text-primary" />
          Costo per pagina
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3 w-3 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent className="max-w-[260px] text-xs">
                Calcolato come <strong>prezzo cartuccia / yield</strong>. Usa i P/N effettivamente
                installati sulla macchina quando disponibili, altrimenti i compatibili dal listino.
                Il costo colore include K+C+M+Y.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Calcolo in corso...</p>
        ) : !data || (data.monoCost == null && data.colorCost == null) ? (
          <p className="text-sm text-muted-foreground">
            Nessun listino consumabili disponibile per questo modello.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="text-xs text-muted-foreground">€ / pag B/N</div>
                <div className="text-2xl font-bold tabular-nums">
                  {data.monoCost != null
                    ? `€${data.monoCost.toFixed(4)}`
                    : "—"}
                </div>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="text-xs text-muted-foreground">€ / pag colore</div>
                <div className="text-2xl font-bold tabular-nums">
                  {data.colorCost != null
                    ? `€${data.colorCost.toFixed(4)}`
                    : "—"}
                </div>
              </div>
            </div>
            {data.details.length > 0 && (
              <div className="border-t pt-2 space-y-1">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">
                  Dettaglio {data.computedFromInstalled ? "(installati)" : "(da listino)"}
                </div>
                {data.details.map((d, i) => (
                  <div key={i} className="flex justify-between text-xs">
                    <span className="text-muted-foreground truncate">{d.label}</span>
                    <span className="font-mono">
                      {d.cost ? `€${d.cost.toFixed(2)}` : "—"} /{" "}
                      {d.yield ? `${d.yield.toLocaleString()}p` : "—"} ={" "}
                      <strong>
                        {d.cpp != null ? `€${d.cpp.toFixed(4)}` : "—"}
                      </strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
