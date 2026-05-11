import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Package, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getAccessoryCategoryLabel } from "@/lib/modelCategories";
import { CopyableSerial } from "@/components/shared/CopyableSerial";

interface Props {
  machineId: string | null | undefined;
  /** Se true ferma la propagazione del click (utile dentro righe cliccabili). Default: true */
  stopPropagation?: boolean;
}

/**
 * Badge compatto "+N opt." cliccabile che apre un popover con elenco
 * optional installati sulla macchina (descrizione + matricola se presente).
 * Pensato per liste/tabelle (lista ticket, lista log).
 */
export function MachineAccessoriesBadge({ machineId, stopPropagation = true }: Props) {
  const [search, setSearch] = useState("");
  const { data: accessories = [] } = useQuery({
    queryKey: ["machine_accessories_badge", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data } = await supabase
        .from("machine_accessories")
        .select("id, code, description, category, serial_number, brand")
        .eq("machine_id", machineId)
        .neq("status", "rimosso");
      return data || [];
    },
    enabled: !!machineId,
    staleTime: 60_000,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accessories;
    return accessories.filter((acc: any) =>
      [acc.description, acc.serial_number, acc.code, acc.brand, acc.category]
        .filter(Boolean)
        .some((v: string) => v.toLowerCase().includes(q))
    );
  }, [accessories, search]);

  const showSearch = accessories.length > 4;

  if (!machineId || accessories.length === 0) return null;

  return (
    <Popover onOpenChange={(o) => !o && setSearch("")}>
      <PopoverTrigger asChild onClick={(e) => stopPropagation && e.stopPropagation()}>
        <Badge
          variant="outline"
          className="text-[10px] px-1.5 py-0 h-5 gap-1 cursor-pointer hover:bg-accent shrink-0 whitespace-nowrap"
          title={`${accessories.length} optional installati`}
        >
          <Package className="h-3 w-3" />
          +{accessories.length} opt.
        </Badge>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={6}
        className="w-[280px] p-2 z-[60]"
        onClick={(e) => stopPropagation && e.stopPropagation()}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">
            <Package className="h-3.5 w-3.5" />
            Optional ({showSearch && search ? `${filtered.length}/${accessories.length}` : accessories.length})
          </div>
          {showSearch && (
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca per descrizione o S/N…"
                className="h-7 text-xs pl-7 pr-7"
                autoFocus
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-muted text-muted-foreground"
                  aria-label="Pulisci ricerca"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
          <div className="space-y-1 max-h-[260px] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-[11px] text-muted-foreground italic px-2 py-3 text-center">
                Nessun optional corrispondente
              </p>
            ) : filtered.map((acc: any) => (
              <div
                key={acc.id}
                className="flex flex-col gap-0.5 text-xs bg-muted/50 rounded px-2 py-1.5"
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="font-medium truncate">
                    {acc.description || acc.brand || acc.code || "Optional"}
                  </span>
                  {acc.category && (
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {getAccessoryCategoryLabel(acc.category)}
                    </span>
                  )}
                </div>
                {acc.serial_number && (
                  <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1">
                    <CopyableSerial value={acc.serial_number} label="S/N optional" showPrefix />
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}