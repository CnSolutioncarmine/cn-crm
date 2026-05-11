import * as XLSX from "xlsx";
import { format } from "date-fns";

export interface DeviceReadingRow {
  reading_at: string;
  counter_mono: number | null;
  counter_color: number | null;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  drum_black: number | null;
  drum_cyan: number | null;
  drum_magenta: number | null;
  drum_yellow: number | null;
  waste_toner: number | null;
  device_status: string | null;
}

export interface DeviceExportData {
  deviceLabel: string;
  serialNumber?: string | null;
  ipAddress?: string | null;
  customer?: string | null;
  readings: DeviceReadingRow[];
  deliveries?: Array<Record<string, any>>;
  alerts?: Array<Record<string, any>>;
}

export function exportDeviceToExcel(data: DeviceExportData) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Info
  const infoSheet = XLSX.utils.aoa_to_sheet([
    ["Dispositivo", data.deviceLabel],
    ["Serial Number", data.serialNumber || ""],
    ["IP", data.ipAddress || ""],
    ["Cliente", data.customer || ""],
    ["Esportato il", format(new Date(), "dd/MM/yyyy HH:mm")],
    [],
    ["Letture totali", data.readings.length],
    ["Consegne registrate", data.deliveries?.length ?? 0],
    ["Alert registrati", data.alerts?.length ?? 0],
  ]);
  infoSheet["!cols"] = [{ wch: 22 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, infoSheet, "Info");

  // Sheet 2: Readings
  const readingsRows = data.readings.map((r) => ({
    Data: format(new Date(r.reading_at), "dd/MM/yyyy HH:mm"),
    "Contatore Mono": r.counter_mono ?? "",
    "Contatore Colore": r.counter_color ?? "",
    "Toner K %": r.toner_black ?? "",
    "Toner C %": r.toner_cyan ?? "",
    "Toner M %": r.toner_magenta ?? "",
    "Toner Y %": r.toner_yellow ?? "",
    "Drum K %": r.drum_black ?? "",
    "Drum C %": r.drum_cyan ?? "",
    "Drum M %": r.drum_magenta ?? "",
    "Drum Y %": r.drum_yellow ?? "",
    "Vaschetta %": r.waste_toner ?? "",
    Stato: r.device_status ?? "",
  }));
  const readingsSheet = XLSX.utils.json_to_sheet(readingsRows);
  readingsSheet["!cols"] = [
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, readingsSheet, "Letture");

  // Sheet 3: Deliveries
  if (data.deliveries && data.deliveries.length > 0) {
    const delivRows = data.deliveries.map((d: any) => ({
      Data: d.created_at ? format(new Date(d.created_at), "dd/MM/yyyy") : "",
      Tipo: d.delivery_type ?? "",
      Materiale: d.supply_name || d.supply_type || "",
      Quantità: d.quantity ?? 1,
      Stato: d.status ?? "",
      Installato: d.toner_installed ? "Sì" : "No",
      Note: d.notes ?? "",
    }));
    const delivSheet = XLSX.utils.json_to_sheet(delivRows);
    delivSheet["!cols"] = [{ wch: 12 }, { wch: 12 }, { wch: 30 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, delivSheet, "Consegne");
  }

  // Sheet 4: Alerts
  if (data.alerts && data.alerts.length > 0) {
    const alertRows = data.alerts.map((a: any) => ({
      Data: a.created_at ? format(new Date(a.created_at), "dd/MM/yyyy HH:mm") : "",
      Tipo: a.alert_type ?? "",
      Severity: a.severity ?? "",
      Titolo: a.title ?? "",
      Messaggio: a.message ?? "",
      Risolto: a.resolved_at ? "Sì" : "No",
    }));
    const alertSheet = XLSX.utils.json_to_sheet(alertRows);
    alertSheet["!cols"] = [{ wch: 18 }, { wch: 16 }, { wch: 10 }, { wch: 30 }, { wch: 50 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, alertSheet, "Alert");
  }

  const fileName = `mif_${(data.serialNumber || data.deviceLabel)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .substring(0, 40)}_${format(new Date(), "yyyyMMdd_HHmm")}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
