import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, X, Download } from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";

export interface FleetFilters {
  search: string;
  status: string;
  tonerLevel: string;
  client: string;
  model: string;
}

interface FleetDeviceFiltersProps {
  filters: FleetFilters;
  onFiltersChange: (filters: FleetFilters) => void;
  devices: FleetDevice[];
  onExportPdf?: () => void;
  onExportExcel?: () => void;
}

export function FleetDeviceFilters({
  filters,
  onFiltersChange,
  devices,
  onExportPdf,
  onExportExcel,
}: FleetDeviceFiltersProps) {
  // Extract unique clients and models for filter options
  const clients = [...new Set(devices.map((d) => d.customer_description).filter(Boolean))];
  const models = [...new Set(devices.map((d) => d.product_model).filter(Boolean))];

  const updateFilter = (key: keyof FleetFilters, value: string) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const clearFilters = () => {
    onFiltersChange({
      search: "",
      status: "all",
      tonerLevel: "all",
      client: "all",
      model: "all",
    });
  };

  const hasActiveFilters =
    filters.search ||
    filters.status !== "all" ||
    filters.tonerLevel !== "all" ||
    filters.client !== "all" ||
    filters.model !== "all";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca per seriale, modello, cliente..."
            value={filters.search}
            onChange={(e) => updateFilter("search", e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Status filter */}
        <Select value={filters.status} onValueChange={(v) => updateFilter("status", v)}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Stato" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti</SelectItem>
            <SelectItem value="online">Online</SelectItem>
            <SelectItem value="offline">Offline</SelectItem>
          </SelectContent>
        </Select>

        {/* Toner level filter */}
        <Select value={filters.tonerLevel} onValueChange={(v) => updateFilter("tonerLevel", v)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Livello Toner" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i livelli</SelectItem>
            <SelectItem value="critical">Critico (&lt;10%)</SelectItem>
            <SelectItem value="low">Basso (&lt;20%)</SelectItem>
            <SelectItem value="ok">OK (&gt;20%)</SelectItem>
          </SelectContent>
        </Select>

        {/* Client filter */}
        <Select value={filters.client} onValueChange={(v) => updateFilter("client", v)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Cliente" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i clienti</SelectItem>
            {clients.map((client) => (
              <SelectItem key={client} value={client!}>
                {client}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Model filter */}
        <Select value={filters.model} onValueChange={(v) => updateFilter("model", v)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Modello" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i modelli</SelectItem>
            {models.map((model) => (
              <SelectItem key={model} value={model!}>
                {model}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Clear filters */}
        {hasActiveFilters && (
          <Button variant="ghost" size="icon" onClick={clearFilters}>
            <X className="h-4 w-4" />
          </Button>
        )}

        {/* Export buttons */}
        <div className="flex gap-2 ml-auto">
          {onExportPdf && (
            <Button variant="outline" size="sm" onClick={onExportPdf}>
              <Download className="h-4 w-4 mr-2" />
              PDF
            </Button>
          )}
          {onExportExcel && (
            <Button variant="outline" size="sm" onClick={onExportExcel}>
              <Download className="h-4 w-4 mr-2" />
              Excel
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function applyFleetFilters(
  devices: FleetDevice[],
  filters: FleetFilters
): FleetDevice[] {
  return devices.filter((device) => {
    // Search filter
    if (filters.search) {
      const search = filters.search.toLowerCase();
      const matchesSearch =
        device.serial_number?.toLowerCase().includes(search) ||
        device.product_model?.toLowerCase().includes(search) ||
        device.product_brand?.toLowerCase().includes(search) ||
        device.customer_description?.toLowerCase().includes(search) ||
        device.office_description?.toLowerCase().includes(search) ||
        device.ip_address?.toLowerCase().includes(search);
      if (!matchesSearch) return false;
    }

    // Status filter
    if (filters.status !== "all") {
      if (filters.status === "online" && device.is_offline) return false;
      if (filters.status === "offline" && !device.is_offline) return false;
    }

    // Toner level filter
    if (filters.tonerLevel !== "all") {
      const tonerLevels = [
        device.toner_black,
        device.toner_cyan,
        device.toner_magenta,
        device.toner_yellow,
      ].filter((l) => l !== null) as number[];

      if (tonerLevels.length === 0) return filters.tonerLevel === "all";

      const minToner = Math.min(...tonerLevels);

      if (filters.tonerLevel === "critical" && minToner >= 10) return false;
      if (filters.tonerLevel === "low" && (minToner < 10 || minToner >= 20)) return false;
      if (filters.tonerLevel === "ok" && minToner < 20) return false;
    }

    // Client filter
    if (filters.client !== "all" && device.customer_description !== filters.client) {
      return false;
    }

    // Model filter
    if (filters.model !== "all" && device.product_model !== filters.model) {
      return false;
    }

    return true;
  });
}
