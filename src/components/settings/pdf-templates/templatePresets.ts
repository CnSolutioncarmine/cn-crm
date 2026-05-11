import type { PdfTemplateElement, PdfStyleConfig, PdfPageSettings, PdfHeaderConfig, PdfFooterConfig } from "@/types/pdfTemplate";
import { DEFAULT_PAGE_SETTINGS, DEFAULT_HEADER_CONFIG, DEFAULT_FOOTER_CONFIG } from "@/types/pdfTemplate";

export interface TemplatePreset {
  id: string;
  name: string;
  description: string;
  templateType: 'quote' | 'contract_rental' | 'contract_maintenance' | 'delivery_report' | 'invoice' | 'custom';
  thumbnail: 'quote' | 'contract' | 'delivery' | 'invoice' | 'minimal';
  elements: PdfTemplateElement[];
  styleConfig: PdfStyleConfig;
  pageSettings: PdfPageSettings;
  headerConfig: PdfHeaderConfig;
  footerConfig: PdfFooterConfig;
}

// Preset: Preventivo Professionale
const QUOTE_PROFESSIONAL_STYLE: PdfStyleConfig = {
  primaryColor: '#0369a1',
  secondaryColor: '#0ea5e9',
  textColor: '#1e293b',
  mutedColor: '#64748b',
  headerBgColor: '#f0f9ff',
  borderColor: '#e2e8f0',
  fontFamily: 'helvetica',
  fontSize: { title: 14, header: 11, body: 9, small: 7 },
};

