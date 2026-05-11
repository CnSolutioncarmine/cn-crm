// Mappa dei nomi leggibili per le categorie prodotto
// Usata sia nel frontend che nelle edge functions

export const PRODUCT_CATEGORY_LABELS: Record<string, { label: string; icon?: string }> = {
  stampante: { label: "Stampanti", icon: "Printer" },
  computer: { label: "Informatica", icon: "Monitor" },
  server_networking: { label: "Server & Networking", icon: "Server" },
  cancelleria: { label: "Cancelleria", icon: "Paperclip" },
  software: { label: "Software", icon: "FileCode" },
  arredamento: { label: "Arredamento", icon: "Armchair" },
  carta: { label: "Carta", icon: "FileText" },
  distruggi_documenti: { label: "Distruggi Documenti", icon: "Trash2" },
  espositori: { label: "Espositori", icon: "Layout" },
  igiene_pulizia: { label: "Igiene e Pulizia", icon: "Droplet" },
  imballaggio: { label: "Imballaggio", icon: "Package" },
  macchine_ufficio: { label: "Macchine per Ufficio", icon: "Cpu" },
  organizzazione: { label: "Organizzazione", icon: "Grid3x3" },
  protezione_sicurezza: { label: "Protezione e Sicurezza", icon: "Shield" },
  registro_modulistica: { label: "Registro e Modulistica", icon: "BookOpen" },
  scrittura: { label: "Scrittura", icon: "PenTool" },
  sistemi_archiviazione: { label: "Sistemi di Archiviazione", icon: "FolderOpen" },
  tecnologia: { label: "Tecnologia", icon: "Smartphone" },
  toner_cartucce: { label: "Toner e Cartucce", icon: "Droplets" },
  etichette: { label: "Etichette", icon: "Tag" },
  arredamento_complementi: { label: "Arredamento e Complementi", icon: "Armchair" },
  disegno_didattica: { label: "Disegno e Didattica", icon: "Palette" },
  servizi_generali: { label: "Servizi Generali", icon: "Wrench" },
  archivio: { label: "Archivio", icon: "Archive" },
  blocchi_quaderni: { label: "Blocchi e Quaderni", icon: "BookOpen" },
  spedizione: { label: "Spedizione", icon: "Truck" },
  comunicazione_visiva: { label: "Comunicazione Visiva", icon: "Presentation" },
  promotional: { label: "Articoli Promozionali", icon: "Gift" },
};

// Macro-gruppi con sottocategorie per il selettore a cascata
export interface CategoryGroup {
  label: string;
  icon?: string;
  categories: string[];
}

export const CATEGORY_GROUPS: Record<string, CategoryGroup> = {
  tecnologia_stampa: {
    label: "Tecnologia & Stampa",
    icon: "Printer",
    categories: ["stampante", "computer", "server_networking", "tecnologia", "toner_cartucce", "macchine_ufficio"],
  },
  cancelleria_scrittura: {
    label: "Cancelleria & Scrittura",
    icon: "PenTool",
    categories: ["cancelleria", "scrittura", "etichette", "blocchi_quaderni", "disegno_didattica"],
  },
  carta_imballaggio: {
    label: "Carta & Imballaggio",
    icon: "FileText",
    categories: ["carta", "imballaggio", "spedizione"],
  },
  archiviazione_ufficio: {
    label: "Archiviazione & Ufficio",
    icon: "FolderOpen",
    categories: ["sistemi_archiviazione", "archivio", "organizzazione", "registro_modulistica", "espositori", "comunicazione_visiva"],
  },
  arredamento_sicurezza: {
    label: "Arredamento & Sicurezza",
    icon: "Armchair",
    categories: ["arredamento", "arredamento_complementi", "protezione_sicurezza", "igiene_pulizia", "distruggi_documenti"],
  },
  software_servizi: {
    label: "Software & Servizi",
    icon: "FileCode",
    categories: ["software", "servizi_generali", "promotional"],
  },
};

export function getCategoryGroup(categoryValue: string): string | null {
  for (const [groupKey, group] of Object.entries(CATEGORY_GROUPS)) {
    if (group.categories.includes(categoryValue)) return groupKey;
  }
  return null;
}

export function getCategoryLabel(categoryId: string): string {
  return PRODUCT_CATEGORY_LABELS[categoryId]?.label || formatCategoryFallback(categoryId);
}

function formatCategoryFallback(category: string): string {
  return category
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function getCategoryOptions() {
  return Object.entries(PRODUCT_CATEGORY_LABELS).map(([value, { label, icon }]) => ({
    value,
    label,
    icon,
  }));
}
