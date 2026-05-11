import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Droplets, AlertTriangle, Package, Loader2, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";

interface TecnicoMPSStatusProps {
  machineId: string;
  companyId?: string;
}

function LevelBar({ label, value, color }: { label: string; value: number | null; color: string }) {
  if (value === null || value === undefined) return null;
  const isLow = value < 15;
  return (
    <div className="text-center space-y-1">
      <div className="h-10 w-full bg-muted rounded-md overflow-hidden relative">
        <div
          className="absolute bottom-0 left-0 right-0 rounded-b transition-all"
          style={{ height: `${Math.max(value, 3)}%`, backgroundColor: color }}
        />
      </div>
      <span className={cn("text-[10px] font-bold block", isLow ? "text-destructive" : "text-muted-foreground")}>
        {value}%
      </span>
      <span className="text-[9px] text-muted-foreground block">{label}</span>
    </div>
  );
}

function ComponentLevel({ label, value }: { label: string; value: number | null }) {
  if (value === null || value === undefined) return null;
  const isLow = value < 15;
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
          <div
            className={cn("h-full rounded-full transition-all", isLow ? "bg-destructive" : "bg-primary")}
            style={{ width: `${Math.max(value, 3)}%` }}
          />
        </div>
        <span className={cn("text-xs font-medium w-8 text-right", isLow ? "text-destructive" : "")}>
          {value}%
        </span>
      </div>
    </div>
  );
}

