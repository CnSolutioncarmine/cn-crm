import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Package } from "lucide-react";
import { CopyableSerial } from "@/components/shared/CopyableSerial";

interface Props {
  machineId: string | null | undefined;
  /** Numero massimo di optional mostrati inline; il resto viene riassunto come "+N altri".
   *  -1 = mostra tutti, 0 = nascondi. Default 3. */
  maxItems?: number;
}

/**
 * Lista compatta inline degli optional installati su una macchina:
 * descrizione + matricola (S/N) per ogni voce. Pensato per essere mostrato
 * SOTTO il badge "+N opt." nelle card della lista ticket/log.
 */
export function MachineAccessoriesInline({ machineId, maxItems = 3 }: Props) {
  const { data: accessories = [] } = useQuery({
    queryKey: ["machine_accessories_inline", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data } = await supabase
        .from("machine_accessories")
        .select("id, code, description, brand, serial_number")
        .eq("machine_id", machineId)
        .neq("status", "rimosso");
      return data || [];
    },
    enabled: !!machineId,
    staleTime: 60_000,
  });

  if (!machineId || accessories.length === 0) return null;
  if (maxItems === 0) return null;

  const visible = maxItems < 0 ? accessories : accessories.slice(0, maxItems);
  const remaining = accessories.length - visible.length;

  return (
    <ul className="mt-1.5 space-y-0.5 text-[11px] leading-tight">
      {visible.map((acc: any) => {
        const label = acc.description || acc.brand || acc.code || "Optional";
        return (
          <li key={acc.id} className="flex items-start gap-1.5 text-muted-foreground min-w-0">
            <Package className="h-3 w-3 mt-0.5 shrink-0 text-muted-foreground/70" />
            <span className="min-w-0 break-words">
              <span className="text-foreground/90 font-medium">{label}</span>
              {acc.serial_number && (
                <span className="ml-1 inline-flex items-center gap-1 align-middle text-muted-foreground">
                  · <CopyableSerial value={acc.serial_number} label="S/N optional" showPrefix />
                </span>
              )}
            </span>
          </li>
        );
      })}
      {remaining > 0 && (
        <li className="text-[10px] text-muted-foreground italic pl-[18px]">
          +{remaining} altri optional
        </li>
      )}
    </ul>
  );
}