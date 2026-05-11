import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";
import { FileText, CalendarDays, Zap, CheckCircle2, XCircle, Copy, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface MachineCardContractPreviewProps {
  machineId: string;
}

const contractTypeLabels: Record<string, string> = {
  noleggio: "Noleggio",
  full_service: "Full Service",
  manutenzione: "Manutenzione",
  carnet_ore: "Carnet Ore",
  vendita: "Vendita",
};

const statusColors: Record<string, string> = {
  attivo: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
  bozza: "bg-amber-500/15 text-amber-700 border-amber-500/30",
};

function daysRemainingColor(days: number): string {
  if (days < 0) return "text-destructive font-bold";
  if (days < 30) return "text-destructive";
  if (days < 90) return "text-amber-500";
  return "text-emerald-600";
}

function ServiceIcon({ included, label }: { included: boolean | null; label: string }) {
  return (
    <div className="flex items-center gap-0.5">
      {included ? (
        <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500" />
      ) : (
        <XCircle className="h-2.5 w-2.5 text-muted-foreground/50" />
      )}
      <span className={cn("text-[9px]", included ? "text-foreground" : "text-muted-foreground/60")}>
        {label}
      </span>
    </div>
  );
}

export function MachineCardContractPreview({ machineId }: MachineCardContractPreviewProps) {
  const { data: contract } = useQuery({
    queryKey: ["machine_contract_preview", machineId],
    queryFn: async () => {
      // Step 1: check contract_machines junction table (includes non-primary machines)
      const { data: cmData, error: cmError } = await supabase
        .from("contract_machines")
        .select(`
          included_copies_bw, included_copies_color,
          contracts!inner(
            contract_number, contract_type, status, start_date, end_date,
            sla, included_copies_bw, included_copies_color,
            toner_included, assistance_included, parts_included,
            auto_renewal
          )
        `)
        .eq("machine_id", machineId)
        .is("end_date", null)
        .limit(1)
        .maybeSingle();

      if (cmError) throw cmError;

      if (cmData && cmData.contracts) {
        const c = cmData.contracts as any;
        if (["attivo", "bozza"].includes(c.status)) {
          return {
            ...c,
            // Override with contract_machines copies if set
            included_copies_bw: cmData.included_copies_bw || c.included_copies_bw,
            included_copies_color: cmData.included_copies_color || c.included_copies_color,
          };
        }
      }

      // Step 2: fallback to legacy contracts.machine_id
      const { data, error } = await supabase
        .from("contracts")
        .select(`
          contract_number, contract_type, status, start_date, end_date,
          sla, included_copies_bw, included_copies_color,
          toner_included, assistance_included, parts_included,
          auto_renewal
        `)
        .eq("machine_id", machineId)
        .in("status", ["attivo", "bozza"])
        .order("start_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60 * 1000,
  });

  if (contract === undefined) return null; // loading

  if (!contract) {
    return (
      <div className="mt-1.5 pt-1.5 border-t border-border/50">
        <div className="flex items-center gap-1">
          <AlertTriangle className="h-2.5 w-2.5 text-destructive" />
          <span className="text-[9px] text-destructive font-medium">Nessun contratto attivo</span>
        </div>
      </div>
    );
  }

  const daysRemaining = contract.end_date
    ? differenceInDays(new Date(contract.end_date), new Date())
    : null;

  const slaName = contract.sla || null;

  return (
    <div className="mt-1.5 pt-1.5 border-t border-border/50 space-y-1" onClick={(e) => e.stopPropagation()}>
      {/* Contract type + number + status */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <FileText className="h-3 w-3 text-muted-foreground flex-shrink-0" />
        <span className="text-[10px] font-medium">
          {contractTypeLabels[contract.contract_type] || contract.contract_type}
        </span>
        <span className="text-[9px] text-muted-foreground">{contract.contract_number}</span>
        <Badge
          className={cn(
            "text-[8px] px-1 py-0 h-3.5 leading-none",
            statusColors[contract.status] || "bg-muted text-muted-foreground"
          )}
        >
          {contract.status}
        </Badge>
      </div>

      {/* Expiry */}
      {contract.end_date && daysRemaining !== null && (
        <div className="flex items-center gap-1.5">
          <CalendarDays className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          <span className="text-[9px] text-muted-foreground">
            Scade {format(new Date(contract.end_date), "dd/MM/yyyy", { locale: it })}
          </span>
          <span className={cn("text-[9px] tabular-nums", daysRemainingColor(daysRemaining))}>
            {daysRemaining < 0
              ? `(scaduto ${Math.abs(daysRemaining)}gg fa)`
              : `(${daysRemaining}gg)`}
          </span>
          {contract.auto_renewal && (
            <span className="text-[8px] text-muted-foreground">🔄 Auto</span>
          )}
        </div>
      )}

      {/* SLA */}
      {slaName && (
        <div className="flex items-center gap-1.5">
          <Zap className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          <span className="text-[9px] text-muted-foreground">SLA:</span>
          <span className="text-[9px] font-medium">{slaName}</span>
        </div>
      )}

      {/* Included services */}
      <div className="flex items-center gap-2 flex-wrap">
        <ServiceIcon included={contract.toner_included} label="Toner" />
        <ServiceIcon included={contract.assistance_included} label="Assist." />
        <ServiceIcon included={contract.parts_included} label="Ricambi" />
      </div>

      {/* Included copies */}
      {(contract.included_copies_bw || contract.included_copies_color) && (
        <div className="flex items-center gap-1.5">
          <Copy className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          <div className="flex items-center gap-2">
            {!!contract.included_copies_bw && (
              <span className="text-[9px] text-muted-foreground">
                BW: <span className="font-medium text-foreground">{contract.included_copies_bw.toLocaleString()}</span>
              </span>
            )}
            {!!contract.included_copies_color && (
              <span className="text-[9px] text-muted-foreground">
                Color: <span className="font-medium text-foreground">{contract.included_copies_color.toLocaleString()}</span>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
