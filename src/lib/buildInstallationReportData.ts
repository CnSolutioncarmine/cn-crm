import { supabase } from "@/integrations/supabase/client";
import type { InstallationReportData } from "./installationReportPdfGenerator";

/**
 * Costruisce i dati per il Verbale di Consegna a partire da un contract_id.
 * Riproduce la logica usata in ContrattoDettaglio per consentire al tecnico
 * di scaricare il verbale direttamente dalla scheda ticket.
 */
export async function buildInstallationReportDataByContractId(
  contractId: string
): Promise<InstallationReportData | null> {
  // 1) Contratto
  const { data: contract, error: contractError } = await supabase
    .from("contracts")
    .select("*")
    .eq("id", contractId)
    .maybeSingle();
  if (contractError || !contract) return null;

  // 2) Cliente
  const { data: fullClient } = await supabase
    .from("clients")
    .select(
      "id, company_name, legal_address, installation_address, vat_number, fiscal_code, customer_code"
    )
    .eq("id", contract.client_id)
    .maybeSingle();

  // 3) Macchina principale (se presente)
  let fullMachine: any = null;
  if ((contract as any).machine_id) {
    const { data: m } = await supabase
      .from("machines")
      .select(
        "id, brand, model, serial_number, machine_type, installation_address, installation_city"
      )
      .eq("id", (contract as any).machine_id)
      .maybeSingle();
    fullMachine = m;
  }

  // 4) Company info
  let companyInfo: InstallationReportData["companyInfo"] | undefined;
  if ((contract as any).company_id) {
    const { data: company } = await supabase
      .from("companies")
      .select("name, address, city, province, phone, email, logo_url")
      .eq("id", (contract as any).company_id)
      .maybeSingle();
    if (company) {
      companyInfo = {
        name: company.name || "CN SOLUTION S.R.L.",
        address: `${company.address || ""} - ${company.city || ""} (${
          company.province || ""
        })`.trim(),
        phone: company.phone ? `Tel. ${company.phone}` : "",
        email: company.email || "",
        logo_url: company.logo_url,
      };
    }
  }

  // 5) MIFs (fetch flat then hydrate machine to avoid deep type inference)
  const { data: cmsRaw } = await supabase
    .from("contract_machines")
    .select("id, machine_id, is_primary, location_address")
    .eq("contract_id", contractId);
  const contractMachinesFlat = (cmsRaw || []) as any[];

  const cmMachineIds = contractMachinesFlat
    .map((cm) => cm.machine_id)
    .filter(Boolean);
  let machinesById: Record<string, any> = {};
  if (cmMachineIds.length > 0) {
    const { data: ms } = await supabase
      .from("machines")
      .select(
        "id, brand, model, serial_number, machine_type, installation_address, installation_city"
      )
      .in("id", cmMachineIds);
    for (const m of ms || []) machinesById[m.id] = m;
  }
  const contractMachines = contractMachinesFlat.map((cm) => ({
    ...cm,
    machine: cm.machine_id ? machinesById[cm.machine_id] || null : null,
  }));

  // 6) Letture installazione per ogni macchina
  const machineIds = contractMachines
    .map((cm: any) => cm.machine_id)
    .filter(Boolean);
  let allInstallationReadings: any[] = [];
  if (machineIds.length > 0) {
    const { data: readings } = await (supabase as any)
      .from("meter_readings")
      .select("machine_id, counter_bw, counter_color, reading_date, is_installation")
      .in("machine_id", machineIds)
      .eq("is_installation", true);
    allInstallationReadings = readings || [];
  }

  // 7) Accessori per macchina
  const machinesWithExtras = await Promise.all(
    contractMachines.map(async (cm: any) => {
      const installationReading = allInstallationReadings.find(
        (r) => r.machine_id === cm.machine_id
      );
      const { data: accessories } = await supabase
        .from("machine_accessories")
        .select("code, description, category, serial_number")
        .eq("machine_id", cm.machine_id)
        .neq("status", "rimosso");
      return {
        id: cm.id,
        machine_id: cm.machine_id,
        is_primary: cm.is_primary,
        location_address: cm.location_address,
        machine: cm.machine
          ? {
              id: cm.machine.id,
              brand: cm.machine.brand,
              model: cm.machine.model,
              serial_number: cm.machine.serial_number,
              machine_type: cm.machine.machine_type,
              installation_address: cm.machine.installation_address,
              installation_city: cm.machine.installation_city,
            }
          : undefined,
        installationReading: installationReading
          ? {
              counter_bw: installationReading.counter_bw,
              counter_color: installationReading.counter_color,
              reading_date: installationReading.reading_date,
            }
          : null,
        accessories: accessories || [],
      };
    })
  );

  return {
    contract: {
      ...(contract as any),
      client: fullClient
        ? {
            id: fullClient.id,
            company_name: fullClient.company_name,
            legal_address: fullClient.legal_address,
            installation_address: fullClient.installation_address,
            vat_number: fullClient.vat_number,
            fiscal_code: fullClient.fiscal_code,
          }
        : null,
      machine: fullMachine || null,
    },
    contractMachines: machinesWithExtras as any,
    companyInfo,
  };
}