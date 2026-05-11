import { 
  Printer, Monitor, Network, Server, Laptop, 
  MonitorSmartphone, Shield, Router, HardDrive, 
  Projector, Battery, ScanLine, Phone,
  type LucideIcon 
} from "lucide-react";

// =====================================================
// DEVICE TYPES (macro grouping)
// =====================================================

export type DeviceType = "printing" | "computing" | "networking" | "other";

export const DEVICE_TYPES: { value: DeviceType | "all"; label: string; icon?: LucideIcon }[] = [
  { value: "all", label: "Tutti i tipi" },
  { value: "printing", label: "Printing", icon: Printer },
  { value: "computing", label: "Computing", icon: Monitor },
  { value: "networking", label: "Networking", icon: Network },
  { value: "other", label: "Altro", icon: HardDrive },
];

// =====================================================
// CATEGORIES grouped by device type
// =====================================================

export interface CategoryDef {
  value: string;
  label: string;
  deviceType: DeviceType;
  icon: LucideIcon;
}

export const ALL_CATEGORIES: CategoryDef[] = [
  // Printing
  { value: "stampante", label: "Stampante", deviceType: "printing", icon: Printer },
  { value: "multifunzione", label: "Multifunzione", deviceType: "printing", icon: Printer },
  { value: "plotter", label: "Plotter", deviceType: "printing", icon: Printer },
  { value: "scanner", label: "Scanner", deviceType: "printing", icon: ScanLine },
  { value: "fax", label: "Fax", deviceType: "printing", icon: Phone },
  // Computing
  { value: "computer", label: "Computer", deviceType: "computing", icon: Monitor },
  { value: "all_in_one", label: "All-in-One", deviceType: "computing", icon: MonitorSmartphone },
  { value: "server", label: "Server", deviceType: "computing", icon: Server },
  { value: "notebook", label: "Notebook", deviceType: "computing", icon: Laptop },
  { value: "workstation", label: "Workstation", deviceType: "computing", icon: Monitor },
  // Networking
  { value: "switch", label: "Switch", deviceType: "networking", icon: Network },
  { value: "firewall", label: "Firewall", deviceType: "networking", icon: Shield },
  { value: "access_point", label: "Access Point", deviceType: "networking", icon: Router },
  { value: "router", label: "Router", deviceType: "networking", icon: Router },
  { value: "nas", label: "NAS", deviceType: "networking", icon: HardDrive },
  // Other
  { value: "monitor", label: "Monitor", deviceType: "other", icon: Monitor },
  { value: "ups", label: "UPS", deviceType: "other", icon: Battery },
  { value: "proiettore", label: "Proiettore", deviceType: "other", icon: Projector },
  { value: "altro", label: "Altro", deviceType: "other", icon: HardDrive },
];

export function getCategoriesByDeviceType(deviceType: DeviceType | "all"): CategoryDef[] {
  if (deviceType === "all") return ALL_CATEGORIES;
  return ALL_CATEGORIES.filter(c => c.deviceType === deviceType);
}

export function getDeviceTypeForCategory(category: string): DeviceType {
  return ALL_CATEGORIES.find(c => c.value === category)?.deviceType || "other";
}

export function getCategoryLabel(category: string): string {
  return ALL_CATEGORIES.find(c => c.value === category)?.label || category;
}

export function getCategoryIcon(category: string): LucideIcon {
  return ALL_CATEGORIES.find(c => c.value === category)?.icon || HardDrive;
}

// =====================================================
// CATEGORY COLORS
// =====================================================

export const CATEGORY_COLORS: Record<string, string> = {
  // Printing
  stampante: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  multifunzione: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  plotter: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  scanner: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300",
  fax: "bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-300",
  // Computing
  computer: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
  all_in_one: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300",
  server: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  notebook: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  workstation: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
  // Networking
  switch: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  firewall: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
  access_point: "bg-lime-100 text-lime-800 dark:bg-lime-900/40 dark:text-lime-300",
  router: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  nas: "bg-stone-100 text-stone-800 dark:bg-stone-900/40 dark:text-stone-300",
  // Other
  monitor: "bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-300",
  ups: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
  proiettore: "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/40 dark:text-fuchsia-300",
  altro: "bg-slate-100 text-slate-800 dark:bg-slate-900/40 dark:text-slate-300",
};

// =====================================================
// PRINTING-SPECIFIC OPTIONS
// =====================================================

export const TECHNOLOGIES = [
  { value: "laser", label: "Laser" },
  { value: "inkjet", label: "Inkjet" },
  { value: "led", label: "LED" },
  { value: "thermal", label: "Termica" },
];

