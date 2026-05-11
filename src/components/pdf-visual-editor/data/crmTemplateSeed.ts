/**
 * Pre-built CRM template definitions to seed when no templates exist.
 * Each template includes relevant CRM variables and a basic page layout.
 */

export interface CrmTemplateSeed {
  name: string;
  description: string;
  category: string;
  variables_schema: Array<{ key: string; label: string; type: string; group: string }>;
  pages: Array<{
    width: number;
    height: number;
    orientation: string;
    format: string;
    elements: Array<Record<string, unknown>>;
  }>;
}

const A4 = { width: 794, height: 1123, orientation: "portrait", format: "a4" };

const clientVars = [
  { key: "cliente_nome", label: "Ragione Sociale", type: "text", group: "Cliente" },
  { key: "cliente_indirizzo", label: "Indirizzo", type: "text", group: "Cliente" },
  { key: "cliente_citta", label: "Città", type: "text", group: "Cliente" },
  { key: "cliente_cap", label: "CAP", type: "text", group: "Cliente" },
  { key: "cliente_piva", label: "Partita IVA", type: "text", group: "Cliente" },
  { key: "cliente_cf", label: "Codice Fiscale", type: "text", group: "Cliente" },
  { key: "cliente_email", label: "Email", type: "text", group: "Cliente" },
  { key: "cliente_telefono", label: "Telefono", type: "text", group: "Cliente" },
  { key: "cliente_pec", label: "PEC", type: "text", group: "Cliente" },
  { key: "cliente_sdi", label: "Codice SDI", type: "text", group: "Cliente" },
];

const contractVars = [
  { key: "contratto_numero", label: "Numero Contratto", type: "text", group: "Contratto" },
  { key: "contratto_data_inizio", label: "Data Inizio", type: "date", group: "Contratto" },
  { key: "contratto_data_fine", label: "Data Fine", type: "date", group: "Contratto" },
  { key: "contratto_durata", label: "Durata (mesi)", type: "number", group: "Contratto" },
  { key: "contratto_canone", label: "Canone Mensile", type: "currency", group: "Contratto" },
  { key: "contratto_tipo", label: "Tipo Contratto", type: "text", group: "Contratto" },
];

const machineVars = [
  { key: "macchina_modello", label: "Modello", type: "text", group: "Macchina" },
  { key: "macchina_marca", label: "Marca", type: "text", group: "Macchina" },
  { key: "macchina_matricola", label: "Matricola", type: "text", group: "Macchina" },
  { key: "macchina_ubicazione", label: "Ubicazione", type: "text", group: "Macchina" },
];

const copyVars = [
  { key: "copie_bn_incluse", label: "Copie B/N Incluse", type: "number", group: "Copie" },
  { key: "copie_colore_incluse", label: "Copie Colore Incluse", type: "number", group: "Copie" },
  { key: "costo_copia_bn", label: "Costo Copia B/N", type: "currency", group: "Copie" },
  { key: "costo_copia_colore", label: "Costo Copia Colore", type: "currency", group: "Copie" },
];

const signatureVars = [
  { key: "firma_cliente", label: "Firma Cliente", type: "signature", group: "Firma" },
  { key: "firma_azienda", label: "Firma Azienda", type: "signature", group: "Firma" },
  { key: "data_firma", label: "Data Firma", type: "date", group: "Firma" },
  { key: "luogo_firma", label: "Luogo Firma", type: "text", group: "Firma" },
];

const quoteVars = [
  { key: "preventivo_numero", label: "Numero Preventivo", type: "text", group: "Preventivo" },
  { key: "preventivo_data", label: "Data", type: "date", group: "Preventivo" },
  { key: "preventivo_validita", label: "Validità (gg)", type: "number", group: "Preventivo" },
  { key: "preventivo_imponibile", label: "Imponibile", type: "currency", group: "Preventivo" },
  { key: "preventivo_iva", label: "IVA", type: "currency", group: "Preventivo" },
  { key: "preventivo_totale", label: "Totale", type: "currency", group: "Preventivo" },
];

