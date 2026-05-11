import { Activity, AlertTriangle, Droplet, Disc, Trash2, Settings2, Layers, Wifi, WifiOff } from "lucide-react";

export interface LiveData {
  source?: "mps" | "agent";
  last_update?: string | null;
  is_offline?: boolean | null;
  counter_mono?: number | null;
  counter_color?: number | null;
  toner_black?: number | null;
  toner_black_2?: number | null;
  toner_cyan?: number | null;
  toner_magenta?: number | null;
  toner_yellow?: number | null;
  drum_black?: number | null;
  drum_cyan?: number | null;
  drum_magenta?: number | null;
  drum_yellow?: number | null;
  waste_toner?: number | null;
  fuser_unit?: number | null;
  transfer_belt?: number | null;
  maintenance_kit?: number | null;
  device_status?: string | null;
  device_status_description?: string | null;
  panel_message?: string | null;
  last_error_message?: string | null;
}

interface Props {
  live: LiveData | null | undefined;
}

function fmtRelative(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "ora";
  if (min < 60) return `${min} min fa`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} ${h === 1 ? "ora" : "ore"} fa`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days} ${days === 1 ? "giorno" : "giorni"} fa`;
  return d.toLocaleDateString("it-IT", { day: "2-digit", month: "short" });
}

function LevelBar({ label, value, colorClass }: { label: string; value: number; colorClass: string }) {
  const safe = Math.max(0, Math.min(100, value));
  const low = safe <= 15;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-muted-foreground">{label}</span>
        <span className={`font-semibold tabular-nums ${low ? "text-destructive" : "text-foreground"}`}>
          {safe}%
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${low ? "bg-destructive" : colorClass}`}
          style={{ width: `${safe}%` }}
        />
      </div>
    </div>
  );
}

export default function MachineLiveStatus({ live }: Props) {
  if (!live) return null;

  const toners = [
    { key: "k", label: "Nero", v: live.toner_black, cls: "bg-foreground" },
    { key: "k2", label: "Nero 2", v: live.toner_black_2, cls: "bg-foreground/70" },
    { key: "c", label: "Ciano", v: live.toner_cyan, cls: "bg-cyan-500" },
    { key: "m", label: "Magenta", v: live.toner_magenta, cls: "bg-pink-500" },
    { key: "y", label: "Giallo", v: live.toner_yellow, cls: "bg-yellow-400" },
  ].filter((t) => t.v !== null && t.v !== undefined && (t.v as number) >= 0);

  const drums = [
    { key: "dk", label: "Nero", v: live.drum_black, cls: "bg-foreground" },
    { key: "dc", label: "Ciano", v: live.drum_cyan, cls: "bg-cyan-500" },
    { key: "dm", label: "Magenta", v: live.drum_magenta, cls: "bg-pink-500" },
    { key: "dy", label: "Giallo", v: live.drum_yellow, cls: "bg-yellow-400" },
  ].filter((d) => d.v !== null && d.v !== undefined && (d.v as number) >= 0);

  const others = [
    { key: "waste", label: "Vaschetta", v: live.waste_toner, icon: Trash2 },
    { key: "fuser", label: "Fusore", v: live.fuser_unit, icon: Settings2 },
    { key: "belt", label: "Cinghia", v: live.transfer_belt, icon: Layers },
    { key: "mk", label: "Manutenzione", v: live.maintenance_kit, icon: Settings2 },
  ].filter((o) => o.v !== null && o.v !== undefined && (o.v as number) >= 0);

  const hasAny =
    toners.length || drums.length || others.length ||
    live.counter_mono != null || live.counter_color != null ||
    live.panel_message || live.last_error_message;

  if (!hasAny) return null;

  const sourceLabel = live.source === "mps" ? "MPS Monitor" : "CN Agent";
  const updated = fmtRelative(live.last_update);

  return (
    <div className="bg-card border rounded-2xl p-4 shadow-md space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">Stato dispositivo</div>
            <div className="text-[10px] text-muted-foreground">
              {sourceLabel}{updated ? ` · aggiornato ${updated}` : ""}
            </div>
          </div>
        </div>
        {live.is_offline ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">
            <WifiOff className="w-3 h-3" /> Offline
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Wifi className="w-3 h-3" /> Online
          </span>
        )}
      </div>

      {(live.counter_mono != null || live.counter_color != null) && (
        <div className="grid grid-cols-2 gap-2">
          {live.counter_mono != null && (
            <div className="rounded-lg border bg-muted/30 px-3 py-2">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Contatore B/N</div>
              <div className="text-base font-bold font-mono tabular-nums">
                {live.counter_mono.toLocaleString("it-IT")}
              </div>
            </div>
          )}
          {live.counter_color != null && live.counter_color > 0 && (
            <div className="rounded-lg border bg-muted/30 px-3 py-2">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Contatore Colore</div>
              <div className="text-base font-bold font-mono tabular-nums">
                {live.counter_color.toLocaleString("it-IT")}
              </div>
            </div>
          )}
        </div>
      )}

      {toners.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Droplet className="w-3.5 h-3.5" /> Toner
          </div>
          <div className="space-y-1.5">
            {toners.map((t) => (
              <LevelBar key={t.key} label={t.label} value={t.v as number} colorClass={t.cls} />
            ))}
          </div>
        </div>
      )}

      {drums.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Disc className="w-3.5 h-3.5" /> Tamburi
          </div>
          <div className="space-y-1.5">
            {drums.map((d) => (
              <LevelBar key={d.key} label={d.label} value={d.v as number} colorClass={d.cls} />
            ))}
          </div>
        </div>
      )}

      {others.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {others.map((o) => {
            const Icon = o.icon;
            const v = o.v as number;
            const low = v <= 15;
            return (
              <div key={o.key} className="rounded-lg border px-2.5 py-1.5 flex items-center gap-2">
                <Icon className={`w-3.5 h-3.5 ${low ? "text-destructive" : "text-muted-foreground"}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] text-muted-foreground truncate">{o.label}</div>
                  <div className={`text-xs font-semibold tabular-nums ${low ? "text-destructive" : ""}`}>
                    {v}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(live.panel_message || live.last_error_message || live.device_status_description) && (
        <div className="space-y-1.5 pt-1 border-t">
          {live.last_error_message && (
            <div className="flex items-start gap-1.5 text-[11px] text-destructive">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="leading-snug">{live.last_error_message}</span>
            </div>
          )}
          {live.panel_message && live.panel_message !== live.last_error_message && (
            <div className="text-[11px] text-muted-foreground leading-snug">
              <span className="font-medium text-foreground">Pannello: </span>
              {live.panel_message}
            </div>
          )}
          {live.device_status_description &&
            live.device_status_description !== live.panel_message &&
            live.device_status_description !== live.last_error_message && (
              <div className="text-[11px] text-muted-foreground leading-snug">
                <span className="font-medium text-foreground">Stato: </span>
                {live.device_status_description}
              </div>
            )}
        </div>
      )}
    </div>
  );
}