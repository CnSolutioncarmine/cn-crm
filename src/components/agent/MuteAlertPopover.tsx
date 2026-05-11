import { useMemo, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { BellOff, CalendarIcon, Percent, Clock } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

export interface MuteAlertPayload {
  /** ISO date-time, optional if only percent-based */
  muted_until: string | null;
  /** 0-100, optional. Se valorizzato, sveglia l'alert quando livello <= soglia */
  mute_below_percent: number | null;
  /** motivazione opzionale */
  mute_reason: string | null;
}

interface MuteAlertPopoverProps {
  /** Livello consumabile attuale (0-100) — se presente abilita la sezione % */
  currentLevel?: number | null;
  /** Tipo alert (per decidere se mostrare la sezione %) */
  alertType?: string | null;
  onConfirm: (payload: MuteAlertPayload) => void;
  triggerSize?: "sm" | "default";
  triggerVariant?: "ghost" | "outline";
}

const TIME_PRESETS = [
  { label: "1h", hours: 1 },
  { label: "4h", hours: 4 },
  { label: "24h", hours: 24 },
  { label: "3 giorni", hours: 72 },
  { label: "7 giorni", hours: 168 },
];

const PERCENT_PRESETS = [10, 5, 2];

const REASON_TEMPLATES = [
  "Toner ordinato, in arrivo",
  "Cliente avvisato",
  "Intervento programmato",
  "In attesa fornitore",
  "Falso positivo",
  "Sostituzione macchina prevista",
];

function isLevelBased(alertType?: string | null) {
  if (!alertType) return false;
  return (
    alertType.includes("toner") ||
    alertType.includes("drum") ||
    alertType.includes("waste") ||
    alertType.includes("ink") ||
    alertType.includes("maintenance")
  );
}

export function MuteAlertPopover({
  currentLevel,
  alertType,
  onConfirm,
  triggerSize = "sm",
  triggerVariant = "ghost",
}: MuteAlertPopoverProps) {
  const [open, setOpen] = useState(false);
  const [selectedHours, setSelectedHours] = useState<number | null>(24);
  const [customDate, setCustomDate] = useState<Date | undefined>(undefined);
  const [percentThreshold, setPercentThreshold] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  const showPercent = useMemo(
    () => isLevelBased(alertType) || (currentLevel !== null && currentLevel !== undefined),
    [alertType, currentLevel],
  );

  const computedUntil = useMemo<Date | null>(() => {
    if (customDate) return customDate;
    if (selectedHours) return new Date(Date.now() + selectedHours * 60 * 60 * 1000);
    return null;
  }, [selectedHours, customDate]);

  const canConfirm = computedUntil !== null || percentThreshold !== null;

  const reset = () => {
    setSelectedHours(24);
    setCustomDate(undefined);
    setPercentThreshold(null);
    setReason("");
  };

  const trimmedReason = reason.trim();
  const canConfirmFinal = canConfirm && trimmedReason.length >= 3;

  const handleConfirm = () => {
    if (!canConfirmFinal) return;
    onConfirm({
      muted_until: computedUntil ? computedUntil.toISOString() : null,
      mute_below_percent: percentThreshold,
      mute_reason: trimmedReason,
    });
    reset();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size={triggerSize}
          variant={triggerVariant}
          title="Posticipa alert"
        >
          <BellOff className="h-3 w-3 mr-1" />
          Posticipa
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className={cn(
          "p-0 border-2 shadow-2xl bg-popover backdrop-blur-sm",
          showPercent ? "w-[min(720px,95vw)]" : "w-[min(480px,95vw)]",
        )}
        align="end"
      >
        <div className="p-4 border-b bg-muted/60 flex items-start justify-between gap-3 rounded-t-md">
          <div>
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <BellOff className="h-4 w-4" />
              Posticipa alert
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Scegli per quanto tempo o sotto quale livello riattivarlo.
            </p>
          </div>
          {computedUntil && (
            <Badge variant="secondary" className="text-[11px] whitespace-nowrap">
              Riattiva: {format(computedUntil, "dd/MM HH:mm", { locale: it })}
            </Badge>
          )}
        </div>

        <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* RIGA ORIZZONTALE: TEMPO + PERCENTUALE */}
          <div className={cn("grid gap-4", showPercent ? "md:grid-cols-2" : "grid-cols-1")}>
            {/* SEZIONE TEMPO */}
            <div className="space-y-2 rounded-md border p-3 bg-muted/20">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wide">
                  <Clock className="h-3.5 w-3.5" /> Per tempo
                </div>
                {(selectedHours || customDate) && (
                  <button
                    type="button"
                    className="text-[10px] text-muted-foreground hover:text-foreground underline"
                    onClick={() => {
                      setSelectedHours(null);
                      setCustomDate(undefined);
                    }}
                  >
                    azzera
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {TIME_PRESETS.map((p) => (
                  <Button
                    key={p.label}
                    type="button"
                    size="sm"
                    variant={selectedHours === p.hours && !customDate ? "default" : "outline"}
                    className="h-7 text-xs"
                    onClick={() => {
                      setSelectedHours(p.hours);
                      setCustomDate(undefined);
                    }}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    variant={customDate ? "default" : "outline"}
                    className="h-7 text-xs w-full justify-start"
                  >
                    <CalendarIcon className="h-3 w-3 mr-1" />
                    {customDate
                      ? format(customDate, "dd/MM/yyyy", { locale: it })
                      : "Data personalizzata…"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={customDate}
                    onSelect={(d) => {
                      setCustomDate(d);
                      if (d) setSelectedHours(null);
                    }}
                    disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
              <p className="text-[11px] text-muted-foreground min-h-[14px]">
                {computedUntil
                  ? `Tornerà visibile il ${format(computedUntil, "dd/MM/yyyy HH:mm", { locale: it })}`
                  : "Nessun tempo impostato"}
              </p>
            </div>

            {/* SEZIONE PERCENTUALE */}
            {showPercent && (
              <div className="space-y-2 rounded-md border p-3 bg-muted/20">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wide">
                    <Percent className="h-3.5 w-3.5" /> Per livello consumabile
                  </div>
                  {currentLevel !== null && currentLevel !== undefined && (
                    <Badge variant="secondary" className="text-[10px] h-5">
                      Attuale: {currentLevel}%
                    </Badge>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {PERCENT_PRESETS.map((v) => (
                    <Button
                      key={v}
                      type="button"
                      size="sm"
                      variant={percentThreshold === v ? "default" : "outline"}
                      className="h-7 text-xs"
                      onClick={() => setPercentThreshold(v)}
                    >
                      &lt; {v}%
                    </Button>
                  ))}
                </div>
                <div className="px-1 pt-1">
                  <Slider
                    value={[percentThreshold ?? 5]}
                    min={0}
                    max={100}
                    step={1}
                    onValueChange={([v]) => setPercentThreshold(v)}
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                    <span>0%</span>
                    <span className="font-medium text-foreground">
                      Soglia: {percentThreshold !== null ? `${percentThreshold}%` : "—"}
                    </span>
                    <span>100%</span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    Riattiva sotto soglia
                  </p>
                  {percentThreshold !== null && (
                    <button
                      type="button"
                      className="text-[10px] text-muted-foreground hover:text-foreground underline"
                      onClick={() => setPercentThreshold(null)}
                    >
                      azzera
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* MOTIVAZIONE — obbligatoria, con template */}
          <div className="space-y-2 border-t pt-3">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1">
              Motivazione <span className="text-destructive">*</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {REASON_TEMPLATES.map((tpl) => (
                <Button
                  key={tpl}
                  type="button"
                  size="sm"
                  variant={reason === tpl ? "default" : "outline"}
                  className="h-7 text-xs"
                  onClick={() => setReason(tpl)}
                >
                  {tpl}
                </Button>
              ))}
            </div>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Scrivi una motivazione personalizzata o scegli un template sopra"
              className="min-h-[60px] text-sm"
              maxLength={500}
              required
            />
            {trimmedReason.length === 0 ? (
              <p className="text-[11px] text-destructive">Motivazione obbligatoria.</p>
            ) : trimmedReason.length < 3 ? (
              <p className="text-[11px] text-destructive">Minimo 3 caratteri.</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">{trimmedReason.length}/500 caratteri</p>
            )}
          </div>
        </div>

        <div className="p-3 border-t bg-muted/30 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              reset();
              setOpen(false);
            }}
          >
            Annulla
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleConfirm}
            disabled={!canConfirmFinal}
          >
            Conferma
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default MuteAlertPopover;
