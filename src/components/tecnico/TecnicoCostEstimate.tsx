import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Euro, Clock, Navigation, Phone, AlertTriangle, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { calculateTicketCosts, ServicePriceList } from "@/hooks/useServicePriceLists";
import { Badge } from "@/components/ui/badge";
import { startOfDay } from "date-fns";

interface TecnicoCostEstimateProps {
  ticketId: string;
  companyId: string;
  clientId?: string | null;
  contractId?: string | null;
  interventionType?: string | null;
  startedAt: string;
  distanceKm?: number | null;
  isActive: boolean;
  technicianUserId?: string | null;
  clientLocationId?: string | null;
}

export function TecnicoCostEstimate({
  ticketId,
  companyId,
  clientId,
  contractId,
  interventionType,
  startedAt,
  distanceKm,
  isActive,
  technicianUserId,
  clientLocationId,
}: TecnicoCostEstimateProps) {
  const [elapsedMinutes, setElapsedMinutes] = useState(0);
  const [priceList, setPriceList] = useState<ServicePriceList | null>(null);
  const [isCovered, setIsCovered] = useState(false);
  const [isCarnet, setIsCarnet] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sameClientSameAddress, setSameClientSameAddress] = useState(false);

  // Update elapsed time every minute
  useEffect(() => {
    const update = () => {
      const start = new Date(startedAt).getTime();
      setElapsedMinutes(Math.floor((Date.now() - start) / 1000 / 60));
    };
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [startedAt]);

  // Detect same-client/same-address previous ticket today
  useEffect(() => {
    const detectSameClient = async () => {
      if (!technicianUserId || !clientId) return;

      const todayStart = startOfDay(new Date()).toISOString();

      const { data: prevTickets } = await supabase
        .from("tickets")
        .select("id, client_id, client_location_id")
        .eq("assigned_to", technicianUserId)
        .in("status", ["chiuso", "risolto"])
        .gte("closed_at", todayStart)
        .neq("id", ticketId)
        .order("closed_at", { ascending: false })
        .limit(1);

      if (prevTickets && prevTickets.length > 0) {
        const prev = prevTickets[0];
        const sameClient = prev.client_id === clientId;
        const sameLocation = clientLocationId
          ? prev.client_location_id === clientLocationId
          : !prev.client_location_id;

        setSameClientSameAddress(sameClient && sameLocation);
      }
    };

    detectSameClient();
  }, [technicianUserId, clientId, clientLocationId, ticketId]);

  useEffect(() => {
    const fetchPriceList = async () => {
      setLoading(true);
      try {
        let effectiveContractId = contractId;
        
        if (!effectiveContractId && clientId) {
          const { data: carnetContracts } = await supabase
            .from("contracts")
            .select("id, contract_type")
            .eq("client_id", clientId)
            .eq("contract_type", "carnet_ore")
            .eq("status", "attivo")
            .limit(1);
          if (carnetContracts && carnetContracts.length > 0) {
            effectiveContractId = carnetContracts[0].id;
          }
        }

        if (effectiveContractId) {
          const { data: contract } = await supabase
            .from("contracts")
            .select("contract_type, status")
            .eq("id", effectiveContractId)
            .single();

          if (contract && contract.status === "attivo" && 
              ["full_service", "noleggio_diretto", "noleggio_finanziato", "manutenzione", "carnet_ore"].includes(contract.contract_type)) {
            setIsCovered(true);
            setIsCarnet(contract.contract_type === "carnet_ore");
          }
        }

        if (clientId) {
          const { data: client } = await supabase
            .from("clients")
            .select("service_price_list_id")
            .eq("id", clientId)
            .single();

          if (client?.service_price_list_id) {
            const { data: pl } = await supabase
              .from("service_price_lists")
              .select("*")
              .eq("id", client.service_price_list_id)
              .single();
            if (pl) {
              setPriceList(pl as ServicePriceList);
              setLoading(false);
              return;
            }
          }
        }

        const { data: defaultPl } = await supabase
          .from("service_price_lists")
          .select("*")
          .eq("company_id", companyId)
          .eq("is_default", true)
          .eq("is_active", true)
          .maybeSingle();

        if (defaultPl) {
          setPriceList(defaultPl as ServicePriceList);
        }
      } catch (err) {
        console.error("Error fetching price list:", err);
      }
      setLoading(false);
    };

    fetchPriceList();
  }, [companyId, clientId, contractId]);

  if (loading || !priceList) return null;

  const hours = elapsedMinutes / 60;
  const type = interventionType === "remoto" ? "remote" 
    : interventionType === "laboratorio" ? "laboratory" 
    : "on_site";

  const costs = calculateTicketCosts(
    priceList,
    type as 'on_site' | 'laboratory' | 'remote',
    hours,
    distanceKm || 0
  );

  // Override costs when same client/address
  const effectiveCallFee = sameClientSameAddress ? 0 : costs.callFee;
  const effectiveKmCost = sameClientSameAddress ? 0 : costs.kmCost;
  const effectiveTotalCost = costs.laborCost + effectiveCallFee + effectiveKmCost;

  // Per carnet: calcolare ore senza min_billable_hours
  let carnetHours = costs.billableHours;
  if (isCarnet) {
    const incrementMinutes = type === 'on_site' ? 30 : 15;
    const totalMinutes = hours * 60;
    const roundedMinutes = Math.ceil(totalMinutes / incrementMinutes) * incrementMinutes;
    carnetHours = roundedMinutes / 60;
  }

  const formatCurrency = (v: number) => v.toFixed(2).replace(".", ",");

  return (
    <Card className="border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
            <Euro className="h-4 w-4" />
            Stima Costo Cliente
          </span>
          {isCovered && (
            <Badge variant="outline" className="text-green-600 border-green-300 text-xs">
              {isCarnet ? "Scalato dal carnet" : "Coperto da contratto"}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {sameClientSameAddress && (
          <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-md px-2 py-1.5 mb-2">
            <Info className="h-3.5 w-3.5 flex-shrink-0" />
            <span>Stesso cliente/indirizzo — diritto di chiamata e km non applicati</span>
          </div>
        )}

        {isCovered ? (
          <p className="text-xs text-muted-foreground">
            {isCarnet 
              ? "Le ore verranno scalate dal carnet prepagato. I costi sotto sono indicativi."
              : "Intervento coperto dal contratto di assistenza. I costi sotto sono indicativi per eventuali extra."}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2 mt-2">
          {/* Call fee */}
          {costs.callFee > 0 && !isCarnet && (
            <div className="flex items-center gap-1.5 text-xs">
              <Phone className="h-3 w-3 text-muted-foreground" />
              <span className="text-muted-foreground">Chiamata:</span>
              <span className={`font-semibold ${sameClientSameAddress ? 'line-through text-muted-foreground' : ''}`}>
                €{formatCurrency(costs.callFee)} + IVA
              </span>
              {sameClientSameAddress && <span className="font-semibold text-green-600">€0,00</span>}
            </div>
          )}

          {/* Labor */}
          <div className="flex items-center gap-1.5 text-xs">
            <Clock className="h-3 w-3 text-muted-foreground" />
            <span className="text-muted-foreground">
              Manodopera ({(isCarnet ? carnetHours : costs.billableHours).toFixed(1)}h{isCarnet ? ` · ${Math.round(carnetHours * 60)} min` : ''}):
            </span>
            <span className="font-semibold">€{formatCurrency(costs.laborCost)} + IVA</span>
          </div>

          {/* Km */}
          {costs.kmCost > 0 && (
            <div className="flex items-center gap-1.5 text-xs">
              <Navigation className="h-3 w-3 text-muted-foreground" />
              <span className="text-muted-foreground">Km:</span>
              <span className={`font-semibold ${sameClientSameAddress ? 'line-through text-muted-foreground' : ''}`}>
                €{formatCurrency(costs.kmCost)}
              </span>
              {sameClientSameAddress && <span className="font-semibold text-green-600">€0,00</span>}
            </div>
          )}
        </div>

        {/* Total */}
        <div className="mt-3 pt-2 border-t border-blue-200 dark:border-blue-800 flex items-center justify-between">
          <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
            {isCarnet ? "Ore da scalare:" : "Totale stimato:"}
          </span>
          <span className="text-lg font-bold text-blue-700 dark:text-blue-400">
            {isCarnet 
              ? `${carnetHours.toFixed(1)}h · ${Math.round(carnetHours * 60)} min`
              : `€${formatCurrency(effectiveTotalCost)} + IVA`}
          </span>
        </div>

        {isActive && (
          <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            Aggiornato in tempo reale • Esclusi ricambi e IVA
          </p>
        )}
      </CardContent>
    </Card>
  );
}