export function TecnicoMPSStatus({ machineId, companyId }: TecnicoMPSStatusProps) {
  const { data: mps, isLoading } = useQuery({
    queryKey: ["tecnico-mps-status", machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select(
          "toner_black, toner_cyan, toner_magenta, toner_yellow, waste_toner, drum_black, drum_cyan, drum_magenta, drum_yellow, fuser_unit, transfer_belt, transfer_roller, maintenance_kit_level, maintenance_kit_name, device_status, device_status_description, is_offline, last_update, panel_message, last_error_message, counter_mono, counter_color"
        )
        .eq("machine_id", machineId)
        .maybeSingle();
      if (error) return null;
      return data;
    },
    enabled: !!machineId,
    staleTime: 2 * 60 * 1000,
  });

  // Fetch warehouse stock for consumables linked to machine brand/model
  const { data: stock = [] } = useQuery({
    queryKey: ["tecnico-machine-stock", machineId, companyId],
    queryFn: async () => {
      if (!companyId) return [];
      // Get machine info
      const { data: machine } = await supabase
        .from("machines")
        .select("brand, model")
        .eq("id", machineId)
        .single();
      if (!machine) return [];

      // Search consumables matching machine brand/model
      const { data } = await supabase
        .from("consumables")
        .select("id, name, sku, quantity, compatible_models")
        .eq("company_id", companyId)
        .gt("quantity", 0)
        .limit(20);
      
      // Filter by compatibility if possible
      if (!data) return [];
      return data.filter((c: any) => {
        if (!c.compatible_models || c.compatible_models.length === 0) return false;
        const modelStr = `${machine.brand} ${machine.model}`.toLowerCase();
        return c.compatible_models.some((m: string) =>
          modelStr.includes(m.toLowerCase()) || m.toLowerCase().includes(machine.model?.toLowerCase() || "")
        );
      });
    },
    enabled: !!machineId && !!companyId,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6 flex items-center justify-center">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!mps) return null;

  const hasToners = mps.toner_black !== null || mps.toner_cyan !== null;
  const hasDrums = mps.drum_black !== null || mps.drum_cyan !== null;
  const hasComponents = mps.waste_toner !== null || mps.fuser_unit !== null || mps.transfer_belt !== null || mps.maintenance_kit_level !== null;

  if (!hasToners && !hasDrums && !hasComponents) return null;

  const lowItems: string[] = [];
  if (mps.toner_black !== null && mps.toner_black < 15) lowItems.push("Toner K");
  if (mps.toner_cyan !== null && mps.toner_cyan < 15) lowItems.push("Toner C");
  if (mps.toner_magenta !== null && mps.toner_magenta < 15) lowItems.push("Toner M");
  if (mps.toner_yellow !== null && mps.toner_yellow < 15) lowItems.push("Toner Y");
  if (mps.waste_toner !== null && mps.waste_toner < 15) lowItems.push("Vaschetta");
  if (mps.maintenance_kit_level !== null && mps.maintenance_kit_level < 15) lowItems.push("Kit Manutenzione");

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Droplets className="h-4 w-4" />
            Stato MPS Monitor
          </CardTitle>
          <div className="flex items-center gap-1.5">
            {mps.is_offline && (
              <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Offline</Badge>
            )}
            {!mps.is_offline && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-green-600 border-green-300">Online</Badge>
            )}
          </div>
        </div>
        {mps.last_update && (
          <p className="text-[10px] text-muted-foreground">
            Ultimo aggiornamento: {format(new Date(mps.last_update), "dd MMM yyyy HH:mm", { locale: it })}
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Low alerts */}
        {lowItems.length > 0 && (
          <div className="flex items-start gap-2 p-2 rounded-md bg-destructive/10 border border-destructive/20">
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <div className="text-xs text-destructive">
              <span className="font-medium">Livelli bassi:</span> {lowItems.join(", ")}
            </div>
          </div>
        )}

        {/* Panel message & errors */}
        {(mps.panel_message || mps.last_error_message || mps.device_status_description) && (
          <div className="space-y-1.5">
            {mps.panel_message && (
              <div className="p-2 rounded-md bg-muted text-xs text-muted-foreground flex items-start gap-1.5">
                <MessageSquare className="h-3 w-3 mt-0.5 shrink-0" />
                <span><span className="font-medium">Display: </span>{translateMPSMessage(mps.panel_message)}</span>
              </div>
            )}
            {mps.device_status_description && mps.device_status_description !== mps.panel_message && (
              <div className="p-2 rounded-md bg-muted text-xs text-muted-foreground">
                <span className="font-medium">Stato: </span>{translateMPSMessage(mps.device_status_description)}
              </div>
            )}
            {mps.last_error_message && (
              <div className="p-2 rounded-md bg-destructive/10 text-xs text-destructive flex items-start gap-1.5">
                <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                <span>{translateMPSMessage(mps.last_error_message)}</span>
              </div>
            )}
          </div>
        )}

        {/* Toners */}
        {hasToners && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2">Toner</p>
            <div className="grid grid-cols-4 gap-2">
              <LevelBar label="Nero" value={mps.toner_black} color="#1e1e1e" />
              <LevelBar label="Cyan" value={mps.toner_cyan} color="#06b6d4" />
              <LevelBar label="Magenta" value={mps.toner_magenta} color="#ec4899" />
              <LevelBar label="Giallo" value={mps.toner_yellow} color="#eab308" />
            </div>
          </div>
        )}

        {/* Drums */}
        {hasDrums && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2">Tamburi</p>
            <div className="space-y-0.5">
              <ComponentLevel label="Tamburo Nero" value={mps.drum_black} />
              <ComponentLevel label="Tamburo Cyan" value={mps.drum_cyan} />
              <ComponentLevel label="Tamburo Magenta" value={mps.drum_magenta} />
              <ComponentLevel label="Tamburo Giallo" value={mps.drum_yellow} />
            </div>
          </div>
        )}

        {/* Maintenance components */}
        {hasComponents && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2">Componenti</p>
            <div className="space-y-0.5">
              <ComponentLevel label="Vaschetta Recupero" value={mps.waste_toner} />
              <ComponentLevel label="Fusore" value={mps.fuser_unit} />
              <ComponentLevel label="Cinghia Trasferimento" value={mps.transfer_belt} />
              <ComponentLevel label="Rullo Trasferimento" value={mps.transfer_roller} />
              <ComponentLevel label={mps.maintenance_kit_name || "Kit Manutenzione"} value={mps.maintenance_kit_level} />
            </div>
          </div>
        )}

        {/* Counters */}
        {(mps.counter_mono !== null || mps.counter_color !== null) && (
          <div className="grid grid-cols-2 gap-3">
            {mps.counter_mono !== null && (
              <div className="text-center p-2 rounded-md bg-muted/50">
                <p className="text-[10px] text-muted-foreground">Contatore B/N</p>
                <p className="text-sm font-bold">{mps.counter_mono.toLocaleString("it-IT")}</p>
              </div>
            )}
            {mps.counter_color !== null && (
              <div className="text-center p-2 rounded-md bg-muted/50">
                <p className="text-[10px] text-muted-foreground">Contatore Colore</p>
                <p className="text-sm font-bold">{mps.counter_color.toLocaleString("it-IT")}</p>
              </div>
            )}
          </div>
        )}

        {/* Stock */}
        {stock.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5" />
              Scorte Disponibili
            </p>
            <div className="space-y-1">
              {stock.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between text-xs py-1 border-b border-border/50 last:border-0">
                  <span className="text-muted-foreground truncate max-w-[65%]">{item.name}</span>
                  <Badge variant="secondary" className="text-[10px]">
                    {item.quantity} pz
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
