import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft, Search, Droplets, Loader2, RefreshCw,
  Wifi, WifiOff, Printer, AlertTriangle, X, ChevronDown, ChevronUp,
  Package, CalendarClock, Truck,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface Props {
  onBack: () => void;
}

interface DeviceRow {
  id: string;
  mps_device_id: string | null;
  serial_number: string | null;
  product_brand: string | null;
  product_model: string | null;
  customer_description: string | null;
  office_description: string | null;
  is_offline: boolean | null;
  last_update: string | null;
  toner_black: number | null;
  toner_black_2: number | null;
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
  transfer_roller: number | null;
  maintenance_kit_black: number | null;
  maintenance_kit_color: number | null;
  maintenance_kit_level: number | null;
  maintenance_kit_name: string | null;
  counter_mono: number | null;
  counter_color: number | null;
  monthly_mono_volume: number | null;
  monthly_color_volume: number | null;
  page_coverage: number | null;
  color_coverage: number | null;
  ip_address: string | null;
  toner_black_pn: string | null;
  toner_cyan_pn: string | null;
  toner_magenta_pn: string | null;
  toner_yellow_pn: string | null;
  waste_toner_pn: string | null;
  toner_black_expiry: string | null;
  toner_cyan_expiry: string | null;
  toner_magenta_expiry: string | null;
  toner_yellow_expiry: string | null;
  waste_toner_expiry: string | null;
  mps_shipments: Array<{
    color: "K" | "C" | "M" | "Y" | "WST";
    pn: string | null;
    qty: number | null;
    shipped_at: string | null;
    doc_number: string | null;
    shipped_supply_id: string | null;
  }> | null;
}

interface ConsumableRow {
  id: string;
  sku: string;
  name: string;
  color: string | null;
  quantity: number;
  min_quantity: number;
  expiry_date: string | null;
  compatible_brands: string[] | null;
  compatible_models: string[] | null;
}

interface SpecRow {
  part_number: string;
  brand: string | null;
  color: string | null;
  yield_pages: number | null;
  reference_coverage_percent: number | null;
  snmp_codes: string[] | null;
  compatible_models: string[] | null;
}

interface DeliveryRow {
  id: string;
  serial_number: string | null;
  supply_type: string | null;
  supply_name: string | null;
  status: string | null;
  scheduled_date: string | null;
  delivered_date: string | null;
  delivery_type: string | null;
  quantity: number | null;
}

type FilterMode = "all" | "critical" | "low" | "offline";

function statusFor(level: number | null): "critical" | "low" | "ok" | "na" {
  if (level == null) return "na";
  if (level <= 10) return "critical";
  if (level <= 25) return "low";
  return "ok";
}

function TonerCell({
  label, level, color,
}: { label: string; level: number | null; color: string }) {
  const status = statusFor(level);
  const lvl = level ?? null;
  return (
    <div className="flex flex-col items-center gap-1 min-w-0 w-full rounded-lg bg-muted/40 py-2 px-1">
      <span className="text-[10px] font-bold uppercase tracking-tight text-foreground/70 leading-none">
        {label}
      </span>
      <div className="relative h-12 w-full max-w-[20px] rounded-full bg-background overflow-hidden border-2 border-border">
        {lvl !== null && (
          <div
            className="absolute bottom-0 left-0 right-0 transition-all"
            style={{ height: `${Math.max(4, Math.min(100, lvl))}%`, backgroundColor: color }}
          />
        )}
        {status === "critical" && (
          <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-destructive ring-2 ring-background animate-pulse" />
        )}
      </div>
      <span
        className={cn(
          "text-[11px] font-mono font-semibold tabular-nums leading-none truncate max-w-full text-foreground",
          status === "critical" && "text-destructive font-bold",
          status === "low" && "text-amber-700 dark:text-amber-500 font-bold"
        )}
      >
        {lvl !== null ? `${lvl}%` : "—"}
      </span>
    </div>
  );
}

function ComponentBar({
  label, level, color = "#64748b",
}: { label: string; level: number | null; color?: string }) {
  if (level == null) return null;
  const status = statusFor(level);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] sm:text-xs">
        <span className="text-foreground/80 font-medium truncate pr-2">{label}</span>
        <span className={cn(
          "font-mono tabular-nums shrink-0 font-semibold",
          status === "critical" && "text-destructive font-bold",
          status === "low" && "text-amber-700 dark:text-amber-500 font-bold"
        )}>
          {level}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full transition-all"
          style={{
            width: `${Math.max(2, Math.min(100, level))}%`,
            backgroundColor:
              status === "critical" ? "hsl(var(--destructive))" :
              status === "low" ? "#f59e0b" : color
          }}
        />
      </div>
    </div>
  );
}

