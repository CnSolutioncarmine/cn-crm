// PDF Template Types

export type PdfTemplateType = 
  | 'contract_rental'
  | 'contract_maintenance'
  | 'contract_cost_copy'
  | 'delivery_report'
  | 'signed_contract'
  | 'quote'
  | 'invoice'
  | 'custom';

export const PDF_TEMPLATE_TYPE_LABELS: Record<PdfTemplateType, string> = {
  contract_rental: 'Contratto Noleggio',
  contract_maintenance: 'Contratto Manutenzione',
  contract_cost_copy: 'Contratto Costo Copia',
  delivery_report: 'Verbale di Consegna',
  signed_contract: 'Contratto Firmato',
  quote: 'Preventivo',
  invoice: 'Fattura',
  custom: 'Personalizzato',
};

export type ModuleType = 'header' | 'section' | 'table' | 'text' | 'signature' | 'custom' | 'spacer' | 'image';

export interface PdfStyleConfig {
  primaryColor: string;
  secondaryColor: string;
  textColor: string;
  mutedColor: string;
  headerBgColor: string;
  borderColor: string;
  fontFamily: 'helvetica' | 'times' | 'courier';
  fontSize: {
    title: number;
    header: number;
    body: number;
    small: number;
  };
}

export interface PdfHeaderConfig {
  showLogo: boolean;
  showContractNumber: boolean;
  customText: string;
  logoPosition: 'left' | 'center' | 'right';
}

export interface PdfFooterConfig {
  showPageNumbers: boolean;
  showSignatureBox: boolean;
  customText: string;
  signatureBoxStyle: 'full' | 'compact' | 'minimal';
}

export interface PdfPageSettings {
  orientation: 'portrait' | 'landscape';
  format: 'a4' | 'a3' | 'letter';
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
}

export interface PdfTemplateElement {
  id: string;
  type: ModuleType;
  moduleId?: string; // Reference to pdf_template_modules
  label: string;
  config: Record<string, unknown>;
  position: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  order: number;
}

export interface PdfLayoutConfig {
  elements: PdfTemplateElement[];
  pageSettings: PdfPageSettings;
}

export interface PdfTemplate {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  template_type: PdfTemplateType;
  is_default: boolean;
  is_active: boolean;
  layout_config: PdfLayoutConfig;
  style_config: PdfStyleConfig;
  header_config: PdfHeaderConfig;
  footer_config: PdfFooterConfig;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PdfTemplateModule {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  module_type: ModuleType;
  config: Record<string, unknown>;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export interface PdfTemplateAssignment {
  id: string;
  company_id: string | null;
  template_id: string;
  template_type: PdfTemplateType;
  client_id: string | null;
  is_default: boolean;
  created_at: string;
}

// Default configurations
export const DEFAULT_STYLE_CONFIG: PdfStyleConfig = {
  primaryColor: '#2962FF',
  secondaryColor: '#1E40AF',
  textColor: '#1E1E1E',
  mutedColor: '#666666',
  headerBgColor: '#F5F5F5',
  borderColor: '#E5E5E5',
  fontFamily: 'helvetica',
  fontSize: {
    title: 14,
    header: 11,
    body: 9,
    small: 7,
  },
};

export const DEFAULT_PAGE_SETTINGS: PdfPageSettings = {
  orientation: 'portrait',
  format: 'a4',
  marginTop: 15,
  marginBottom: 50,
  marginLeft: 15,
  marginRight: 15,
};

export const DEFAULT_HEADER_CONFIG: PdfHeaderConfig = {
  showLogo: true,
  showContractNumber: true,
  customText: '',
  logoPosition: 'left',
};

export const DEFAULT_FOOTER_CONFIG: PdfFooterConfig = {
  showPageNumbers: true,
  showSignatureBox: true,
  customText: '',
  signatureBoxStyle: 'full',
};

export const MODULE_TYPE_ICONS: Record<ModuleType, string> = {
  header: 'Layout',
  section: 'FileText',
  table: 'Table',
  text: 'Type',
  signature: 'PenTool',
  custom: 'Settings',
  spacer: 'Minus',
  image: 'Image',
};

export const MODULE_TYPE_LABELS: Record<ModuleType, string> = {
  header: 'Intestazione',
  section: 'Sezione',
  table: 'Tabella',
  text: 'Testo',
  signature: 'Firma',
  custom: 'Personalizzato',
  spacer: 'Spaziatore',
  image: 'Immagine',
};
