import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { cn } from "@/lib/utils";
import { FileText, CreditCard, Shield, ShieldCheck, Clock, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { isAfter } from "date-fns";

interface TicketBillingBannerProps {
  clientId: string;
  machineId: string;
  billable: boolean;
  interventionType: string;
}

const contractTypeLabels: Record<string, string> = {
  noleggio: "Noleggio",
  full_service: "Full Service",
  manutenzione: "Manutenzione",
  carnet_ore: "Carnet Ore",
  vendita: "Vendita",
};

export function TicketBillingBanner({ clientId, machineId, billable, interventionType }: TicketBillingBannerProps) {
  const { currentCompany } = useCompanyContext();

  // Find active contract for the machine or client
  const { data: contractInfo, isLoading: loadingContract } = useQuery({
    queryKey: ["ticket_billing_contract", machineId, clientId],
    queryFn: async () => {
      // 1. Check contract_machines junction
      if (machineId) {
        const { data: cmData } = await supabase
          .from("contract_machines")
          .select(`
            contracts!inner(
              id, contract_number, contract_type, status
            )
          `)
          .eq("machine_id", machineId)
          .is("end_date", null)
          .limit(1);

        if (cmData && cmData.length > 0) {
          const c = (cmData[0] as any).contracts;
          if (c && ["attivo", "bozza"].includes(c.status)) {
            return { contract_number: c.contract_number, contract_type: c.contract_type, id: c.id };
          }
        }

        // 2. Legacy contracts.machine_id
        const { data: legacyData } = await supabase
          .from("contracts")
          .select("id, contract_number, contract_type")
          .eq("machine_id", machineId)
          .in("status", ["attivo", "bozza"])
          .limit(1)
          .maybeSingle();

        if (legacyData) return legacyData;
      }

      // 3. Carnet ore client-level
      if (clientId) {
        const { data: carnet } = await supabase
          .from("contracts")
          .select("id, contract_number, contract_type")
          .eq("client_id", clientId)
          .eq("contract_type", "carnet_ore")
          .eq("status", "attivo")
          .is("machine_id", null)
          .limit(1)
          .maybeSingle();

        if (carnet) return carnet;
      }

      return null;
    },
    enabled: !!(machineId || clientId),
    staleTime: 30_000,
  });

  // Check active warranty on the machine
  const { data: warrantyInfo } = useQuery({
    queryKey: ["ticket_billing_warranty", machineId],
    queryFn: async () => {
      if (!machineId) return null;
      const { data } = await supabase
        .from("machines")
        .select("warranty_id, warranty_start_date, warranty_end_date, warranty_type")
        .eq("id", machineId)
        .single();
      if (!data?.warranty_id || !data?.warranty_end_date) return null;
      const isActive = isAfter(new Date(data.warranty_end_date), new Date());
      if (!isActive) return null;
      return {
        warranty_type: data.warranty_type,
        warranty_end_date: data.warranty_end_date,
      };
    },
    enabled: !!machineId,
    staleTime: 30_000,
  });

  // Get pricing estimate when billable
  const { data: priceEstimate } = useQuery({
    queryKey: ["ticket_billing_price", clientId, currentCompany?.id, interventionType],
    queryFn: async () => {
      if (!currentCompany?.id) return null;

      // Try client's price list first
      const { data: clientData } = await supabase
        .from("clients")
        .select("service_price_list_id")
        .eq("id", clientId)
        .single();

      let priceList = null;

      if (clientData?.service_price_list_id) {
        const { data } = await supabase
          .from("service_price_lists")
          .select("call_fee, hourly_rate_onsite, hourly_rate_remote, hourly_rate_lab, min_billable_hours, billing_rounding")
          .eq("id", clientData.service_price_list_id)
          .single();
        priceList = data;
      }

      // Fallback to company default
      if (!priceList) {
        const { data } = await supabase
          .from("service_price_lists")
          .select("call_fee, hourly_rate_onsite, hourly_rate_remote, hourly_rate_lab, min_billable_hours, billing_rounding")
          .eq("company_id", currentCompany.id)
          .eq("is_default", true)
          .maybeSingle();
        priceList = data;
      }

      if (!priceList) return null;

      const hourlyRate = interventionType === "on_site"
        ? priceList.hourly_rate_onsite
        : interventionType === "remote"
          ? priceList.hourly_rate_remote
          : priceList.hourly_rate_lab;

      const minHours = priceList.min_billable_hours || 1;
      const estimatedMin = (priceList.call_fee || 0) + hourlyRate * minHours;

      return {
        callFee: priceList.call_fee || 0,
        hourlyRate,
        minHours,
        estimatedMin,
        rounding: priceList.billing_rounding,
      };
    },
    enabled: !!clientId && billable && !contractInfo,
    staleTime: 60_000,
  });

  if (loadingContract) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
        <span className="text-xs text-muted-foreground">Verifica contratto...</span>
      </div>
    );
  }

  // Warranty active and hardware covered
  if (warrantyInfo && !billable) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
        <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge className="bg-emerald-500/20 text-emerald-700 border-emerald-500/30 text-[10px] px-1.5 py-0 h-4">
              In garanzia
            </Badge>
            <span className="text-xs font-medium text-emerald-700">
              {warrantyInfo.warranty_type || "Hardware"}
            </span>
            <span className="text-[10px] text-emerald-600/70">
              fino al {new Date(warrantyInfo.warranty_end_date).toLocaleDateString("it-IT")}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Warranty active but software → still billable
  if (warrantyInfo && billable) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2">
        <CreditCard className="h-4 w-4 text-amber-600 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge className="bg-amber-500/20 text-amber-700 border-amber-500/30 text-[10px] px-1.5 py-0 h-4">
              A pagamento
            </Badge>
            <span className="text-[10px] text-amber-700">
              Garanzia non copre interventi software
            </span>
          </div>
        </div>
      </div>
    );
  }

  // In contract
  if (contractInfo && !billable) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
        <Shield className="h-4 w-4 text-emerald-600 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge className="bg-emerald-500/20 text-emerald-700 border-emerald-500/30 text-[10px] px-1.5 py-0 h-4">
              In contratto
            </Badge>
            <span className="text-xs font-medium text-emerald-700">
              {contractTypeLabels[contractInfo.contract_type] || contractInfo.contract_type}
            </span>
            {contractInfo.contract_number && (
              <span className="text-[10px] text-emerald-600/70 font-mono">{contractInfo.contract_number}</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Billable - with pricing
  if (billable) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2">
        <CreditCard className="h-4 w-4 text-amber-600 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge className="bg-amber-500/20 text-amber-700 border-amber-500/30 text-[10px] px-1.5 py-0 h-4">
              A pagamento
            </Badge>
            {priceEstimate && (
              <span className="text-[10px] text-amber-700">
                Chiamata €{priceEstimate.callFee.toFixed(0)} + €{priceEstimate.hourlyRate.toFixed(0)}/h
                {priceEstimate.minHours > 0 && (
                  <span className="text-amber-600/70"> (min {priceEstimate.minHours}h = ~€{priceEstimate.estimatedMin.toFixed(0)})</span>
                )}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Contract found but billable is false (auto-detected)
  if (contractInfo) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
        <Shield className="h-4 w-4 text-emerald-600 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge className="bg-emerald-500/20 text-emerald-700 border-emerald-500/30 text-[10px] px-1.5 py-0 h-4">
              In contratto
            </Badge>
            <span className="text-xs font-medium text-emerald-700">
              {contractTypeLabels[contractInfo.contract_type] || contractInfo.contract_type}
            </span>
            {contractInfo.contract_number && (
              <span className="text-[10px] text-emerald-600/70 font-mono">{contractInfo.contract_number}</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // No contract, not billable (shouldn't happen often)
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2">
      <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
      <span className="text-xs text-muted-foreground">Nessun contratto rilevato</span>
    </div>
  );
}

// Compact version for the review step
export function TicketBillingSummaryRow({ clientId, machineId, billable, interventionType }: TicketBillingBannerProps) {
  return (
    <div className="flex justify-between text-sm items-start">
      <span className="text-muted-foreground">Fatturazione</span>
      <div className="max-w-[65%]">
        <TicketBillingBanner
          clientId={clientId}
          machineId={machineId}
          billable={billable}
          interventionType={interventionType}
        />
      </div>
    </div>
  );
}