function fmtNum(n: number | null | undefined) {
  if (n == null) return null;
  return n.toLocaleString("it-IT");
}

function norm(s: string | null | undefined) {
  return (s || "").toLowerCase().replace(/[\s\-_./]/g, "");
}

function findSpec(pn: string | null, specs: SpecRow[]): SpecRow | null {
  if (!pn) return null;
  const target = norm(pn);
  for (const s of specs) {
    if (norm(s.part_number) === target) return s;
    if (s.snmp_codes?.some((c) => norm(c) === target)) return s;
  }
  return null;
}

// Resolve PN: prefer MPS-provided, fallback to consumable_specifications by brand+color+model
function resolvePN(
  colorLabel: string,
  brand: string | null,
  model: string | null,
  cachePn: string | null,
  specs: SpecRow[]
): string | null {
  if (cachePn && cachePn.trim()) return cachePn.trim();
  if (!brand || !model) return null;
  const colorMap: Record<string, string> = {
    K: "black", K2: "black",
    C: "cyan", M: "magenta", Y: "yellow",
  };
  const wantColor = colorMap[colorLabel] || colorLabel.toLowerCase();
  const nbrand = norm(brand);
  const nmodel = norm(model);
  for (const s of specs) {
    if (!s.part_number) continue;
    if (norm(s.brand || "") !== nbrand) continue;
    if (norm(s.color || "") !== wantColor) continue;
    const ok = (s.compatible_models || []).some((m) => {
      const nm = norm(m);
      return nm && (nm === nmodel || nmodel.includes(nm) || nm.includes(nmodel));
    });
    if (ok) return s.part_number;
  }
  return null;
}

function deliveryColorMatches(supplyType: string | null, label: string): boolean {
  if (!supplyType) return false;
  const t = supplyType.toLowerCase();
  if (label === "WST") return t.includes("waste") || t.includes("maint");
  if (label === "K" || label === "K2") return t.includes("black") || t === "toner_k";
  if (label === "C") return t.includes("cyan");
  if (label === "M") return t.includes("magenta");
  if (label === "Y") return t.includes("yellow");
  return false;
}

function findStock(
  pn: string | null,
  brand: string | null,
  model: string | null,
  colorLabel: string | null,
  consumables: ConsumableRow[]
): { qty: number; minQty: number; nextExpiry: string | null; matched: ConsumableRow[] } {
  const target = norm(pn);
  const matched: ConsumableRow[] = [];
  for (const c of consumables) {
    let isMatch = false;
    if (target && norm(c.sku) === target) isMatch = true;
    else if (
      pn && (norm(c.name).includes(target) ||
        (c.compatible_models || []).some((m) => norm(m) === target))
    ) isMatch = true;
    else if (
      !pn && model &&
      (c.compatible_models || []).some((m) => norm(m) === norm(model)) &&
      (!brand || (c.compatible_brands || []).some((b) => norm(b) === norm(brand))) &&
      (!colorLabel || norm(c.color) === norm(colorLabel))
    ) isMatch = true;
    if (isMatch) matched.push(c);
  }
  const qty = matched.reduce((s, c) => s + (c.quantity || 0), 0);
  const minQty = matched.reduce((s, c) => s + (c.min_quantity || 0), 0);
  const expiries = matched.map((c) => c.expiry_date).filter((e): e is string => !!e).sort();
  return { qty, minQty, nextExpiry: expiries[0] || null, matched };
}

function estimateDaysLeft(
  level: number | null,
  pn: string | null,
  monthlyVolume: number | null,
  coverage: number | null,
  specs: SpecRow[]
): number | null {
  if (level == null || !monthlyVolume || monthlyVolume <= 0) return null;
  const spec = findSpec(pn, specs);
  if (!spec || !spec.yield_pages) return null;
  const refCov = spec.reference_coverage_percent || 5;
  const cov = Math.max(coverage || refCov, 1);
  const effectiveYield = spec.yield_pages * (refCov / cov);
  const pagesLeft = (level / 100) * effectiveYield;
  const dailyPages = monthlyVolume / 30;
  if (dailyPages <= 0) return null;
  return Math.max(0, Math.round(pagesLeft / dailyPages));
}

// Stima giorni residui vaschetta recupero (capacità tipica ~50k pagine totali)
function estimateWasteDaysLeft(level: number | null, totalMonthlyPages: number | null): number | null {
  if (level == null || !totalMonthlyPages || totalMonthlyPages <= 0) return null;
  const pagesLeft = (level / 100) * 50000;
  const daily = totalMonthlyPages / 30;
  if (daily <= 0) return null;
  return Math.max(0, Math.round(pagesLeft / daily));
}