const QUOTE_PROFESSIONAL_ELEMENTS: PdfTemplateElement[] = [
  {
    id: 'el-quote-header',
    type: 'header',
    label: 'Intestazione Preventivo',
    config: {
      variant: 'quote_header',
      showLogo: true,
      content: `{{company.logo_url}}
{{company.name}}
{{company.address}}, {{company.postal_code}} {{company.city}} ({{company.province}})
P.IVA: {{company.vat_number}} | Tel: {{company.phone}}

PREVENTIVO N. {{preventivo_numero}}
Data: {{preventivo_data}} | Validità: 30 giorni`,
    },
    position: { x: 0, y: 0, width: 100, height: 25 },
    order: 0,
  },
  {
    id: 'el-quote-client',
    type: 'section',
    label: 'Destinatario',
    config: {
      variant: 'quote_client',
      title: 'DESTINATARIO',
      content: `Spett.le {{cliente_azienda}}
{{cliente_indirizzo}}
{{cliente_cap}} {{cliente_citta}} ({{cliente_provincia}})
P.IVA: {{cliente_piva}}
Att.ne: {{cliente_nome}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 15 },
    order: 1,
  },
  {
    id: 'el-quote-object',
    type: 'section',
    label: 'Oggetto',
    config: {
      variant: 'quote_object',
      title: 'OGGETTO PREVENTIVO',
      content: `{{preventivo_oggetto}}

Tipo intervento: {{preventivo_tipo_intervento}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 10 },
    order: 2,
  },
  {
    id: 'el-quote-machine',
    type: 'section',
    label: 'Apparecchiatura',
    config: {
      variant: 'quote_machine',
      title: 'APPARECCHIATURA',
      content: `Marca: {{macchina_marca}} | Modello: {{macchina_modello}}
Matricola: {{macchina_matricola}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 10 },
    order: 3,
  },
  {
    id: 'el-quote-costs',
    type: 'table',
    label: 'Dettaglio Costi',
    config: {
      variant: 'quote_costs',
      title: 'DETTAGLIO ECONOMICO',
      columns: [
        { key: 'description', label: 'Descrizione', width: 45 },
        { key: 'qty', label: 'Q.tà', width: 10, align: 'center' },
        { key: 'unit_price', label: 'Prezzo Unit.', width: 20, align: 'right' },
        { key: 'total', label: 'Totale', width: 25, align: 'right' },
      ],
    },
    position: { x: 0, y: 0, width: 100, height: 20 },
    order: 4,
  },
  {
    id: 'el-quote-totals',
    type: 'section',
    label: 'Riepilogo',
    config: {
      variant: 'quote_totals',
      title: 'RIEPILOGO',
      content: `Imponibile: € {{preventivo_imponibile}}
IVA 22%: € {{preventivo_iva}}
━━━━━━━━━━━━━━━━━━━━━━━━
TOTALE: € {{preventivo_totale}}`,
      highlight: true,
    },
    position: { x: 0, y: 0, width: 100, height: 12 },
    order: 5,
  },
  {
    id: 'el-quote-bank',
    type: 'section',
    label: 'Dati Bancari',
    config: {
      variant: 'quote_bank',
      title: 'MODALITÀ DI PAGAMENTO',
      content: `Bonifico bancario:
IBAN: {{azienda_iban}}
Causale: Preventivo N. {{preventivo_numero}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 10 },
    order: 6,
  },
  {
    id: 'el-quote-signature',
    type: 'signature',
    label: 'Accettazione',
    config: {
      variant: 'quote_acceptance',
      title: 'ACCETTAZIONE PREVENTIVO',
      subtitle: 'Con la presente si accetta il preventivo sopra riportato',
      fields: ['signature', 'date'],
      labels: ['Firma per accettazione', 'Data'],
      layout: 'horizontal',
    },
    position: { x: 0, y: 0, width: 100, height: 15 },
    order: 7,
  },
];

// Preset: Contratto Noleggio
const CONTRACT_STYLE: PdfStyleConfig = {
  primaryColor: '#1e40af',
  secondaryColor: '#3b82f6',
  textColor: '#1e1e1e',
  mutedColor: '#666666',
  headerBgColor: '#eff6ff',
  borderColor: '#dbeafe',
  fontFamily: 'helvetica',
  fontSize: { title: 14, header: 11, body: 9, small: 7 },
};

const CONTRACT_ELEMENTS: PdfTemplateElement[] = [
  {
    id: 'el-contract-header',
    type: 'header',
    label: 'Intestazione Contratto',
    config: {
      variant: 'contract_header',
      showLogo: true,
      showContractNumber: true,
      content: `{{company.logo_url}}
{{company.name}}
{{company.address}}, {{company.postal_code}} {{company.city}}
P.IVA: {{company.vat_number}}

CONTRATTO DI NOLEGGIO N. {{contract.contract_number}}
Data: {{today}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 25 },
    order: 0,
  },
  {
    id: 'el-contract-client',
    type: 'section',
    label: 'Dati Cliente',
    config: {
      variant: 'client_data',
      title: 'DATI DEL CLIENTE',
      content: `Ragione Sociale: {{client.company_name}}
Sede Legale: {{client.legal_address}}
P.IVA: {{client.vat_number}} | C.F.: {{client.fiscal_code}}
PEC: {{client.pec}} | SDI: {{client.sdi}}

Rappresentante Legale: {{client.representative1_name}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 18 },
    order: 1,
  },
  {
    id: 'el-contract-machines',
    type: 'table',
    label: 'Elenco Macchine',
    config: {
      variant: 'machines_table',
      title: 'APPARECCHIATURE IN NOLEGGIO',
      columns: [
        { key: 'brand', label: 'Marca', width: 15 },
        { key: 'model', label: 'Modello', width: 30 },
        { key: 'serial', label: 'Matricola', width: 25 },
        { key: 'mono', label: 'Cont. B/N', width: 15, align: 'right' },
        { key: 'color', label: 'Cont. Colore', width: 15, align: 'right' },
      ],
      dataSource: 'machines_list',
    },
    position: { x: 0, y: 0, width: 100, height: 20 },
    order: 2,
  },
  {
    id: 'el-contract-fees',
    type: 'section',
    label: 'Condizioni Economiche',
    config: {
      variant: 'fees_section',
      title: 'CONDIZIONI ECONOMICHE',
      content: `Durata: {{contract.duration_months}} mesi
Canone Mensile: € {{contract.monthly_fee}}
Fatturazione: {{contract.billing_frequency}}

COSTO COPIA
B/N incluse: {{contract.mono_included}}/mese @ € {{contract.mono_price}} eccedenza
Colore incluse: {{contract.color_included}}/mese @ € {{contract.color_price}} eccedenza`,
    },
    position: { x: 0, y: 0, width: 100, height: 18 },
    order: 3,
  },
  {
    id: 'el-contract-clauses',
    type: 'text',
    label: 'Clausole Generali',
    config: {
      variant: 'general_clauses',
      title: 'CONDIZIONI GENERALI DI CONTRATTO',
      content: `1. OGGETTO - Il presente contratto ha per oggetto il noleggio delle apparecchiature sopra indicate.

2. DURATA - Il contratto decorre dalla data di installazione per la durata indicata.

3. CANONI - Il Cliente si impegna al pagamento dei canoni alle scadenze pattuite.

4. ASSISTENZA - È inclusa assistenza tecnica illimitata e fornitura consumabili (esclusa carta).`,
    },
    position: { x: 0, y: 0, width: 100, height: 25 },
    order: 4,
  },
  {
    id: 'el-contract-signature',
    type: 'signature',
    label: 'Firma Cliente',
    config: {
      variant: 'simple',
      title: 'FIRMA E TIMBRO DEL CLIENTE',
      subtitle: 'Per accettazione delle condizioni contrattuali',
      fields: ['signature', 'date', 'stamp'],
      layout: 'horizontal',
    },
    position: { x: 0, y: 0, width: 100, height: 18 },
    order: 5,
  },
];

// Preset: Verbale Consegna
const DELIVERY_STYLE: PdfStyleConfig = {
  primaryColor: '#059669',
  secondaryColor: '#10b981',
  textColor: '#1e1e1e',
  mutedColor: '#666666',
  headerBgColor: '#ecfdf5',
  borderColor: '#a7f3d0',
  fontFamily: 'helvetica',
  fontSize: { title: 14, header: 11, body: 9, small: 7 },
};

const DELIVERY_ELEMENTS: PdfTemplateElement[] = [
  {
    id: 'el-delivery-header',
    type: 'header',
    label: 'Intestazione Verbale',
    config: {
      variant: 'delivery_header',
      showLogo: true,
      content: `{{company.logo_url}}
{{company.name}}

VERBALE DI CONSEGNA
Data: {{delivery.date}}
Tecnico: {{delivery.technician}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 20 },
    order: 0,
  },
  {
    id: 'el-delivery-client',
    type: 'section',
    label: 'Cliente',
    config: {
      variant: 'client_compact',
      title: 'CLIENTE',
      content: `{{client.company_name}}
{{client.legal_address}}
Referente: {{client.admin_contact_name}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 12 },
    order: 1,
  },
  {
    id: 'el-delivery-machine',
    type: 'section',
    label: 'Apparecchiatura',
    config: {
      variant: 'delivery_machine',
      title: 'APPARECCHIATURA CONSEGNATA',
      content: `Marca: {{machine.brand}}
Modello: {{machine.model}}
Matricola: {{machine.serial_number}}

Indirizzo Installazione: {{machine.installation_address}}

CONTATORI ALLA CONSEGNA
Contatore B/N: {{delivery.initial_mono}}
Contatore Colore: {{delivery.initial_color}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 22 },
    order: 2,
  },
  {
    id: 'el-delivery-notes',
    type: 'text',
    label: 'Note',
    config: {
      variant: 'notes',
      title: 'NOTE INSTALLAZIONE',
      content: `{{delivery.notes}}`,
    },
    position: { x: 0, y: 0, width: 100, height: 12 },
    order: 3,
  },
  {
    id: 'el-delivery-signature',
    type: 'signature',
    label: 'Firme',
    config: {
      variant: 'delivery',
      title: 'FIRME PER ACCETTAZIONE',
      fields: ['technician_signature', 'customer_signature'],
      labels: ['Firma Tecnico', 'Firma Cliente'],
      showDate: true,
      layout: 'horizontal',
    },
    position: { x: 0, y: 0, width: 100, height: 18 },
    order: 4,
  },
];

// Preset: Template Vuoto Minimal
const MINIMAL_STYLE: PdfStyleConfig = {
  primaryColor: '#374151',
  secondaryColor: '#6b7280',
  textColor: '#111827',
  mutedColor: '#9ca3af',
  headerBgColor: '#f9fafb',
  borderColor: '#e5e7eb',
  fontFamily: 'helvetica',
  fontSize: { title: 14, header: 11, body: 9, small: 7 },
};

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'preset-quote-professional',
    name: 'Preventivo Professionale',
    description: 'Template completo per preventivi ticket con tutti i campi necessari',
    templateType: 'quote',
    thumbnail: 'quote',
    elements: QUOTE_PROFESSIONAL_ELEMENTS,
    styleConfig: QUOTE_PROFESSIONAL_STYLE,
    pageSettings: DEFAULT_PAGE_SETTINGS,
    headerConfig: { ...DEFAULT_HEADER_CONFIG, showLogo: true },
    footerConfig: { ...DEFAULT_FOOTER_CONFIG, showPageNumbers: true },
  },
  {
    id: 'preset-contract-rental',
    name: 'Contratto Noleggio',
    description: 'Template standard per contratti di noleggio apparecchiature',
    templateType: 'contract_rental',
    thumbnail: 'contract',
    elements: CONTRACT_ELEMENTS,
    styleConfig: CONTRACT_STYLE,
    pageSettings: DEFAULT_PAGE_SETTINGS,
    headerConfig: { ...DEFAULT_HEADER_CONFIG, showLogo: true, showContractNumber: true },
    footerConfig: { ...DEFAULT_FOOTER_CONFIG, showPageNumbers: true, showSignatureBox: true },
  },
  {
    id: 'preset-delivery-report',
    name: 'Verbale Consegna',
    description: 'Verbale di consegna macchina con contatori iniziali',
    templateType: 'delivery_report',
    thumbnail: 'delivery',
    elements: DELIVERY_ELEMENTS,
    styleConfig: DELIVERY_STYLE,
    pageSettings: DEFAULT_PAGE_SETTINGS,
    headerConfig: { ...DEFAULT_HEADER_CONFIG, showLogo: true },
    footerConfig: { ...DEFAULT_FOOTER_CONFIG, showSignatureBox: true },
  },
  {
    id: 'preset-blank',
    name: 'Template Vuoto',
    description: 'Inizia da zero con un template pulito e minimale',
    templateType: 'custom',
    thumbnail: 'minimal',
    elements: [],
    styleConfig: MINIMAL_STYLE,
    pageSettings: DEFAULT_PAGE_SETTINGS,
    headerConfig: DEFAULT_HEADER_CONFIG,
    footerConfig: DEFAULT_FOOTER_CONFIG,
  },
];

export function getPresetById(id: string): TemplatePreset | undefined {
  return TEMPLATE_PRESETS.find(p => p.id === id);
}