export const FORMATS = [
  { value: "A4", label: "A4" },
  { value: "A3", label: "A3" },
  { value: "A3+", label: "A3+" },
  { value: "wide", label: "Grande formato" },
];

// =====================================================
// HELPER: Is printing device?
// =====================================================

export function isPrintingCategory(category: string | null | undefined): boolean {
  return getDeviceTypeForCategory(category || "") === "printing";
}

// =====================================================
// ACCESSORY CATEGORIES
// =====================================================

export type AccessoryCategoryGroup = "printing" | "computing" | "networking" | "software" | "generic";

export interface AccessoryCategoryDef {
  value: string;
  label: string;
  group: AccessoryCategoryGroup;
}

export const ACCESSORY_CATEGORY_GROUPS: { value: AccessoryCategoryGroup; label: string }[] = [
  { value: "printing", label: "Printing" },
  { value: "computing", label: "Computing" },
  { value: "networking", label: "Networking" },
  { value: "software", label: "Software" },
  { value: "generic", label: "Generico" },
];

export const ACCESSORY_CATEGORIES: AccessoryCategoryDef[] = [
  // Printing
  { value: "tray", label: "Cassetto", group: "printing" },
  { value: "finisher", label: "Finitura", group: "printing" },
  { value: "cabinet", label: "Mobile", group: "printing" },
  // Computing
  { value: "ram", label: "RAM", group: "computing" },
  { value: "storage", label: "Storage/SSD", group: "computing" },
  { value: "gpu", label: "Scheda Grafica", group: "computing" },
  { value: "psu", label: "Alimentatore", group: "computing" },
  // Networking
  { value: "network", label: "Modulo di Rete", group: "networking" },
  { value: "sfp", label: "Modulo SFP", group: "networking" },
  { value: "license", label: "Licenza HW", group: "networking" },
  // Software
  { value: "antivirus", label: "Antivirus", group: "software" },
  { value: "office_suite", label: "Office Suite", group: "software" },
  { value: "pdf_graphics", label: "PDF/Grafica", group: "software" },
  { value: "os", label: "Sistema Operativo", group: "software" },
  { value: "gestionale", label: "Gestionale", group: "software" },
  { value: "software_other", label: "Altro Software", group: "software" },
  // Generic
  { value: "battery", label: "Batteria", group: "generic" },
  { value: "warranty", label: "Garanzia", group: "generic" },
  { value: "cable", label: "Cavo", group: "generic" },
  { value: "other", label: "Altro", group: "generic" },
];

export function getAccessoryCategoryLabel(category: string): string {
  return ACCESSORY_CATEGORIES.find(c => c.value === category)?.label || category;
}

export function getAccessoryCategoriesByGroup(group: AccessoryCategoryGroup): AccessoryCategoryDef[] {
  return ACCESSORY_CATEGORIES.filter(c => c.group === group);
}

export const ACCESSORY_CATEGORY_COLORS: Record<string, string> = {
  // Printing
  tray: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  finisher: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  cabinet: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  // Computing
  ram: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
  storage: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300",
  gpu: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
  psu: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  // Networking
  network: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  sfp: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  license: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
  // Software
  antivirus: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
  office_suite: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  pdf_graphics: "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/40 dark:text-fuchsia-300",
  os: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300",
  gestionale: "bg-lime-100 text-lime-800 dark:bg-lime-900/40 dark:text-lime-300",
  software_other: "bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-300",
  // Generic
  battery: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
  warranty: "bg-stone-100 text-stone-800 dark:bg-stone-900/40 dark:text-stone-300",
  cable: "bg-slate-100 text-slate-800 dark:bg-slate-900/40 dark:text-slate-300",
  other: "bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-300",
};

// =====================================================
// SPEC TEMPLATES per categoria modello
// =====================================================

export interface SpecGroupDef {
  group: string;
  specs: string[];
}

export interface SpecTemplateDef {
  categories: string[];
  groups: SpecGroupDef[];
}