const commissionVars = [
  { key: "commissione_tipo", label: "Tipo (Noleggio/Vendita)", type: "text", group: "Commissione" },
  { key: "agente_nome", label: "Nome Agente", type: "text", group: "Commissione" },
  { key: "commissione_note", label: "Note", type: "text", group: "Commissione" },
];

const invoiceVars = [
  { key: "fattura_numero", label: "Numero Fattura", type: "text", group: "Fattura" },
  { key: "fattura_data", label: "Data Fattura", type: "date", group: "Fattura" },
  { key: "fattura_scadenza", label: "Scadenza", type: "date", group: "Fattura" },
  { key: "fattura_imponibile", label: "Imponibile", type: "currency", group: "Fattura" },
  { key: "fattura_iva", label: "IVA", type: "currency", group: "Fattura" },
  { key: "fattura_totale", label: "Totale", type: "currency", group: "Fattura" },
];

const ticketVars = [
  { key: "ticket_numero", label: "Numero Ticket", type: "text", group: "Ticket" },
  { key: "ticket_data_apertura", label: "Data Apertura", type: "date", group: "Ticket" },
  { key: "ticket_data_chiusura", label: "Data Chiusura", type: "date", group: "Ticket" },
  { key: "ticket_tipo", label: "Tipo Intervento", type: "text", group: "Ticket" },
  { key: "ticket_descrizione", label: "Descrizione", type: "text", group: "Ticket" },
  { key: "ticket_soluzione", label: "Soluzione", type: "text", group: "Ticket" },
  { key: "tecnico_nome", label: "Nome Tecnico", type: "text", group: "Ticket" },
];

const carnetVars = [
  { key: "carnet_ore_totali", label: "Ore Totali", type: "number", group: "Carnet" },
  { key: "carnet_ore_residue", label: "Ore Residue", type: "number", group: "Carnet" },
  { key: "carnet_prezzo", label: "Prezzo Carnet", type: "currency", group: "Carnet" },
];

function makeHeader(title: string, y: number = 30): Record<string, unknown> {
  return {
    id: `header_${Date.now()}`,
    type: "text",
    left: 50,
    top: y,
    width: 694,
    height: 40,
    text: title,
    fontSize: 22,
    fontWeight: "bold",
    fill: "#004A93",
    textAlign: "center",
  };
}

function makeLabel(text: string, x: number, y: number): Record<string, unknown> {
  return {
    id: `lbl_${Date.now()}_${y}`,
    type: "text",
    left: x,
    top: y,
    width: 180,
    height: 20,
    text: text,
    fontSize: 10,
    fontWeight: "bold",
    fill: "#333333",
  };
}

function makeField(varKey: string, x: number, y: number, w: number = 300): Record<string, unknown> {
  return {
    id: `fld_${varKey}`,
    type: "form_field",
    subtype: "text_input",
    left: x,
    top: y,
    width: w,
    height: 24,
    variable: `{{${varKey}}}`,
    placeholder: varKey.replace(/_/g, " "),
    fontSize: 10,
    fill: "#000000",
    stroke: "#cccccc",
    strokeWidth: 1,
  };
}

function makeSignatureField(varKey: string, x: number, y: number): Record<string, unknown> {
  return {
    id: `sig_${varKey}`,
    type: "form_field",
    subtype: "signature",
    left: x,
    top: y,
    width: 200,
    height: 80,
    variable: `{{${varKey}}}`,
    stroke: "#999999",
    strokeWidth: 1,
  };
}

