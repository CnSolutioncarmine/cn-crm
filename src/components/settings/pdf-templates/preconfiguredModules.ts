import type { PdfTemplateModule, ModuleType } from "@/types/pdfTemplate";

export interface PreconfiguredModuleDefinition {
  id: string;
  name: string;
  description: string;
  module_type: ModuleType;
  category: 'contract' | 'delivery' | 'invoice' | 'quote' | 'general';
  config: Record<string, unknown>;
}

// Moduli preconfigurati per contratti con variabili CRM già mappate
export const PRECONFIGURED_MODULES: PreconfiguredModuleDefinition[] = [
  // ============== INTESTAZIONE CONTRATTO ==============
  {
    id: "preconfig-contract-header",
    name: "Intestazione Contratto",
    description: "Header con logo, dati azienda e numero contratto",
    module_type: "header",
    category: "contract",
    config: {
      variant: "contract_header",
      showLogo: true,
      showContractNumber: true,
      content: `
{{company.logo_url}}
{{company.name}}
{{company.address}}, {{company.postal_code}} {{company.city}} ({{company.province}})
P.IVA: {{company.vat_number}} | Tel: {{company.phone}}
Email: {{company.email}} | PEC: {{company.pec}}

CONTRATTO N. {{contract.contract_number}}
Data: {{today}}
      `.trim(),
    },
  },

  // ============== DATI CLIENTE CON RAPPRESENTANTE ==============
  {
    id: "preconfig-client-data",
    name: "Dati Cliente Completi",
    description: "Ragione sociale, P.IVA, sede e rappresentante legale",
    module_type: "section",
    category: "contract",
    config: {
      variant: "client_data",
      title: "DATI DEL CLIENTE",
      content: `
Ragione Sociale: {{client.company_name}}
Sede Legale: {{client.legal_address}}
Partita IVA: {{client.vat_number}}
Codice Fiscale: {{client.fiscal_code}}
PEC: {{client.pec}}
Codice SDI: {{client.sdi}}

Rappresentante Legale: {{client.representative1_name}}
Ruolo: {{client.representative1_role}}
Codice Fiscale: {{client.representative1_fiscal_code}}
      `.trim(),
    },
  },

  // ============== DATI CLIENTE COMPATTO ==============
  {
    id: "preconfig-client-compact",
    name: "Dati Cliente Compatto",
    description: "Versione compatta con solo dati essenziali",
    module_type: "section",
    category: "contract",
    config: {
      variant: "client_compact",
      title: "CLIENTE",
      content: `
{{client.company_name}}
{{client.legal_address}}
P.IVA: {{client.vat_number}} | CF: {{client.fiscal_code}}
PEC: {{client.pec}} | SDI: {{client.sdi}}
      `.trim(),
    },
  },

  // ============== TABELLA MACCHINE ==============
  {
    id: "preconfig-machines-table",
    name: "Tabella Macchine con Letture",
    description: "Elenco macchine con marca, modello, matricola e contatori",
    module_type: "table",
    category: "contract",
    config: {
      variant: "machines_table",
      title: "ELENCO APPARECCHIATURE",
      columns: [
        { key: "brand", label: "Marca", width: 15 },
        { key: "model", label: "Modello", width: 25 },
        { key: "serial", label: "Matricola", width: 20 },
        { key: "mono", label: "Cont. B/N", width: 15, align: "right" },
        { key: "color", label: "Cont. Colore", width: 15, align: "right" },
        { key: "primary", label: "", width: 10, align: "center" },
      ],
      dataSource: "machines_list",
      showHeader: true,
      showBorders: true,
      stripedRows: true,
    },
  },

  // ============== SEZIONE CANONI ==============
  {
    id: "preconfig-fees-section",
    name: "Canoni e Fatturazione",
    description: "Dettaglio canoni, frequenza e condizioni pagamento",
    module_type: "section",
    category: "contract",
    config: {
      variant: "fees_section",
      title: "CONDIZIONI ECONOMICHE",
      content: `
Durata Contratto: {{contract.duration_months}} mesi
Data Inizio: {{contract.start_date}}
Data Fine: {{contract.end_date}}

CANONE
Canone Mensile: {{contract.monthly_fee}}
Frequenza Fatturazione: {{contract.billing_frequency}}
Modalità Pagamento: {{contract.payment_method}}

COSTO COPIA
Copie B/N Incluse: {{contract.mono_included}}/mese
Copie Colore Incluse: {{contract.color_included}}/mese
Prezzo Copia B/N Eccedente: {{contract.mono_price}}
Prezzo Copia Colore Eccedente: {{contract.color_price}}
      `.trim(),
    },
  },

  // ============== TABELLA COSTI COPIA ==============
  {
    id: "preconfig-copy-costs-table",
    name: "Tabella Costi Copia",
    description: "Tabella con dettaglio scaglioni costo copia",
    module_type: "table",
    category: "contract",
    config: {
      variant: "copy_costs",
      title: "PIANO COSTO COPIA",
      columns: [
        { key: "type", label: "Tipo", width: 20 },
        { key: "included", label: "Incluse/Mese", width: 25, align: "right" },
        { key: "price", label: "Prezzo Eccedenza", width: 25, align: "right" },
        { key: "threshold", label: "Soglia", width: 30, align: "right" },
      ],
      staticData: [
        { type: "B/N", included: "{{contract.mono_included}}", price: "{{contract.mono_price}}", threshold: "-" },
        { type: "Colore", included: "{{contract.color_included}}", price: "{{contract.color_price}}", threshold: "-" },
      ],
    },
  },

  // ============== CLAUSOLE GENERALI ==============
  {
    id: "preconfig-general-clauses",
    name: "Clausole Generali",
    description: "Sezione per clausole contrattuali generali",
    module_type: "text",
    category: "contract",
    config: {
      variant: "general_clauses",
      title: "CONDIZIONI GENERALI",
      content: `
1. OGGETTO DEL CONTRATTO
Il presente contratto ha per oggetto la fornitura in noleggio delle apparecchiature sopra elencate, comprensive del servizio di assistenza tecnica e fornitura materiali di consumo (esclusa la carta).

2. DURATA E RECESSO
Il contratto ha durata di {{contract.duration_months}} mesi a decorrere dalla data di installazione. È rinnovabile tacitamente per periodi di 12 mesi, salvo disdetta con raccomandata A/R da inviarsi almeno 90 giorni prima della scadenza.

3. CORRISPETTIVI
Il Cliente si impegna a corrispondere i canoni secondo le modalità indicate, oltre al pagamento delle copie eccedenti le soglie incluse.

4. OBBLIGHI DEL CLIENTE
Il Cliente si impegna a: utilizzare le apparecchiature secondo le istruzioni fornite; permettere l'accesso ai tecnici per manutenzione; non alterare o manomettere le apparecchiature.
      `.trim(),
      isRichText: false,
    },
  },

  // ============== CLAUSOLE VESSATORIE ==============
  {
    id: "preconfig-unfair-clauses",
    name: "Clausole Vessatorie",
    description: "Clausole con doppia firma richiesta ex artt. 1341-1342 c.c.",
    module_type: "section",
    category: "contract",
    config: {
      variant: "unfair_clauses",
      title: "CLAUSOLE VESSATORIE",
      subtitle: "ex artt. 1341 e 1342 Codice Civile",
      content: `
Il Cliente dichiara di aver preso visione e di approvare specificamente, ai sensi e per gli effetti degli artt. 1341 e 1342 del Codice Civile, le seguenti clausole:

☐ Art. 2 - Durata e rinnovo automatico del contratto
☐ Art. 4 - Limitazione di responsabilità del Fornitore
☐ Art. 6 - Clausola risolutiva espressa
☐ Art. 8 - Foro competente esclusivo
☐ Art. 10 - Penale per recesso anticipato
      `.trim(),
      requiresDoubleSignature: true,
    },
  },

  // ============== FIRMA SEMPLICE ==============
  {
    id: "preconfig-signature-simple",
    name: "Firma Cliente",
    description: "Area firma con data e timbro",
    module_type: "signature",
    category: "contract",
    config: {
      variant: "simple",
      title: "FIRMA E TIMBRO DEL CLIENTE",
      subtitle: "Per accettazione delle condizioni contrattuali",
      fields: ["signature", "date", "stamp"],
      layout: "horizontal",
    },
  },

  // ============== FIRMA DOPPIA (CLAUSOLE) ==============
  {
    id: "preconfig-signature-double",
    name: "Doppia Firma Clausole",
    description: "Due firme per accettazione clausole vessatorie",
    module_type: "signature",
    category: "contract",
    config: {
      variant: "double",
      title: "APPROVAZIONE SPECIFICA CLAUSOLE VESSATORIE",
      subtitle: "ex artt. 1341 e 1342 c.c.",
      fields: ["signature", "signature"],
      labels: ["Firma Legale Rappresentante", "Firma Legale Rappresentante (bis)"],
      layout: "horizontal",
    },
  },

  // ============== FIRMA MULTIPAGINA ==============
  {
    id: "preconfig-signature-page",
    name: "Firma per Presa Visione",
    description: "Firma in calce per ogni pagina del contratto",
    module_type: "signature",
    category: "contract",
    config: {
      variant: "page_signature",
      title: "Firma per presa visione",
      fields: ["signature_line"],
      compact: true,
      layout: "inline",
    },
  },

  // ============== VERBALE CONSEGNA - HEADER ==============
  {
    id: "preconfig-delivery-header",
    name: "Intestazione Verbale Consegna",
    description: "Header per verbale consegna macchina",
    module_type: "header",
    category: "delivery",
    config: {
      variant: "delivery_header",
      showLogo: true,
      content: `
{{company.logo_url}}
{{company.name}}

VERBALE DI CONSEGNA
Data: {{delivery.date}}
Tecnico: {{delivery.technician}}
      `.trim(),
    },
  },

  // ============== VERBALE CONSEGNA - DATI MACCHINA ==============
  {
    id: "preconfig-delivery-machine",
    name: "Dati Macchina Consegnata",
    description: "Dettaglio macchina con contatori iniziali",
    module_type: "section",
    category: "delivery",
    config: {
      variant: "delivery_machine",
      title: "APPARECCHIATURA CONSEGNATA",
      content: `
Marca: {{machine.brand}}
Modello: {{machine.model}}
Matricola: {{machine.serial_number}}

Indirizzo Installazione: {{machine.installation_address}}

CONTATORI ALLA CONSEGNA
Contatore B/N: {{delivery.initial_mono}}
Contatore Colore: {{delivery.initial_color}}
      `.trim(),
    },
  },

  // ============== VERBALE CONSEGNA - FIRME ==============
  {
    id: "preconfig-delivery-signatures",
    name: "Firme Verbale Consegna",
    description: "Firme tecnico e cliente per verbale",
    module_type: "signature",
    category: "delivery",
    config: {
      variant: "delivery",
      title: "FIRME PER ACCETTAZIONE",
      fields: ["technician_signature", "customer_signature"],
      labels: ["Firma Tecnico", "Firma Cliente"],
      showDate: true,
      layout: "horizontal",
    },
  },

  // ============== TESTO LIBERO ==============
  {
    id: "preconfig-free-text",
    name: "Testo Libero",
    description: "Blocco di testo personalizzabile",
    module_type: "text",
    category: "general",
    config: {
      variant: "free",
      content: "",
      isRichText: false,
    },
  },

  // ============== SPAZIATORE ==============
  {
    id: "preconfig-spacer",
    name: "Spaziatore",
    description: "Spazio vuoto tra sezioni",
    module_type: "spacer",
    category: "general",
    config: {
      height: 20,
    },
  },

  // ============== SEPARATORE PAGINA ==============
  {
    id: "preconfig-page-break",
    name: "Interruzione Pagina",
    description: "Forza una nuova pagina",
    module_type: "spacer",
    category: "general",
    config: {
      variant: "page_break",
      pageBreak: true,
    },
  },

  // ============== NOTE CONTRATTO ==============
  {
    id: "preconfig-contract-notes",
    name: "Note Contratto",
    description: "Sezione note libere del contratto",
    module_type: "text",
    category: "contract",
    config: {
      variant: "notes",
      title: "NOTE",
      content: "{{contract.notes}}",
    },
  },

  // ============== RIFERIMENTO PRATICA ==============
  {
    id: "preconfig-bank-reference",
    name: "Riferimento Pratica Finanziaria",
    description: "Per contratti con finanziamento bancario",
    module_type: "section",
    category: "contract",
    config: {
      variant: "bank_reference",
      title: "RIFERIMENTI PRATICA",
      content: `
Numero Pratica: {{contract.bank_practice_number}}
Istituto: {{machine.ownership_bank}}
      `.trim(),
      visibilityCondition: {
        field: "contract.contract_type",
        operator: "equals",
        value: "noleggio_finanziato",
      },
    },
  },
  // ============== PREVENTIVO - HEADER ==============
  {
    id: "preconfig-quote-header",
    name: "Intestazione Preventivo",
    description: "Header con logo, dati azienda e numero preventivo",
    module_type: "header",
    category: "quote",
    config: {
      variant: "quote_header",
      showLogo: true,
      content: `
{{company.logo_url}}
{{company.name}}
{{company.address}}, {{company.postal_code}} {{company.city}} ({{company.province}})
P.IVA: {{company.vat_number}} | Tel: {{company.phone}}
Email: {{company.email}} | PEC: {{company.pec}}

PREVENTIVO N. {{preventivo_numero}}
Data: {{preventivo_data}}
Validità: 30 giorni
      `.trim(),
    },
  },

  // ============== PREVENTIVO - DATI CLIENTE ==============
  {
    id: "preconfig-quote-client",
    name: "Dati Cliente Preventivo",
    description: "Dati del cliente destinatario del preventivo",
    module_type: "section",
    category: "quote",
    config: {
      variant: "quote_client",
      title: "DESTINATARIO",
      content: `
Spett.le {{cliente_azienda}}
{{cliente_indirizzo}}
{{cliente_cap}} {{cliente_citta}} ({{cliente_provincia}})
P.IVA: {{cliente_piva}}
Att.ne: {{cliente_nome}}
Email: {{cliente_email}}
      `.trim(),
    },
  },

  // ============== PREVENTIVO - OGGETTO ==============
  {
    id: "preconfig-quote-object",
    name: "Oggetto Preventivo",
    description: "Descrizione dell'intervento richiesto",
    module_type: "section",
    category: "quote",
    config: {
      variant: "quote_object",
      title: "OGGETTO",
      content: `
{{preventivo_oggetto}}

Tipo intervento: {{preventivo_tipo_intervento}}
Dispositivi interessati: {{preventivo_dispositivi}}
      `.trim(),
    },
  },

  // ============== PREVENTIVO - DETTAGLIO MACCHINA ==============
  {
    id: "preconfig-quote-machine",
    name: "Dati Macchina",
    description: "Dettaglio macchina oggetto dell'intervento",
    module_type: "section",
    category: "quote",
    config: {
      variant: "quote_machine",
      title: "APPARECCHIATURA",
      content: `
Marca: {{macchina_marca}}
Modello: {{macchina_modello}}
Matricola: {{macchina_matricola}}
      `.trim(),
    },
  },

  // ============== PREVENTIVO - TABELLA COSTI ==============
  {
    id: "preconfig-quote-costs-table",
    name: "Tabella Dettaglio Costi",
    description: "Tabella con voci di costo, quantità e importi",
    module_type: "table",
    category: "quote",
    config: {
      variant: "quote_costs",
      title: "DETTAGLIO ECONOMICO",
      columns: [
        { key: "description", label: "Descrizione", width: 45 },
        { key: "qty", label: "Q.tà", width: 10, align: "center" },
        { key: "unit_price", label: "Prezzo Unit.", width: 20, align: "right" },
        { key: "total", label: "Totale", width: 25, align: "right" },
      ],
      staticData: [
        { description: "Manodopera ({{preventivo_ore}} ore)", qty: "{{preventivo_ore}}", unit_price: "{{preventivo_tariffa_oraria}}", total: "{{preventivo_manodopera}}" },
        { description: "Diritto di chiamata", qty: "1", unit_price: "{{preventivo_diritto_chiamata}}", total: "{{preventivo_diritto_chiamata}}" },
      ],
      showTotals: true,
    },
  },

  // ============== PREVENTIVO - RIEPILOGO TOTALI ==============
  {
    id: "preconfig-quote-totals",
    name: "Riepilogo Totali",
    description: "Imponibile, IVA e totale finale",
    module_type: "section",
    category: "quote",
    config: {
      variant: "quote_totals",
      title: "RIEPILOGO",
      content: `
Imponibile: € {{preventivo_imponibile}}
IVA 22%: € {{preventivo_iva}}
━━━━━━━━━━━━━━━━━━━━━━━━
TOTALE IVA INCLUSA: € {{preventivo_totale}}
      `.trim(),
      highlight: true,
    },
  },

  // ============== PREVENTIVO - DATI BANCARI ==============
  {
    id: "preconfig-quote-bank",
    name: "Dati Bancari",
    description: "Coordinate per pagamento tramite bonifico",
    module_type: "section",
    category: "quote",
    config: {
      variant: "quote_bank",
      title: "MODALITÀ DI PAGAMENTO",
      content: `
Pagamento anticipato tramite bonifico bancario:

Beneficiario: {{azienda_beneficiario}}
Banca: {{azienda_banca}}
IBAN: {{azienda_iban}}
BIC/SWIFT: {{azienda_bic}}

Causale: Preventivo N. {{preventivo_numero}} - {{cliente_azienda}}
      `.trim(),
    },
  },

  // ============== PREVENTIVO - CONDIZIONI ==============
  {
    id: "preconfig-quote-conditions",
    name: "Condizioni Preventivo",
    description: "Termini, validità e note sul preventivo",
    module_type: "text",
    category: "quote",
    config: {
      variant: "quote_conditions",
      title: "CONDIZIONI",
      content: `
• Il presente preventivo ha validità di 30 giorni dalla data di emissione
• I prezzi indicati sono IVA inclusa (22%)
• Il pagamento è richiesto in via anticipata prima dell'esecuzione dell'intervento
• I tempi di intervento sono indicativi e potrebbero variare in base alla complessità effettiva
• Per interventi in loco, eventuali costi di trasferta sono inclusi nel diritto di chiamata
      `.trim(),
    },
  },

  // ============== PREVENTIVO - ACCETTAZIONE ==============
  {
    id: "preconfig-quote-acceptance",
    name: "Accettazione Preventivo",
    description: "Sezione per firma di accettazione del cliente",
    module_type: "signature",
    category: "quote",
    config: {
      variant: "quote_acceptance",
      title: "ACCETTAZIONE PREVENTIVO",
      subtitle: "Con la presente si accetta il preventivo sopra riportato",
      fields: ["signature", "date", "stamp"],
      labels: ["Firma per accettazione", "Data", "Timbro"],
      layout: "horizontal",
    },
  },
];

// Categoria labels per UI
export const MODULE_CATEGORIES: Record<string, { label: string; color: string; icon: string }> = {
  quote: { label: "Preventivi", color: "bg-emerald-100 text-emerald-700", icon: "Receipt" },
  contract: { label: "Contratti", color: "bg-blue-100 text-blue-700", icon: "FileText" },
  delivery: { label: "Consegne", color: "bg-green-100 text-green-700", icon: "Truck" },
  invoice: { label: "Fatturazione", color: "bg-amber-100 text-amber-700", icon: "Euro" },
  general: { label: "Generale", color: "bg-gray-100 text-gray-700", icon: "Box" },
};

// Helper per convertire moduli preconfigurati in formato PdfTemplateModule
export function toPdfTemplateModule(module: PreconfiguredModuleDefinition): PdfTemplateModule {
  return {
    id: module.id,
    company_id: null,
    name: module.name,
    description: module.description,
    module_type: module.module_type,
    config: module.config,
    is_system: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export function getPreconfiguredModulesAsTemplateModules(): PdfTemplateModule[] {
  return PRECONFIGURED_MODULES.map(toPdfTemplateModule);
}
