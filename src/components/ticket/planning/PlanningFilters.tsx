import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface PlanningFilterState {
  statuses: string[];
  types: string[];
  priorities: string[];
}

interface PlanningFiltersProps {
  filters: PlanningFilterState;
  onChange: (filters: PlanningFilterState) => void;
}

const statusOptions = [
  { value: "aperto", label: "Aperto", color: "bg-blue-500" },
  { value: "in_lavorazione", label: "In Corso", color: "bg-amber-500" },
  { value: "assegnato", label: "Pianificato", color: "bg-indigo-500" },
  { value: "in_attesa_ricambi", label: "Attesa Ricambi", color: "bg-orange-400" },
  { value: "chiuso", label: "Chiuso", color: "bg-emerald-500" },
];

const typeOptions = [
  { value: "on_site", label: "On-Site" },
  { value: "laboratory", label: "Laboratorio" },
  { value: "remote", label: "Remoto" },
];

const priorityOptions = [
  { value: "bassa", label: "Bassa" },
  { value: "normale", label: "Normale" },
  { value: "alta", label: "Alta" },
  { value: "fermo_macchina", label: "Fermo Macchina" },
];

function toggleInArray(arr: string[], val: string) {
  return arr.includes(val) ? arr.filter((v) => v !== val) : [...arr, val];
}

export function PlanningFilters({ filters, onChange }: PlanningFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-3 text-[10px] sm:text-xs">
      <span className="text-muted-foreground font-medium">Filtri:</span>

      {statusOptions.map((s) => (
        <Badge
          key={s.value}
          variant={filters.statuses.includes(s.value) ? "default" : "outline"}
          className={cn("cursor-pointer", filters.statuses.includes(s.value) && s.color + " text-white border-0")}
          onClick={() => onChange({ ...filters, statuses: toggleInArray(filters.statuses, s.value) })}
        >
          {s.label}
        </Badge>
      ))}

      <span className="text-muted-foreground mx-1">|</span>

      {typeOptions.map((t) => (
        <Badge
          key={t.value}
          variant={filters.types.includes(t.value) ? "default" : "outline"}
          className="cursor-pointer"
          onClick={() => onChange({ ...filters, types: toggleInArray(filters.types, t.value) })}
        >
          {t.label}
        </Badge>
      ))}

      <span className="text-muted-foreground mx-1">|</span>

      {priorityOptions.map((p) => (
        <Badge
          key={p.value}
          variant={filters.priorities.includes(p.value) ? "default" : "outline"}
          className="cursor-pointer"
          onClick={() => onChange({ ...filters, priorities: toggleInArray(filters.priorities, p.value) })}
        >
          {p.label}
        </Badge>
      ))}

      {(filters.statuses.length > 0 || filters.types.length > 0 || filters.priorities.length > 0) && (
        <Badge
          variant="outline"
          className="cursor-pointer text-destructive border-destructive/30"
          onClick={() => onChange({ statuses: [], types: [], priorities: [] })}
        >
          ✕ Reset
        </Badge>
      )}
    </div>
  );
}
