import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Search, Filter, X, CalendarIcon, SlidersHorizontal } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

export interface QuoteFilters {
  search: string;
  status: string;
  websiteType: string;
  package: string;
  dateFrom: Date | undefined;
  dateTo: Date | undefined;
  sortBy: string;
  sortOrder: "asc" | "desc";
}

interface Props {
  filters: QuoteFilters;
  onFiltersChange: (filters: QuoteFilters) => void;
  activeFiltersCount: number;
}

const statusOptions = [
  { value: "all", label: "Tutti gli stati" },
  { value: "bozza", label: "Bozza" },
  { value: "inviato", label: "In Attesa" },
  { value: "accettato", label: "Accettato" },
  { value: "rifiutato", label: "Rifiutato" },
  { value: "progetto", label: "In Progetto" },
];

const typeOptions = [
  { value: "all", label: "Tutti i tipi" },
  // Web
  { value: "vetrina", label: "Sito Vetrina" },
  { value: "ecommerce", label: "E-Commerce" },
  { value: "landing_page", label: "Landing Page" },
  { value: "portale_custom", label: "Portale Custom" },
  // Marketing
  { value: "marketing", label: "Servizi Marketing" },
  { value: "ads", label: "Sponsorizzate / Ads" },
  { value: "social_media", label: "Gestione Social Media" },
  { value: "email_marketing", label: "Email Marketing" },
  // Servizi
  { value: "hosting", label: "Hosting" },
  { value: "dominio", label: "Gestione Domini" },
  { value: "seo", label: "Servizi SEO" },
];

const packageOptions = [
  { value: "all", label: "Tutti i pacchetti" },
  { value: "base", label: "Base" },
  { value: "advanced", label: "Advanced" },
  { value: "premium", label: "Premium" },
];

const sortOptions = [
  { value: "created_at", label: "Data creazione" },
  { value: "price", label: "Prezzo" },
  { value: "quote_number", label: "Numero" },
];

export function WebsiteQuoteFilters({ filters, onFiltersChange, activeFiltersCount }: Props) {
  const [isOpen, setIsOpen] = useState(false);

  const updateFilter = <K extends keyof QuoteFilters>(key: K, value: QuoteFilters[K]) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const clearAllFilters = () => {
    onFiltersChange({
      search: "",
      status: "all",
      websiteType: "all",
      package: "all",
      dateFrom: undefined,
      dateTo: undefined,
      sortBy: "created_at",
      sortOrder: "desc",
    });
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca per numero, cliente..."
            value={filters.search}
            onChange={(e) => updateFilter("search", e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Quick Status Filters */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {statusOptions.slice(1).map((status) => (
            <Button
              key={status.value}
              variant={filters.status === status.value ? "default" : "outline"}
              size="sm"
              onClick={() => updateFilter("status", filters.status === status.value ? "all" : status.value)}
              className="whitespace-nowrap"
            >
              {status.label}
            </Button>
          ))}
        </div>

        {/* Advanced Filters */}
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="gap-2">
              <SlidersHorizontal className="h-4 w-4" />
              Filtri
              {activeFiltersCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 justify-center">
                  {activeFiltersCount}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-4" align="end">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Filtri Avanzati</h4>
                {activeFiltersCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                    <X className="h-3 w-3 mr-1" />
                    Pulisci
                  </Button>
                )}
              </div>

              {/* Website Type */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Tipo Sito</label>
                <Select value={filters.websiteType} onValueChange={(v) => updateFilter("websiteType", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {typeOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Package */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Pacchetto</label>
                <Select value={filters.package} onValueChange={(v) => updateFilter("package", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {packageOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Da</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {filters.dateFrom ? format(filters.dateFrom, "dd/MM/yy") : "Seleziona"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={filters.dateFrom}
                        onSelect={(date) => updateFilter("dateFrom", date)}
                        locale={it}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">A</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {filters.dateTo ? format(filters.dateTo, "dd/MM/yy") : "Seleziona"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={filters.dateTo}
                        onSelect={(date) => updateFilter("dateTo", date)}
                        locale={it}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* Sort */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Ordina per</label>
                  <Select value={filters.sortBy} onValueChange={(v) => updateFilter("sortBy", v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sortOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Direzione</label>
                  <Select value={filters.sortOrder} onValueChange={(v) => updateFilter("sortOrder", v as "asc" | "desc")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="desc">Decrescente</SelectItem>
                      <SelectItem value="asc">Crescente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Active Filters Tags */}
      {activeFiltersCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {filters.status !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Stato: {statusOptions.find((s) => s.value === filters.status)?.label}
              <X className="h-3 w-3 cursor-pointer" onClick={() => updateFilter("status", "all")} />
            </Badge>
          )}
          {filters.websiteType !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Tipo: {typeOptions.find((t) => t.value === filters.websiteType)?.label}
              <X className="h-3 w-3 cursor-pointer" onClick={() => updateFilter("websiteType", "all")} />
            </Badge>
          )}
          {filters.package !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Pacchetto: {packageOptions.find((p) => p.value === filters.package)?.label}
              <X className="h-3 w-3 cursor-pointer" onClick={() => updateFilter("package", "all")} />
            </Badge>
          )}
          {filters.dateFrom && (
            <Badge variant="secondary" className="gap-1">
              Da: {format(filters.dateFrom, "dd/MM/yy")}
              <X className="h-3 w-3 cursor-pointer" onClick={() => updateFilter("dateFrom", undefined)} />
            </Badge>
          )}
          {filters.dateTo && (
            <Badge variant="secondary" className="gap-1">
              A: {format(filters.dateTo, "dd/MM/yy")}
              <X className="h-3 w-3 cursor-pointer" onClick={() => updateFilter("dateTo", undefined)} />
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
