import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, TrendingUp, Printer } from "lucide-react";
import { format, differenceInMonths, startOfMonth } from "date-fns";
import { it } from "date-fns/locale";
import { Progress } from "@/components/ui/progress";

interface ContractCopyExcess {
  contractId: string;
  contractNumber: string;
  clientId: string;
  status: string;
  thresholdTypeMono: string | null;
  thresholdTypeColor: string | null;
  includedMono: number;
  includedColor: number;
  absoluteThresholdMono: number | null;
  absoluteThresholdColor: number | null;
  extraCostMono: number;
  extraCostColor: number;
  startDate: string;
  endDate: string;
  // Calculated
  totalMonoProduced: number;
  totalColorProduced: number;
  monoAllowed: number;
  colorAllowed: number;
  monoExcess: number;
  colorExcess: number;
  monoExcessCost: number;
  colorExcessCost: number;
  monoUsagePercent: number;
  colorUsagePercent: number;
}

export default function MPSCopyExcessPanel() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  const { data: contracts = [] } = useQuery({
    queryKey: ["copy-excess-contracts", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("contracts")
        .select("id, contract_number, client_id, status, start_date, end_date, included_copies_bw, included_copies_color, extra_copy_cost_bw, extra_copy_cost_color, threshold_type_mono, threshold_type_color, absolute_threshold_mono, absolute_threshold_color, machine_id")
        .eq("company_id", companyId)
        .in("status", ["attivo"])
        .not("included_copies_bw", "is", null);
      return data || [];
    },
    enabled: !!companyId,
  });

  // Get machine -> mps_device_id mapping
  const machineIds = contracts.map((c: any) => c.machine_id).filter(Boolean);
  const { data: machines = [] } = useQuery({
    queryKey: ["copy-excess-machines", machineIds],
    queryFn: async () => {
      if (machineIds.length === 0) return [];
      const { data } = await supabase.from("machines")
        .select("id, mps_device_id, serial_number")
        .in("id", machineIds);
      return data || [];
    },
    enabled: machineIds.length > 0,
  });

  // Get latest readings for these devices
  const deviceIds = machines.map((m: any) => m.mps_device_id).filter(Boolean);
  const { data: readings = [] } = useQuery({
    queryKey: ["copy-excess-readings", deviceIds],
    queryFn: async () => {
      if (deviceIds.length === 0) return [];
      const { data } = await supabase.from("agent_readings_history")
        .select("mps_device_id, counter_mono, counter_color, reading_at")
        .in("mps_device_id", deviceIds)
        .order("reading_at", { ascending: true });
      return data || [];
    },
    enabled: deviceIds.length > 0,
  });

  const excessData = useMemo<ContractCopyExcess[]>(() => {
    return contracts.map((contract: any) => {
      const machine = machines.find((m: any) => m.id === contract.machine_id);
      const deviceId = machine?.mps_device_id;

      // Get readings for this device within contract period
      const deviceReadings = readings.filter((r: any) =>
        r.mps_device_id === deviceId &&
        new Date(r.reading_at) >= new Date(contract.start_date)
      ).sort((a: any, b: any) => new Date(a.reading_at).getTime() - new Date(b.reading_at).getTime());

      // Calculate total produced copies (delta between first and last reading)
      let totalMonoProduced = 0;
      let totalColorProduced = 0;
      if (deviceReadings.length >= 2) {
        const first = deviceReadings[0];
        const last = deviceReadings[deviceReadings.length - 1];
        totalMonoProduced = Math.max(0, (last.counter_mono || 0) - (first.counter_mono || 0));
        totalColorProduced = Math.max(0, (last.counter_color || 0) - (first.counter_color || 0));
      }

      // Calculate allowed copies based on threshold type
      const monthsElapsed = Math.max(1, differenceInMonths(new Date(), new Date(contract.start_date)));
      const totalMonths = Math.max(1, differenceInMonths(new Date(contract.end_date), new Date(contract.start_date)));

      let monoAllowed: number;
      let colorAllowed: number;

      if (contract.threshold_type_mono === 'absolute') {
        monoAllowed = contract.absolute_threshold_mono || 0;
      } else {
        monoAllowed = (contract.included_copies_bw || 0) * monthsElapsed;
      }

      if (contract.threshold_type_color === 'absolute') {
        colorAllowed = contract.absolute_threshold_color || 0;
      } else {
        colorAllowed = (contract.included_copies_color || 0) * monthsElapsed;
      }

      const monoExcess = Math.max(0, totalMonoProduced - monoAllowed);
      const colorExcess = Math.max(0, totalColorProduced - colorAllowed);
      const monoExcessCost = monoExcess * (contract.extra_copy_cost_bw || 0);
      const colorExcessCost = colorExcess * (contract.extra_copy_cost_color || 0);

      const monoUsagePercent = monoAllowed > 0 ? Math.min(150, (totalMonoProduced / monoAllowed) * 100) : 0;
      const colorUsagePercent = colorAllowed > 0 ? Math.min(150, (totalColorProduced / colorAllowed) * 100) : 0;

      return {
        contractId: contract.id,
        contractNumber: contract.contract_number,
        clientId: contract.client_id,
        status: contract.status,
        thresholdTypeMono: contract.threshold_type_mono,
        thresholdTypeColor: contract.threshold_type_color,
        includedMono: contract.included_copies_bw || 0,
        includedColor: contract.included_copies_color || 0,
        absoluteThresholdMono: contract.absolute_threshold_mono,
        absoluteThresholdColor: contract.absolute_threshold_color,
        extraCostMono: contract.extra_copy_cost_bw || 0,
        extraCostColor: contract.extra_copy_cost_color || 0,
        startDate: contract.start_date,
        endDate: contract.end_date,
        totalMonoProduced,
        totalColorProduced,
        monoAllowed,
        colorAllowed,
        monoExcess,
        colorExcess,
        monoExcessCost,
        colorExcessCost,
        monoUsagePercent,
        colorUsagePercent,
      };
    }).filter((e: ContractCopyExcess) => e.monoAllowed > 0 || e.colorAllowed > 0);
  }, [contracts, machines, readings]);

  const totalExcessCost = excessData.reduce((sum, e) => sum + e.monoExcessCost + e.colorExcessCost, 0);
  const contractsOverLimit = excessData.filter(e => e.monoExcess > 0 || e.colorExcess > 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Printer className="h-4 w-4" />
            Eccedenze Copie per Contratto
          </CardTitle>
          <div className="flex gap-2">
            <Badge variant="outline">{excessData.length} contratti monitorati</Badge>
            {contractsOverLimit.length > 0 && (
              <Badge variant="destructive">{contractsOverLimit.length} in eccedenza — €{totalExcessCost.toFixed(2)}</Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {excessData.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nessun contratto con copie incluse trovato</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contratto</TableHead>
                <TableHead>Utilizzo B/N</TableHead>
                <TableHead>Eccedenza B/N</TableHead>
                <TableHead>Utilizzo Colore</TableHead>
                <TableHead>Eccedenza Colore</TableHead>
                <TableHead>Costo Eccedenze</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {excessData.map((e) => (
                <TableRow key={e.contractId}>
                  <TableCell className="font-medium">{e.contractNumber}</TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <Progress value={Math.min(100, e.monoUsagePercent)} className="h-2" />
                      <span className="text-xs text-muted-foreground">
                        {e.totalMonoProduced.toLocaleString()}/{e.monoAllowed.toLocaleString()} ({e.monoUsagePercent.toFixed(0)}%)
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {e.monoExcess > 0 ? (
                      <Badge variant="destructive" className="text-xs">
                        +{e.monoExcess.toLocaleString()} (€{e.monoExcessCost.toFixed(2)})
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <Progress value={Math.min(100, e.colorUsagePercent)} className="h-2" />
                      <span className="text-xs text-muted-foreground">
                        {e.totalColorProduced.toLocaleString()}/{e.colorAllowed.toLocaleString()} ({e.colorUsagePercent.toFixed(0)}%)
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {e.colorExcess > 0 ? (
                      <Badge variant="destructive" className="text-xs">
                        +{e.colorExcess.toLocaleString()} (€{e.colorExcessCost.toFixed(2)})
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="font-bold">
                    {(e.monoExcessCost + e.colorExcessCost) > 0 ? (
                      <span className="text-destructive">€{(e.monoExcessCost + e.colorExcessCost).toFixed(2)}</span>
                    ) : (
                      <span className="text-primary">€0,00</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
