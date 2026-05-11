import { format } from "date-fns";
import { it } from "date-fns/locale";
import { CalendarIcon, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export interface PendingFiltersState {
  periodFrom: Date;
  periodTo: Date;
  invoiceDate: Date;
  clientSearch: string;
  includeCanone: boolean;
  includeCopie: boolean;
  showReady: boolean;
  showEstimated: boolean;
  showMissing: boolean;
}

interface Props {
  value: PendingFiltersState;
  onChange: (v: PendingFiltersState) => void;
  onRefresh: () => void;
  loading?: boolean;
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-start font-normal">
            <CalendarIcon className="mr-2 h-4 w-4" />
            {format(value, "dd/MM/yyyy", { locale: it })}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={value}
            onSelect={(d) => d && onChange(d)}
            locale={it}
            className={cn("p-3 pointer-events-auto")}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function PendingBillingFilters({ value, onChange, onRefresh, loading }: Props) {
  const set = <K extends keyof PendingFiltersState>(k: K, v: PendingFiltersState[K]) =>
    onChange({ ...value, [k]: v });

  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <DateField label="Periodo da" value={value.periodFrom} onChange={(d) => set("periodFrom", d)} />
          <DateField label="Periodo a" value={value.periodTo} onChange={(d) => set("periodTo", d)} />
          <DateField label="Data fattura" value={value.invoiceDate} onChange={(d) => set("invoiceDate", d)} />
          <div className="space-y-1.5 col-span-2 md:col-span-1">
            <Label className="text-xs">Cliente</Label>
            <div className="relative">
              <Input
                placeholder="Cerca cliente…"
                value={value.clientSearch}
                onChange={(e) => set("clientSearch", e.target.value)}
              />
              {value.clientSearch && (
                <button
                  type="button"
                  onClick={() => set("clientSearch", "")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          <div className="space-y-1.5 col-span-2 md:col-span-1">
            <Label className="text-xs">&nbsp;</Label>
            <Button variant="outline" className="w-full" onClick={onRefresh} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
              Aggiorna
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Voci:</span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <Checkbox
                checked={value.includeCanone}
                onCheckedChange={(c) => set("includeCanone", !!c)}
              />
              Canoni
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <Checkbox
                checked={value.includeCopie}
                onCheckedChange={(c) => set("includeCopie", !!c)}
              />
              Copie / Eccedenze
            </label>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Stato dati:</span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <Checkbox checked={value.showReady} onCheckedChange={(c) => set("showReady", !!c)} />
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
              Pronti
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <Checkbox
                checked={value.showEstimated}
                onCheckedChange={(c) => set("showEstimated", !!c)}
              />
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500" />
              Stimati
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <Checkbox
                checked={value.showMissing}
                onCheckedChange={(c) => set("showMissing", !!c)}
              />
              <span className="inline-block w-2 h-2 rounded-full bg-red-500" />
              Mancanti
            </label>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}