export const CRM_TEMPLATE_SEEDS: CrmTemplateSeed[] = [
  {
    name: "Contratto Noleggio Stampanti",
    description: "Contratto standard per noleggio multifunzione e stampanti con copie incluse, conguaglio e clausole GDPR",
    category: "contratti",
    variables_schema: [...clientVars, ...contractVars, ...machineVars, ...copyVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("CONTRATTO DI NOLEGGIO"),
          makeLabel("DATI CLIENTE", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_piva", 410, 115, 334),
          makeField("cliente_indirizzo", 50, 155, 340),
          makeField("cliente_citta", 410, 155, 200),
          makeField("cliente_cap", 620, 155, 124),
          makeLabel("DATI CONTRATTO", 50, 210),
          makeField("contratto_numero", 50, 235, 200),
          makeField("contratto_data_inizio", 270, 235, 170),
          makeField("contratto_data_fine", 460, 235, 170),
          makeField("contratto_canone", 650, 235, 94),
          makeLabel("MACCHINA", 50, 290),
          makeField("macchina_marca", 50, 315, 200),
          makeField("macchina_modello", 270, 315, 200),
          makeField("macchina_matricola", 490, 315, 254),
          makeLabel("COPIE INCLUSE", 50, 370),
          makeField("copie_bn_incluse", 50, 395, 170),
          makeField("copie_colore_incluse", 240, 395, 170),
          makeField("costo_copia_bn", 430, 395, 170),
          makeField("costo_copia_colore", 620, 395, 124),
          makeLabel("FIRME", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeSignatureField("firma_azienda", 544, 980),
          makeField("data_firma", 300, 1000, 200),
        ],
      },
    ],
  },
  {
    name: "Contratto Noleggio Computer",
    description: "Contratto per noleggio dispositivi IT (PC, notebook, server) con assistenza e manutenzione",
    category: "contratti",
    variables_schema: [...clientVars, ...contractVars, ...machineVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("CONTRATTO NOLEGGIO DISPOSITIVI IT"),
          makeLabel("DATI CLIENTE", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_piva", 410, 115, 334),
          makeField("cliente_indirizzo", 50, 155, 340),
          makeField("cliente_citta", 410, 155, 200),
          makeLabel("DISPOSITIVO", 50, 210),
          makeField("macchina_marca", 50, 235, 200),
          makeField("macchina_modello", 270, 235, 200),
          makeField("macchina_matricola", 490, 235, 254),
          makeLabel("CONTRATTO", 50, 290),
          makeField("contratto_numero", 50, 315, 200),
          makeField("contratto_durata", 270, 315, 100),
          makeField("contratto_canone", 400, 315, 150),
          makeLabel("FIRME", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeSignatureField("firma_azienda", 544, 980),
        ],
      },
    ],
  },
  {
    name: "Contratto Carnet Ore",
    description: "Contratto assistenza a carnet ore prepagato con saldo residuo e condizioni di utilizzo",
    category: "contratti",
    variables_schema: [...clientVars, ...contractVars, ...carnetVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("CONTRATTO CARNET ORE ASSISTENZA"),
          makeLabel("DATI CLIENTE", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_piva", 410, 115, 334),
          makeLabel("CARNET", 50, 180),
          makeField("contratto_numero", 50, 205, 200),
          makeField("carnet_ore_totali", 270, 205, 150),
          makeField("carnet_prezzo", 440, 205, 150),
          makeField("contratto_data_inizio", 50, 250, 200),
          makeField("contratto_data_fine", 270, 250, 200),
          makeLabel("FIRME", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeSignatureField("firma_azienda", 544, 980),
        ],
      },
    ],
  },
  {
    name: "Preventivo Noleggio",
    description: "Preventivo commerciale per noleggio stampanti/multifunzione con copie, canoni e servizi inclusi",
    category: "preventivi",
    variables_schema: [...clientVars, ...quoteVars, ...machineVars, ...copyVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("PREVENTIVO NOLEGGIO"),
          makeLabel("CLIENTE", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_email", 410, 115, 334),
          makeLabel("PREVENTIVO", 50, 170),
          makeField("preventivo_numero", 50, 195, 200),
          makeField("preventivo_data", 270, 195, 170),
          makeField("preventivo_validita", 460, 195, 100),
          makeLabel("PRODOTTO", 50, 250),
          makeField("macchina_marca", 50, 275, 200),
          makeField("macchina_modello", 270, 275, 200),
          makeLabel("RIEPILOGO ECONOMICO", 50, 800),
          makeField("preventivo_imponibile", 50, 830, 200),
          makeField("preventivo_iva", 270, 830, 200),
          makeField("preventivo_totale", 490, 830, 254),
          makeLabel("FIRMA PER ACCETTAZIONE", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeField("data_firma", 300, 1000, 200),
        ],
      },
    ],
  },
  {
    name: "Preventivo Vendita",
    description: "Preventivo per vendita diretta di prodotti e servizi con sconti, garanzia e condizioni pagamento",
    category: "preventivi",
    variables_schema: [...clientVars, ...quoteVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("PREVENTIVO VENDITA"),
          makeLabel("CLIENTE", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_email", 410, 115, 334),
          makeLabel("PREVENTIVO", 50, 170),
          makeField("preventivo_numero", 50, 195, 200),
          makeField("preventivo_data", 270, 195, 170),
          makeField("preventivo_validita", 460, 195, 100),
          makeLabel("RIEPILOGO ECONOMICO", 50, 800),
          makeField("preventivo_imponibile", 50, 830, 200),
          makeField("preventivo_iva", 270, 830, 200),
          makeField("preventivo_totale", 490, 830, 254),
          makeLabel("FIRMA PER ACCETTAZIONE", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeField("data_firma", 300, 1000, 200),
        ],
      },
    ],
  },
  {
    name: "Commissione Noleggio",
    description: "Commissione vendita per noleggio con dettaglio beni, copie, rate e firma agente/cliente",
    category: "commissioni",
    variables_schema: [...clientVars, ...commissionVars, ...machineVars, ...copyVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("COMMISSIONE NOLEGGIO"),
          makeLabel("AGENTE", 50, 90),
          makeField("agente_nome", 50, 115, 340),
          makeLabel("CLIENTE", 50, 160),
          makeField("cliente_nome", 50, 185, 340),
          makeField("cliente_piva", 410, 185, 334),
          makeField("cliente_indirizzo", 50, 225, 694),
          makeLabel("BENI", 50, 280),
          makeField("macchina_marca", 50, 305, 200),
          makeField("macchina_modello", 270, 305, 200),
          makeLabel("COPIE", 50, 360),
          makeField("copie_bn_incluse", 50, 385, 170),
          makeField("copie_colore_incluse", 240, 385, 170),
          makeLabel("FIRME", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeSignatureField("firma_azienda", 544, 980),
        ],
      },
    ],
  },
  {
    name: "Commissione Vendita",
    description: "Commissione vendita diretta con prezzi unitari, sconti, termini pagamento e firma",
    category: "commissioni",
    variables_schema: [...clientVars, ...commissionVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("COMMISSIONE VENDITA"),
          makeLabel("AGENTE", 50, 90),
          makeField("agente_nome", 50, 115, 340),
          makeLabel("CLIENTE", 50, 160),
          makeField("cliente_nome", 50, 185, 340),
          makeField("cliente_piva", 410, 185, 334),
          makeLabel("FIRME", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeSignatureField("firma_azienda", 544, 980),
        ],
      },
    ],
  },
  {
    name: "Rapporto Intervento Tecnico",
    description: "Rapportino tecnico con dati macchina, descrizione intervento, ore lavorate e firma cliente",
    category: "rapporti_tecnici",
    variables_schema: [...clientVars, ...machineVars, ...ticketVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("RAPPORTO INTERVENTO TECNICO"),
          makeLabel("CLIENTE", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_indirizzo", 410, 115, 334),
          makeLabel("MACCHINA", 50, 170),
          makeField("macchina_marca", 50, 195, 200),
          makeField("macchina_modello", 270, 195, 200),
          makeField("macchina_matricola", 490, 195, 254),
          makeLabel("INTERVENTO", 50, 250),
          makeField("ticket_numero", 50, 275, 150),
          makeField("ticket_data_apertura", 220, 275, 150),
          makeField("ticket_tipo", 390, 275, 354),
          makeField("ticket_descrizione", 50, 315, 694),
          makeField("ticket_soluzione", 50, 375, 694),
          makeField("tecnico_nome", 50, 435, 300),
          makeLabel("FIRMA CLIENTE", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeField("data_firma", 300, 1000, 200),
        ],
      },
    ],
  },
  {
    name: "Verbale di Consegna",
    description: "Verbale di installazione e consegna macchina con checklist, dati rete e firma accettazione",
    category: "verbali",
    variables_schema: [...clientVars, ...machineVars, ...contractVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("VERBALE DI CONSEGNA E INSTALLAZIONE"),
          makeLabel("CLIENTE", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_indirizzo", 410, 115, 334),
          makeLabel("MACCHINA CONSEGNATA", 50, 170),
          makeField("macchina_marca", 50, 195, 200),
          makeField("macchina_modello", 270, 195, 200),
          makeField("macchina_matricola", 490, 195, 254),
          makeField("macchina_ubicazione", 50, 235, 694),
          makeLabel("CONTRATTO DI RIFERIMENTO", 50, 290),
          makeField("contratto_numero", 50, 315, 300),
          makeField("contratto_data_inizio", 370, 315, 200),
          makeLabel("FIRME", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeSignatureField("firma_azienda", 544, 980),
          makeField("data_firma", 300, 1000, 200),
        ],
      },
    ],
  },
  {
    name: "Fattura / Documento Contabile",
    description: "Template fattura con intestazione, righe dettaglio, totali, scadenze e dati fiscali",
    category: "fatture",
    variables_schema: [...clientVars, ...invoiceVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("FATTURA"),
          makeLabel("DESTINATARIO", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_piva", 410, 115, 334),
          makeField("cliente_indirizzo", 50, 155, 340),
          makeField("cliente_citta", 410, 155, 200),
          makeField("cliente_pec", 50, 195, 340),
          makeField("cliente_sdi", 410, 195, 200),
          makeLabel("FATTURA", 50, 250),
          makeField("fattura_numero", 50, 275, 200),
          makeField("fattura_data", 270, 275, 200),
          makeField("fattura_scadenza", 490, 275, 254),
          makeLabel("TOTALI", 50, 800),
          makeField("fattura_imponibile", 50, 830, 200),
          makeField("fattura_iva", 270, 830, 200),
          makeField("fattura_totale", 490, 830, 254),
        ],
      },
    ],
  },
  {
    name: "Contratto Sito Web / Servizi Web",
    description: "Contratto per servizi web (hosting, dominio, manutenzione) con SLA e condizioni",
    category: "contratti",
    variables_schema: [...clientVars, ...contractVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("CONTRATTO SERVIZI WEB"),
          makeLabel("DATI CLIENTE", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_piva", 410, 115, 334),
          makeLabel("SERVIZIO", 50, 180),
          makeField("contratto_numero", 50, 205, 200),
          makeField("contratto_tipo", 270, 205, 200),
          makeField("contratto_canone", 490, 205, 254),
          makeField("contratto_data_inizio", 50, 250, 200),
          makeField("contratto_data_fine", 270, 250, 200),
          makeLabel("FIRME", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeSignatureField("firma_azienda", 544, 980),
        ],
      },
    ],
  },
  {
    name: "Liberatoria / Modulo Privacy GDPR",
    description: "Modulo per raccolta consenso trattamento dati personali conforme GDPR con caselle spunta",
    category: "liberatorie",
    variables_schema: [...clientVars, ...signatureVars],
    pages: [
      {
        ...A4,
        elements: [
          makeHeader("INFORMATIVA E CONSENSO TRATTAMENTO DATI"),
          makeLabel("INTERESSATO", 50, 90),
          makeField("cliente_nome", 50, 115, 340),
          makeField("cliente_cf", 410, 115, 334),
          makeField("cliente_indirizzo", 50, 155, 694),
          makeLabel("FIRMA PER CONSENSO", 50, 950),
          makeSignatureField("firma_cliente", 50, 980),
          makeField("data_firma", 300, 1000, 200),
          makeField("luogo_firma", 520, 1000, 224),
        ],
      },
    ],
  },
];
