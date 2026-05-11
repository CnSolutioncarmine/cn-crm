import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Search, FileSpreadsheet, X } from "lucide-react";

export interface DeliveriesFilters {
  search: string;
  status: string;
  behavior: string;
  operatorId: string;
  supplyType: string;
  dateFrom: string;
  dateTo: string;
}

export const DEFAULT_FILTERS: DeliveriesFilters = {
  search: "",
  status: "all",
  behavior: "all",
  operatorId: "all",
  supplyType: "all",
  dateFrom: "",
  dateTo: "",
};

interface Props {
  filters: DeliveriesFilters;
  onChange: (f: DeliveriesFilters) => void;
  operators: Array<{ id: string; name: string }>;
  onExport: () => void;
  resultCount: number;
}

export function DeliveriesFilterBar({ filters, onChange, operators, onExport, resultCount }: Props) {
  const set = (patch: Partial<DeliveriesFilters>) => onChange({ ...filters, ...patch });
  const reset = () => onChange(DEFAULT_FILTERS);
  const hasActiveFilters = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <div className="rounded-lg border bg-card p-3 mb-4 space-y-2">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca seriale, DDT, materiale, cliente..."
            className="pl-8 h-9"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
          />
        </div>

        <Select value={filters.status} onValueChange={(v) => set({ status: v })}>
          <SelectTrigger className="w-[140px] h-9"><SelectValue placeholder="Stato" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti gli stati</SelectItem>
            <SelectItem value="pending">In attesa</SelectItem>
            <SelectItem value="shipped">Spedito</SelectItem>
            <SelectItem value="delivered">Consegnato</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.behavior} onValueChange={(v) => set({ behavior: v })}>
          <SelectTrigger className="w-[160px] h-9"><SelectValue placeholder="Comportamento" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i comp.</SelectItem>
            <SelectItem value="puntuale">🟢 Puntuale</SelectItem>
            <SelectItem value="anticipata">🟡 Anticipata</SelectItem>
            <SelectItem value="molto_anticipata">🔴 Molto anticipata</SelectItem>
            <SelectItem value="not_installed">Non installato</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.operatorId} onValueChange={(v) => set({ operatorId: v })}>
          <SelectTrigger className="w-[160px] h-9"><SelectValue placeholder="Operatore" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti gli operatori</SelectItem>
            {operators.map((op) => (
              <SelectItem key={op.id} value={op.id}>{op.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.supplyType} onValueChange={(v) => set({ supplyType: v })}>
          <SelectTrigger className="w-[140px] h-9"><SelectValue placeholder="Tipo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i tipi</SelectItem>
            <SelectItem value="toner">Toner</SelectItem>
            <SelectItem value="drum">Tamburo</SelectItem>
            <SelectItem value="waste">Vaschetta</SelectItem>
            <SelectItem value="ink">Inchiostro</SelectItem>
          </SelectContent>
        </Select>

        <Input
          type="date"
          className="w-[140px] h-9"
          value={filters.dateFrom}
          onChange={(e) => set({ dateFrom: e.target.value })}
          title="Da data"
        />
        <Input
          type="date"
          className="w-[140px] h-9"
          value={filters.dateTo}
          onChange={(e) => set({ dateTo: e.target.value })}
          title="A data"
        />

        {hasActiveFilters && (
          <Button size="sm" variant="ghost" onClick={reset} className="h-9">
            <X className="h-4 w-4 mr-1" /> Reset
          </Button>
        )}

        <Button size="sm" variant="outline" onClick={onExport} className="h-9 ml-auto">
          <FileSpreadsheet className="h-4 w-4 mr-1" /> Esporta Excel
        </Button>
      </div>
      <div className="text-xs text-muted-foreground">
        {resultCount} consegne {hasActiveFilters && "(filtrate)"}
      </div>
    </div>
  );
}
