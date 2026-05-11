import { supabase } from "@/integrations/supabase/client";
import type { CommissionPdfOptions } from "./commissionPdfGenerator";

/**
 * Loads commission_line_services, quote_included_services, and device types from DB,
 * then returns the service options needed by generateCommissionPdf.
 */
export async function loadCommissionServiceOptions(commissionId: string): Promise<Partial<CommissionPdfOptions>> {
  // Load line services for this commission
  const { data: lineServiceRows } = await supabase
    .from("commission_line_services")
    .select("line_index, service_id, included, is_gift")
    .eq("commission_id", commissionId)
    .eq("included", true);

  // Load warranty descriptions (always, even without line services)
  const { data: warranties } = await supabase
    .from("warranties")
    .select("name, description")
    .eq("is_active", true);

  const warrantyDescriptions: Record<string, string> = {};
  if (warranties) {
    for (const w of warranties) {
      if (w.description) {
        warrantyDescriptions[w.name] = w.description;
      }
    }
  }

  // Load commission lines to get device types
  const { data: commLines } = await supabase
    .from("sales_commission_lines")
    .select("line_number, model_id, manual_device_type")
    .eq("commission_id", commissionId)
    .order("line_number");

  // Build lineDeviceTypes map
  const lineDeviceTypes: Record<number, string | null> = {};
  if (commLines) {
    // Collect model IDs to resolve device_type
    const modelIds = commLines.filter(l => l.model_id).map(l => l.model_id!);
    let modelDeviceMap: Record<string, string> = {};
    if (modelIds.length > 0) {
      const { data: models } = await supabase
        .from("machine_models")
        .select("id, device_type")
        .in("id", modelIds);
      if (models) {
        modelDeviceMap = Object.fromEntries(models.map(m => [m.id, m.device_type || '']));
      }
    }
    commLines.forEach((l, idx) => {
      if (l.model_id && modelDeviceMap[l.model_id]) {
        lineDeviceTypes[idx] = modelDeviceMap[l.model_id];
      } else {
        lineDeviceTypes[idx] = l.manual_device_type || null;
      }
    });
  }

  if (!lineServiceRows || lineServiceRows.length === 0) {
    return { warrantyDescriptions, lineDeviceTypes };
  }

  // Collect unique service IDs
  const serviceIds = [...new Set(lineServiceRows.map(r => r.service_id))];

  // Load service definitions
  const { data: serviceDefs } = await supabase
    .from("quote_included_services")
    .select("id, name")
    .in("id", serviceIds);

  const serviceMap = new Map((serviceDefs || []).map(s => [s.id, s.name]));

  const lineServices: Record<number, string[]> = {};
  const resolvedServiceNames: Record<number, string[]> = {};
  const giftServices: Record<number, Record<string, boolean>> = {};

  for (const row of lineServiceRows) {
    if (!lineServices[row.line_index]) {
      lineServices[row.line_index] = [];
      resolvedServiceNames[row.line_index] = [];
      giftServices[row.line_index] = {};
    }
    lineServices[row.line_index].push(row.service_id);
    giftServices[row.line_index][row.service_id] = row.is_gift ?? false;
    const name = serviceMap.get(row.service_id);
    if (name) {
      resolvedServiceNames[row.line_index].push(row.is_gift ? `${name} (OMAGGIO)` : name);
    }
  }

  return {
    lineServices,
    serviceDefs: (serviceDefs || []).map(s => ({ id: s.id, name: s.name })),
    resolvedServiceNames,
    warrantyDescriptions,
    lineDeviceTypes,
  };
}
