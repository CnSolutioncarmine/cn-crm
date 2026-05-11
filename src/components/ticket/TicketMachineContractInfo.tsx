import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import {
  FileText, MapPin, Package, Printer, Monitor, Server, Cpu, Shield,
  Wifi, Router, HardDrive, Projector, ScanLine, Phone, Box
} from "lucide-react";
import type { MachineCategory } from "@/hooks/useMachines";
import { CopyableSerial } from "@/components/shared/CopyableSerial";

const categoryIcons: Record<string, React.ElementType> = {
  stampante: Printer,
  multifunzione: Printer,
  plotter: Printer,
  computer: Monitor,
  all_in_one: Monitor,
  notebook: Monitor,
  workstation: Cpu,
  server: Server,
  switch: Router,
  firewall: Shield,
  access_point: Wifi,
  router: Router,
  nas: HardDrive,
  monitor: Monitor,
  ups: Box,
  proiettore: Projector,
  scanner: ScanLine,
  fax: Phone,
  software: Box,
  accessorio: Box,
  altro: Box,
};

interface TicketMachineContractInfoProps {
  machineId: string | undefined;
  contractId: string | null | undefined;
  serialNumber?: string | null;
  installationAddress?: string | null;
  installationCity?: string | null;
  machineCategory?: string | null;
}

export function TicketMachineContractInfo({
  machineId,
  contractId,
  serialNumber,
  installationAddress,
  installationCity,
  machineCategory,
}: TicketMachineContractInfoProps) {
  // Fetch machine model info
  const { data: machineModel } = useQuery({
    queryKey: ["machine_model_info", machineId],
    queryFn: async () => {
      if (!machineId) return null;
      const { data } = await supabase
        .from("machines")
        .select("brand, model, model_id, category, machine_model:machine_models(brand, model, full_name)")
        .eq("id", machineId)
        .single();
      return data;
    },
    enabled: !!machineId,
  });

  // Fetch accessories/optionals (exclude removed)
  const { data: accessories } = useQuery({
    queryKey: ["machine_accessories_info", machineId],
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
  });

  // Fetch active contracts for this machine
  const { data: machineContracts } = useQuery({
    queryKey: ["machine_contracts_info", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data } = await supabase
        .from("contract_machines")
        .select(`
          contract_id,
          contracts:contracts!inner(id, contract_number, contract_type, status)
        `)
        .eq("machine_id", machineId)
        .is("end_date", null);

      return (data || [])
        .map((cm: any) => cm.contracts)
        .filter((c: any) => c && ["attivo", "bozza"].includes(c.status));
    },
    enabled: !!machineId,
  });

  // Fetch selected contract
  const { data: selectedContract } = useQuery({
    queryKey: ["ticket_selected_contract", contractId],
    queryFn: async () => {
      const { data } = await supabase
        .from("contracts")
        .select("id, contract_number, contract_type, status")
        .eq("id", contractId!)
        .single();
      return data;
    },
    enabled: !!contractId,
  });

  const location = [installationAddress, installationCity].filter(Boolean).join(", ");
  const modelName = machineModel?.machine_model?.full_name || 
    (machineModel ? `${machineModel.brand} ${machineModel.model}` : null);

  // Determine icon based on category
  const resolvedCategory = machineCategory || machineModel?.category || "stampante";
  const MachineIcon = categoryIcons[resolvedCategory] || Box;

  const hasInfo = serialNumber || location || modelName || 
    (machineContracts && machineContracts.length > 0) || selectedContract ||
    (accessories && accessories.length > 0);

  if (!hasInfo) return null;

  return (
    <div className="space-y-2 text-sm">
      {/* Model */}
      {modelName && (
        <div className="flex items-center gap-2">
          <MachineIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="font-medium">{modelName}</span>
        </div>
      )}

      {/* Serial number */}
      {serialNumber && (
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Matricola:</span>
          <CopyableSerial value={serialNumber} label="Matricola macchina" className="font-medium" />
        </div>
      )}

      {/* Location */}
      {location && (
        <div className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-muted-foreground">{location}</span>
        </div>
      )}

      {/* Accessories / Optionals */}
      {accessories && accessories.length > 0 && (
        <div className="border rounded-lg p-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            <Package className="h-3.5 w-3.5" />
            Optional ({accessories.length})
          </div>
          <div className="space-y-1">
            {accessories.map((acc: any) => (
              <div key={acc.id} className="flex items-center justify-between text-xs bg-muted/50 rounded px-2 py-1.5">
                <div className="flex flex-col">
                  <span className="font-medium">
                    {acc.description || acc.brand || acc.code || 'Optional'}
                  </span>
                  {acc.category && (
                    <span className="text-[10px] text-muted-foreground capitalize">{acc.category.replace(/_/g, ' ')}</span>
                  )}
                </div>
                {acc.serial_number && (
                  <span className="text-[11px] text-muted-foreground ml-2">
                    <CopyableSerial value={acc.serial_number} label="S/N optional" />
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active contracts */}
      {machineContracts && machineContracts.length > 0 && (
        <div className="flex items-start gap-2">
          <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
          <div className="flex flex-wrap gap-1.5">
            {machineContracts.map((c: any) => (
              <Badge
                key={c.id}
                variant={selectedContract?.id === c.id ? "default" : "outline"}
                className="text-[11px]"
              >
                {c.contract_number}
                <span className="ml-1 opacity-70 capitalize">
                  {c.contract_type?.replace(/_/g, " ")}
                </span>
                {selectedContract?.id === c.id && (
                  <span className="ml-1">✓</span>
                )}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Selected contract if not already in list */}
      {selectedContract &&
        (!machineContracts || !machineContracts.find((c: any) => c.id === selectedContract.id)) && (
          <div className="flex items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="text-muted-foreground">Contratto:</span>
            <Badge className="text-[11px]">
              {selectedContract.contract_number}
              <span className="ml-1 opacity-70 capitalize">
                {selectedContract.contract_type?.replace(/_/g, " ")}
              </span>
            </Badge>
          </div>
        )}
    </div>
  );
}