export const SPEC_TEMPLATES: SpecTemplateDef[] = [
  {
    categories: ["computer", "all_in_one", "notebook", "workstation"],
    groups: [
      { group: "Display", specs: ["Pollici", "Tipo pannello", "Risoluzione", "Luminosità", "Contrasto", "Angolo di visione", "Touch", "Rotazione/Regolazione"] },
      { group: "Processore", specs: ["Modello CPU", "Caratteristiche CPU", "Cache"] },
      { group: "Memoria", specs: ["Slot memoria", "RAM installata", "RAM massima"] },
      { group: "Storage", specs: ["Controller integrato", "Disco principale", "Disco secondario"] },
      { group: "Interfacce", specs: ["USB", "Video out", "Audio", "Cardreader", "Porte laterali"] },
      { group: "Connettività", specs: ["WiFi", "Bluetooth", "LAN"] },
      { group: "Multimedia", specs: ["Speaker", "Webcam", "Microfono"] },
      { group: "Input", specs: ["Tastiera", "Mouse", "Touchpad"] },
      { group: "Sicurezza", specs: ["Kensington", "TPM", "Lettore impronte"] },
      { group: "Dimensioni", specs: ["Dimensioni (LxAxP)", "Peso", "VESA", "Alimentatore"] },
      { group: "Sistema", specs: ["Sistema Operativo", "Garanzia"] },
    ],
  },
  {
    categories: ["server"],
    groups: [
      { group: "Processore", specs: ["Modello CPU", "N° processori", "Core/Thread", "Frequenza"] },
      { group: "Memoria", specs: ["Tipo RAM", "Slot memoria", "RAM installata", "RAM massima"] },
      { group: "Storage", specs: ["Controller RAID", "Bay dischi", "Dischi installati"] },
      { group: "Rete", specs: ["Porte LAN", "iLO/IPMI", "Fibra"] },
      { group: "Alimentazione", specs: ["Alimentatori", "Watt", "Ridondanza"] },
      { group: "Chassis", specs: ["Form factor", "Rack unit", "Dimensioni", "Peso"] },
      { group: "Sistema", specs: ["Sistema Operativo", "Garanzia"] },
    ],
  },
  {
    categories: ["stampante", "multifunzione", "plotter"],
    groups: [
      { group: "Stampa", specs: ["Tecnologia", "Velocità B/N (ppm)", "Velocità Colore (ppm)", "Risoluzione", "Fronte/retro", "Formato max"] },
      { group: "Scanner", specs: ["Tipo scanner", "Risoluzione scanner", "ADF capacità", "Velocità scansione"] },
      { group: "Cassetti", specs: ["Cassetto 1", "Cassetto 2", "Bypass", "Capacità totale"] },
      { group: "Connettività", specs: ["USB", "LAN", "WiFi", "NFC"] },
      { group: "Consumabili", specs: ["Yield Toner B/N (pagine)", "Yield Toner Colore (pagine)", "Yield Drum B/N", "Yield Drum Colore", "Coverage di riferimento (%)"] },
      { group: "Dimensioni", specs: ["Dimensioni (LxAxP)", "Peso", "Alimentazione"] },
    ],
  },
  {
    categories: ["switch", "firewall", "router", "access_point"],
    groups: [
      { group: "Porte", specs: ["Porte Ethernet", "Porte SFP", "Porte SFP+", "Porte console", "PoE"] },
      { group: "Prestazioni", specs: ["Throughput", "Capacità switching", "Tabella MAC"] },
      { group: "Protocolli", specs: ["Layer", "VLAN", "Routing", "QoS"] },
      { group: "Alimentazione", specs: ["Alimentatore", "Watt", "PoE budget"] },
      { group: "Dimensioni", specs: ["Form factor", "Rack mount", "Dimensioni", "Peso"] },
    ],
  },
  {
    categories: ["monitor"],
    groups: [
      { group: "Display", specs: ["Pollici", "Tipo pannello", "Risoluzione", "Aspect ratio", "Luminosità", "Contrasto", "Refresh rate", "Tempo risposta"] },
      { group: "Interfacce", specs: ["HDMI", "DisplayPort", "USB-C", "VGA", "Hub USB"] },
      { group: "Ergonomia", specs: ["Regolazione altezza", "Pivot", "Tilt", "Swivel", "VESA"] },
      { group: "Dimensioni", specs: ["Dimensioni (LxAxP)", "Peso", "Alimentazione"] },
    ],
  },
  {
    categories: ["nas"],
    groups: [
      { group: "Processore", specs: ["Modello CPU", "Frequenza"] },
      { group: "Memoria", specs: ["RAM installata", "RAM massima"] },
      { group: "Storage", specs: ["Bay dischi", "Tipo dischi supportati", "RAID supportati", "Capacità massima"] },
      { group: "Rete", specs: ["Porte LAN", "Velocità LAN"] },
      { group: "Dimensioni", specs: ["Dimensioni (LxAxP)", "Peso", "Alimentazione"] },
    ],
  },
];