function StockExpiryRow({
  label, color, level, pn, monthlyVolume, coverage, brand, model, serial, consumables, specs, deliveries, mpsExpiry, mpsShipments,
}: {
  label: string;
  color: string;
  level: number | null;
  pn: string | null;
  monthlyVolume: number | null;
  coverage: number | null;
  brand: string | null;
  model: string | null;
  serial: string | null;
  consumables: ConsumableRow[];
  specs: SpecRow[];
  deliveries: DeliveryRow[];
  mpsExpiry: string | null;
  mpsShipments: Array<{ color: string; pn: string | null; qty: number | null; shipped_at: string | null; doc_number: string | null }> | null;
}) {
  const isWaste = label === "WST";
  const resolvedPn = isWaste ? pn : resolvePN(label, brand, model, pn, specs);
  const computedDays = isWaste
    ? estimateWasteDaysLeft(level, monthlyVolume)
    : estimateDaysLeft(level, resolvedPn, monthlyVolume, coverage, specs);
  // Prefer MPS Monitor expiry date when available
  const mpsDays = (() => {
    if (!mpsExpiry) return null;
    const t = new Date(mpsExpiry).getTime();
    if (Number.isNaN(t)) return null;
    return Math.max(0, Math.round((t - Date.now()) / 86400_000));
  })();
  const days = mpsDays ?? computedDays;
  const stock = findStock(resolvedPn, brand, model, label, consumables);
  const fmtDate = (iso: string | null) => {
    if (!iso) return null;
    try { return new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "2-digit" }); }
    catch { return null; }
  };
  const nextExpiryFmt = fmtDate(stock.nextExpiry);
  const mpsExpiryFmt = fmtDate(mpsExpiry);
  const stockManaged = consumables.length > 0;
  // Spedizioni MPS Monitor per questo colore (toner già spediti al cliente)
  const mpsShipmentsForLabel = (mpsShipments || []).filter((s) => s.color === label);
  const lastMpsShipment = mpsShipmentsForLabel.sort((a, b) => (b.shipped_at || "").localeCompare(a.shipped_at || ""))[0];

  const upcoming = (deliveries || [])
    .filter((dl) => serial && dl.serial_number === serial)
    .filter((dl) => deliveryColorMatches(dl.supply_type, label))
    .filter((dl) => !dl.delivered_date && (dl.status || "").toLowerCase() !== "delivered" && (dl.status || "").toLowerCase() !== "cancelled")
    .sort((a, b) => (a.scheduled_date || "").localeCompare(b.scheduled_date || ""))[0];
  const deliverySoon = (() => {
    if (!upcoming?.scheduled_date) return false;
    const ts = new Date(upcoming.scheduled_date).getTime();
    return ts - Date.now() <= 7 * 86400_000;
  })();

  const daysTone =
    days == null ? "muted"
    : days <= 7 ? "critical"
    : days <= 30 ? "low"
    : "ok";
  const stockTone =
    !stockManaged ? "muted"
    : stock.matched.length === 0 ? "muted"
    : stock.qty <= 0 ? "critical"
    : stock.qty <= Math.max(1, stock.minQty) ? "low"
    : "ok";

  return (
    <div className="flex items-center justify-between gap-2 text-[11px] py-1.5 border-b border-border/40 last:border-0 min-w-0">
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-border"
          style={{ backgroundColor: color }}
          aria-hidden
        />
        <span className="font-semibold text-foreground/90 shrink-0">{label}</span>
        {resolvedPn ? (
          <span
            className={cn(
              "font-mono text-[10px] truncate",
              pn ? "text-muted-foreground" : "text-muted-foreground/70 italic"
            )}
            title={pn ? "PN da MPS Monitor" : "PN dedotto da specifiche"}
          >
            {resolvedPn}
          </span>
        ) : (
          <span className="text-[10px] text-muted-foreground truncate">PN n/d</span>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
        <span
          className={cn(
            "inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono tabular-nums text-[10px] font-bold",
            daysTone === "critical" && "bg-destructive/15 text-destructive",
            daysTone === "low" && "bg-amber-500/15 text-amber-700 dark:text-amber-500",
            daysTone === "ok" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-500",
            daysTone === "muted" && "bg-muted text-muted-foreground"
          )}
          title={mpsExpiryFmt ? `MPS Monitor: esaurimento previsto ${mpsExpiryFmt}` : "Giorni stimati al termine"}
        >
          <CalendarClock className="h-3 w-3" />
          {days == null ? "—" : `${days}gg`}
          {mpsExpiryFmt && (
            <span className="text-[9px] font-normal opacity-80 ml-0.5">{mpsExpiryFmt}</span>
          )}
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono tabular-nums text-[10px] font-bold",
            stockTone === "critical" && "bg-destructive/15 text-destructive",
            stockTone === "low" && "bg-amber-500/15 text-amber-700 dark:text-amber-500",
            stockTone === "ok" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-500",
            stockTone === "muted" && "bg-muted text-muted-foreground"
          )}
          title={
            !stockManaged
              ? "Magazzino scorte non gestito per questa azienda"
              : stock.matched.length === 0
              ? "Nessuna scorta a magazzino"
              : `${stock.qty} pz disponibili${nextExpiryFmt ? ` · scad. lotto ${nextExpiryFmt}` : ""}${stock.minQty ? ` · min ${stock.minQty}` : ""}`
          }
        >
          <Package className="h-3 w-3" />
          {!stockManaged ? "n/g" : stock.matched.length === 0 ? "0" : `${stock.qty}`}
          {nextExpiryFmt && stock.qty > 0 && (
            <span className="text-[9px] font-normal opacity-80 ml-0.5">{nextExpiryFmt}</span>
          )}
        </span>
        {upcoming ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono tabular-nums text-[10px] font-bold",
              deliverySoon
                ? "bg-primary/15 text-primary"
                : "bg-sky-500/10 text-sky-700 dark:text-sky-400"
            )}
            title={`Consegna ${upcoming.delivery_type || "programmata"}${upcoming.scheduled_date ? ` il ${new Date(upcoming.scheduled_date).toLocaleDateString("it-IT")}` : ""}${upcoming.supply_name ? ` · ${upcoming.supply_name}` : ""}`}
          >
            <Truck className="h-3 w-3" />
            {upcoming.scheduled_date
              ? new Date(upcoming.scheduled_date).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" })
              : "—"}
          </span>
        ) : lastMpsShipment ? (
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono tabular-nums text-[10px] font-bold bg-sky-500/10 text-sky-700 dark:text-sky-400"
            title={`Spedito da MPS Monitor${lastMpsShipment.shipped_at ? ` il ${fmtDate(lastMpsShipment.shipped_at)}` : ""}${lastMpsShipment.doc_number ? ` · DDT ${lastMpsShipment.doc_number}` : ""}${lastMpsShipment.qty ? ` · qty ${lastMpsShipment.qty}` : ""}`}
          >
            <Truck className="h-3 w-3" />
            {lastMpsShipment.shipped_at
              ? new Date(lastMpsShipment.shipped_at).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" })
              : "spedito"}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function TecnicoInkStatus({ onBack }: Props) {
  const { currentCompany } = useCompanyContext();
  const [search, setSearch] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [filter, setFilter] = useState<FilterMode>("critical");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const { data: devices = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ["tecnico-ink-status", currentCompany?.id, submitted],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      let q = supabase
        .from("mps_device_cache")
        .select(
          "id, mps_device_id, serial_number, product_brand, product_model, customer_description, office_description, is_offline, last_update, toner_black, toner_black_2, toner_cyan, toner_magenta, toner_yellow, toner_black_pn, toner_cyan_pn, toner_magenta_pn, toner_yellow_pn, toner_black_expiry, toner_cyan_expiry, toner_magenta_expiry, toner_yellow_expiry, waste_toner, waste_toner_pn, waste_toner_expiry, mps_shipments, drum_black, drum_cyan, drum_magenta, drum_yellow, fuser_unit, transfer_belt, transfer_roller, maintenance_kit_black, maintenance_kit_color, maintenance_kit_level, maintenance_kit_name, counter_mono, counter_color, monthly_mono_volume, monthly_color_volume, page_coverage, color_coverage, ip_address"
        )
        .eq("company_id", currentCompany.id)
        .order("last_update", { ascending: false })
        .limit(100);

      if (submitted) {
        const term = `%${submitted}%`;
        q = q.or(
          `serial_number.ilike.${term},customer_description.ilike.${term},product_model.ilike.${term},office_description.ilike.${term},ip_address.ilike.${term}`
        );
      }

      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as DeviceRow[];
    },
    enabled: !!currentCompany?.id,
    staleTime: 30_000,
  });

  const { data: consumables = [] } = useQuery({
    queryKey: ["tecnico-ink-consumables", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [] as ConsumableRow[];
      const { data, error } = await supabase
        .from("consumables")
        .select("id, sku, name, color, quantity, min_quantity, expiry_date, compatible_brands, compatible_models")
        .eq("company_id", currentCompany.id);
      if (error) throw error;
      return (data || []) as ConsumableRow[];
    },
    enabled: !!currentCompany?.id,
    staleTime: 60_000,
  });

  const { data: specs = [] } = useQuery({
    queryKey: ["tecnico-ink-specs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("consumable_specifications")
        .select("part_number, brand, color, yield_pages, reference_coverage_percent, snmp_codes, compatible_models")
        .eq("is_active", true);
      if (error) throw error;
      return (data || []) as SpecRow[];
    },
    staleTime: 5 * 60_000,
  });

  const deviceSerials = useMemo(
    () => devices.map((d) => d.serial_number).filter((s): s is string => !!s),
    [devices]
  );

  const { data: deliveries = [] } = useQuery({
    queryKey: ["tecnico-ink-deliveries", currentCompany?.id, deviceSerials.join(",")],
    queryFn: async () => {
      if (!currentCompany?.id || deviceSerials.length === 0) return [] as DeliveryRow[];
      const { data, error } = await supabase
        .from("agent_supply_deliveries")
        .select("id, serial_number, supply_type, supply_name, status, scheduled_date, delivered_date, delivery_type, quantity")
        .eq("company_id", currentCompany.id)
        .in("serial_number", deviceSerials)
        .is("delivered_date", null)
        .order("scheduled_date", { ascending: true });
      if (error) throw error;
      return (data || []) as DeliveryRow[];
    },
    enabled: !!currentCompany?.id && deviceSerials.length > 0,
    staleTime: 60_000,
  });

  const filtered = useMemo(() => {
    return devices.filter((d) => {
      const levels = [d.toner_black, d.toner_black_2, d.toner_cyan, d.toner_magenta, d.toner_yellow]
        .filter((v): v is number => v != null);
      const minLevel = levels.length ? Math.min(...levels) : null;
      if (filter === "critical") return minLevel != null && minLevel <= 10;
      if (filter === "low") return minLevel != null && minLevel <= 25;
      if (filter === "offline") return !!d.is_offline;
      return true;
    });
  }, [devices, filter]);

  const counts = useMemo(() => {
    let critical = 0, low = 0, offline = 0;
    devices.forEach((d) => {
      const levels = [d.toner_black, d.toner_black_2, d.toner_cyan, d.toner_magenta, d.toner_yellow]
        .filter((v): v is number => v != null);
      const minLevel = levels.length ? Math.min(...levels) : null;
      if (minLevel != null && minLevel <= 10) critical++;
      else if (minLevel != null && minLevel <= 25) low++;
      if (d.is_offline) offline++;
    });
    return { critical, low, offline, total: devices.length };
  }, [devices]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(search.trim());
    if (search.trim()) setFilter("all");
  };

  const clearSearch = () => {
    setSearch("");
    setSubmitted("");
  };

  return (
    <div className="flex flex-col min-h-[calc(100dvh-180px)] w-full max-w-full bg-background overflow-x-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-2 sm:px-3 py-2.5 border-b bg-card sticky top-0 z-10 w-full">
        <Button variant="ghost" size="icon" onClick={onBack} className="h-11 w-11 -ml-1 shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="font-semibold text-base sm:text-lg flex items-center gap-1.5 leading-tight truncate">
            <Droplets className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">Stato Inchiostri</span>
          </h1>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            {counts.total} dispositivi · MPS + CN Agent
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={() => refetch()} disabled={isFetching} className="h-11 w-11 shrink-0">
          <RefreshCw className={cn("h-5 w-5", isFetching && "animate-spin")} />
        </Button>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="px-2 sm:px-3 py-2.5 border-b bg-muted/30 w-full">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca…"
            className="pl-9 pr-10 h-11 text-sm"
            inputMode="search"
          />
          {search && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Cancella ricerca"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 inline-flex items-center justify-center rounded-full hover:bg-muted active:bg-muted/80"
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </div>
      </form>

      {/* Filter chips */}
      <div className="grid grid-cols-2 xs:grid-cols-4 sm:grid-cols-4 gap-1.5 px-2 sm:px-3 py-2 border-b bg-card w-full">
        {[
          { id: "critical" as const, label: "Critici", count: counts.critical, tone: "destructive" as const },
          { id: "low" as const, label: "Bassi", count: counts.low, tone: "warning" as const },
          { id: "offline" as const, label: "Offline", count: counts.offline, tone: "muted" as const },
          { id: "all" as const, label: "Tutti", count: counts.total, tone: "default" as const },
        ].map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              aria-pressed={active}
              className={cn(
                "min-w-0 inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 h-10 rounded-full text-xs font-semibold border transition-colors active:scale-[0.98]",
                active
                  ? chip.tone === "destructive"
                    ? "bg-destructive text-destructive-foreground border-destructive"
                    : chip.tone === "warning"
                    ? "bg-amber-600 text-white border-amber-600"
                    : chip.tone === "muted"
                    ? "bg-muted-foreground text-background border-muted-foreground"
                    : "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-foreground border-border hover:bg-muted"
              )}
            >
              <span className="truncate">{chip.label}</span>
              <span
                className={cn(
                  "px-1.5 min-w-[20px] text-center rounded-full text-[10px] font-mono font-bold tabular-nums shrink-0",
                  active ? "bg-background/25" : "bg-muted text-foreground/80"
                )}
              >
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 w-full max-w-full overflow-x-hidden">
        <div className="p-2 sm:p-3 space-y-2 sm:space-y-2.5 pb-32 w-full max-w-full">
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin mx-auto" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Printer className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">
                {submitted
                  ? "Nessun dispositivo trovato"
                  : filter === "critical"
                  ? "Nessun dispositivo con toner critico 🎉"
                  : filter === "low"
                  ? "Nessun dispositivo con toner basso"
                  : filter === "offline"
                  ? "Tutti i dispositivi sono online"
                  : "Nessun dispositivo"}
              </p>
            </div>
          ) : (
            filtered.map((d) => {
              const isColor = d.toner_cyan != null || d.toner_magenta != null || d.toner_yellow != null;
              const lastUpdate = d.last_update
                ? formatDistanceToNow(new Date(d.last_update), { locale: it, addSuffix: true })
                : "—";
              const levels = [d.toner_black, d.toner_black_2, d.toner_cyan, d.toner_magenta, d.toner_yellow]
                .filter((v): v is number => v != null);
              const minLevel = levels.length ? Math.min(...levels) : null;
              const critical = minLevel != null && minLevel <= 10;
              const low = !critical && minLevel != null && minLevel <= 25;
              const isExpanded = expanded.has(d.id);

              const hasComponents =
                d.drum_black != null || d.drum_cyan != null || d.drum_magenta != null || d.drum_yellow != null ||
                d.fuser_unit != null || d.transfer_belt != null || d.transfer_roller != null ||
                d.maintenance_kit_black != null || d.maintenance_kit_color != null || d.maintenance_kit_level != null;

              const hasReadings =
                d.counter_mono != null || d.counter_color != null ||
                d.monthly_mono_volume != null || d.monthly_color_volume != null ||
                d.page_coverage != null || d.color_coverage != null;

              return (
                <Card
                  key={d.id}
                  className={cn(
                    "overflow-hidden border-l-4 shadow-sm w-full max-w-full",
                    critical
                      ? "border-l-destructive"
                      : low
                      ? "border-l-amber-500"
                      : "border-l-emerald-500/60",
                    d.is_offline && "opacity-70"
                  )}
                >
                  <CardContent className="p-2.5 sm:p-3 space-y-2.5 min-w-0">
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {critical && (
                            <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                          )}
                          <h3 className="text-[13px] sm:text-base font-semibold truncate leading-tight min-w-0">
                            {d.product_brand} {d.product_model || "Dispositivo"}
                          </h3>
                        </div>
                        <p className="text-[11px] sm:text-xs text-muted-foreground line-clamp-2 mt-0.5 break-words">
                          {d.customer_description || "Cliente sconosciuto"}
                          {d.office_description ? ` · ${d.office_description}` : ""}
                        </p>
                      </div>
                      <Badge
                        variant={d.is_offline ? "destructive" : "secondary"}
                        className="text-[10px] gap-1 shrink-0 h-6 px-1.5"
                      >
                        {d.is_offline ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
                      </Badge>
                    </div>

                    {/* Identifiers */}
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      {d.serial_number && (
                        <span className="font-mono text-[10px] sm:text-[11px] text-foreground/80 bg-muted px-2 py-0.5 rounded truncate max-w-full">
                          {d.serial_number}
                        </span>
                      )}
                      {d.ip_address && (
                        <span className="font-mono text-[10px] sm:text-[11px] text-foreground/80 bg-muted px-2 py-0.5 rounded truncate max-w-full">
                          {d.ip_address}
                        </span>
                      )}
                    </div>

                    {/* Toner row */}
                    {(() => {
                      const tonerCells: Array<{ label: string; level: number | null; color: string }> = [
                        { label: "K", level: d.toner_black, color: "#1a1a1a" },
                      ];
                      if (d.toner_black_2 != null)
                        tonerCells.push({ label: "K2", level: d.toner_black_2, color: "#3a3a3a" });
                      if (isColor) {
                        tonerCells.push({ label: "C", level: d.toner_cyan, color: "#00BCD4" });
                        tonerCells.push({ label: "M", level: d.toner_magenta, color: "#E91E63" });
                        tonerCells.push({ label: "Y", level: d.toner_yellow, color: "#FFC107" });
                      }
                      if (d.waste_toner != null)
                        tonerCells.push({ label: "WST", level: d.waste_toner, color: "#795548" });
                      // Mobile: 4 cols max so cells stay readable; wrap to next row if more
                      const colsClass =
                        tonerCells.length <= 2 ? "grid-cols-2"
                        : tonerCells.length === 3 ? "grid-cols-3"
                        : tonerCells.length === 4 ? "grid-cols-4"
                        : "grid-cols-4 sm:grid-cols-6";
                      return (
                        <div
                          className={cn(
                            "grid items-stretch gap-1.5 sm:gap-2 pt-1.5",
                            colsClass
                          )}
                        >
                          {tonerCells.map((c) => (
                            <TonerCell key={c.label} label={c.label} level={c.level} color={c.color} />
                          ))}
                        </div>
                      );
                    })()}

                    {/* Scadenza & Scorte */}
                    {(() => {
                      const rows: Array<{ label: string; color: string; level: number | null; pn: string | null; monthly: number | null; coverage: number | null; expiry: string | null }> = [
                        { label: "K", color: "#1a1a1a", level: d.toner_black, pn: d.toner_black_pn, monthly: d.monthly_mono_volume, coverage: d.page_coverage, expiry: d.toner_black_expiry },
                      ];
                      if (d.toner_black_2 != null) {
                        rows.push({ label: "K2", color: "#3a3a3a", level: d.toner_black_2, pn: d.toner_black_pn, monthly: d.monthly_mono_volume, coverage: d.page_coverage, expiry: d.toner_black_expiry });
                      }
                      if (isColor) {
                        rows.push({ label: "C", color: "#00BCD4", level: d.toner_cyan, pn: d.toner_cyan_pn, monthly: d.monthly_color_volume, coverage: d.color_coverage, expiry: d.toner_cyan_expiry });
                        rows.push({ label: "M", color: "#E91E63", level: d.toner_magenta, pn: d.toner_magenta_pn, monthly: d.monthly_color_volume, coverage: d.color_coverage, expiry: d.toner_magenta_expiry });
                        rows.push({ label: "Y", color: "#FFC107", level: d.toner_yellow, pn: d.toner_yellow_pn, monthly: d.monthly_color_volume, coverage: d.color_coverage, expiry: d.toner_yellow_expiry });
                      }
                      if (d.waste_toner != null || d.waste_toner_pn || d.waste_toner_expiry) {
                        const totalMonthly = (d.monthly_mono_volume || 0) + (d.monthly_color_volume || 0);
                        rows.push({ label: "WST", color: "#795548", level: d.waste_toner, pn: d.waste_toner_pn, monthly: totalMonthly || null, coverage: null, expiry: d.waste_toner_expiry });
                      }
                      const visible = rows.filter((r) => r.level != null || r.expiry != null);
                      if (!visible.length) return null;
                      return (
                        <div className="rounded-md border border-border/60 bg-muted/30 px-2 py-1 mt-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wide text-foreground/70">
                              Scadenza & Scorte
                            </span>
                            <span className="text-[9px] text-muted-foreground flex items-center gap-2">
                              <span className="inline-flex items-center gap-0.5"><CalendarClock className="h-2.5 w-2.5" />gg</span>
                              <span className="inline-flex items-center gap-0.5"><Package className="h-2.5 w-2.5" />scorta</span>
                            </span>
                          </div>
                          <div className="divide-y divide-border/40">
                            {visible.map((r) => (
                              <StockExpiryRow
                                key={r.label}
                                label={r.label}
                                color={r.color}
                                level={r.level}
                                pn={r.pn}
                                monthlyVolume={r.monthly}
                                coverage={r.coverage}
                                brand={d.product_brand}
                                model={d.product_model}
                                serial={d.serial_number}
                                consumables={consumables}
                                specs={specs}
                                deliveries={deliveries}
                                mpsExpiry={r.expiry}
                                mpsShipments={d.mps_shipments}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Expand toggle */}
                    {(hasComponents || hasReadings) && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(d.id)}
                        aria-expanded={isExpanded}
                        className="w-full flex items-center justify-center gap-1.5 min-h-[44px] py-2 text-[12px] font-semibold text-foreground/80 hover:text-foreground active:bg-muted/40 rounded-md border-t border-border/50"
                      >
                        {isExpanded ? (
                          <><span className="truncate">Nascondi dettagli</span> <ChevronUp className="h-4 w-4 shrink-0" /></>
                        ) : (
                          <><span className="truncate">Mostra dettagli</span> <ChevronDown className="h-4 w-4 shrink-0" /></>
                        )}
                      </button>
                    )}

                    {isExpanded && (
                      <div className="space-y-3 pt-1">
                        {/* Components */}
                        {hasComponents && (
                          <div className="space-y-2">
                            <h4 className="text-[11px] font-bold uppercase tracking-wide text-foreground/70">
                              Componenti
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
                              <ComponentBar label="Drum K" level={d.drum_black} color="#1a1a1a" />
                              <ComponentBar label="Drum C" level={d.drum_cyan} color="#00BCD4" />
                              <ComponentBar label="Drum M" level={d.drum_magenta} color="#E91E63" />
                              <ComponentBar label="Drum Y" level={d.drum_yellow} color="#FFC107" />
                              <ComponentBar label="Fusore" level={d.fuser_unit} />
                              <ComponentBar label="Transfer Belt" level={d.transfer_belt} />
                              <ComponentBar label="Transfer Roller" level={d.transfer_roller} />
                              <ComponentBar label="Maint. Kit K" level={d.maintenance_kit_black} />
                              <ComponentBar label="Maint. Kit Color" level={d.maintenance_kit_color} />
                              <ComponentBar
                                label={d.maintenance_kit_name || "Maint. Kit"}
                                level={d.maintenance_kit_level}
                              />
                            </div>
                          </div>
                        )}

                        {/* Readings */}
                        {hasReadings && (
                          <div className="space-y-2">
                            <h4 className="text-[11px] font-bold uppercase tracking-wide text-foreground/70">
                              Letture
                            </h4>
                            <div className="grid grid-cols-2 gap-2">
                              {d.counter_mono != null && (
                                <div className="bg-muted/60 rounded-md p-2 min-w-0">
                                  <div className="text-[10px] text-muted-foreground uppercase truncate font-medium">Tot. B/N</div>
                                  <div className="text-[13px] font-mono font-bold tabular-nums truncate">{fmtNum(d.counter_mono)}</div>
                                </div>
                              )}
                              {d.counter_color != null && (
                                <div className="bg-muted/60 rounded-md p-2 min-w-0">
                                  <div className="text-[10px] text-muted-foreground uppercase truncate font-medium">Tot. Colore</div>
                                  <div className="text-[13px] font-mono font-bold tabular-nums truncate">{fmtNum(d.counter_color)}</div>
                                </div>
                              )}
                              {d.monthly_mono_volume != null && (
                                <div className="bg-muted/60 rounded-md p-2 min-w-0">
                                  <div className="text-[10px] text-muted-foreground uppercase truncate font-medium">B/N / mese</div>
                                  <div className="text-[13px] font-mono font-bold tabular-nums truncate">{fmtNum(d.monthly_mono_volume)}</div>
                                </div>
                              )}
                              {d.monthly_color_volume != null && (
                                <div className="bg-muted/60 rounded-md p-2 min-w-0">
                                  <div className="text-[10px] text-muted-foreground uppercase truncate font-medium">Colore / mese</div>
                                  <div className="text-[13px] font-mono font-bold tabular-nums truncate">{fmtNum(d.monthly_color_volume)}</div>
                                </div>
                              )}
                              {d.page_coverage != null && (
                                <div className="bg-muted/60 rounded-md p-2 min-w-0">
                                  <div className="text-[10px] text-muted-foreground uppercase truncate font-medium">Copertura B/N</div>
                                  <div className="text-[13px] font-mono font-bold tabular-nums truncate">{Number(d.page_coverage).toFixed(2)}%</div>
                                </div>
                              )}
                              {d.color_coverage != null && (
                                <div className="bg-muted/60 rounded-md p-2 min-w-0">
                                  <div className="text-[10px] text-muted-foreground uppercase truncate font-medium">Copertura Colore</div>
                                  <div className="text-[13px] font-mono font-bold tabular-nums truncate">{Number(d.color_coverage).toFixed(2)}%</div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 border-t border-border/50">
                      <span className="text-[10px] sm:text-[11px] text-muted-foreground truncate min-w-0">{lastUpdate}</span>
                      {minLevel != null && (
                        <span
                          className={cn(
                            "text-[10px] sm:text-[11px] font-bold shrink-0 ml-2",
                            critical ? "text-destructive" : low ? "text-amber-700 dark:text-amber-500" : "text-emerald-700 dark:text-emerald-500"
                          )}
                        >
                          Min: {minLevel}%
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
