// Email Builder Types

export type BlockType = 
  | 'text'
  | 'heading'
  | 'image'
  | 'button'
  | 'divider'
  | 'spacer'
  | 'highlight-box'
  | 'two-columns'
  | 'social'
  | 'signature'
  | 'order-summary'
   | 'table'
   // Smart Blocks - preconfigurati con variabili CRM
   | 'ticket-summary'
   | 'mps-status'
   | 'client-info'
   | 'contract-details'
   | 'quote-summary'
   | 'intervention-report'
   | 'invoice-reminder';

export interface EmailBlock {
  id: string;
  type: BlockType;
  content: BlockContent;
  settings: BlockSettings;
}

export interface BlockContent {
  text?: string;
  html?: string;
  imageUrl?: string;
  imageAlt?: string;
  buttonText?: string;
  buttonUrl?: string;
  leftColumn?: string;
  rightColumn?: string;
  rows?: TableRow[];
  socialLinks?: SocialLink[];
}

export interface TableRow {
  cells: string[];
}

export interface SocialLink {
  type: 'facebook' | 'instagram' | 'linkedin' | 'twitter' | 'whatsapp';
  url: string;
}

export interface BlockSettings {
  alignment?: 'left' | 'center' | 'right';
  backgroundColor?: string;
  textColor?: string;
  padding?: number;
  marginTop?: number;
  marginBottom?: number;
  fontSize?: 'small' | 'medium' | 'large';
  fontWeight?: 'normal' | 'bold';
  hideOnMobile?: boolean;
  hideOnDesktop?: boolean;
  borderRadius?: number;
  borderColor?: string;
  width?: 'full' | 'auto';
}

export interface EmailTemplate {
  id: string;
  name: string;
  description?: string;
  category: string;
  subject: string;
  blocks: EmailBlock[];
  settings: TemplateSettings;
  created_at: string;
  updated_at: string;
}

export interface TemplateSettings {
  backgroundColor: string;
  contentWidth: number;
  fontFamily: string;
  primaryColor: string;
  secondaryColor: string;
  headerLocked?: boolean;
  footerLocked?: boolean;
}

export interface DynamicVariable {
  key: string;
  label: string;
  category: string;
  example: string;
}

export const DYNAMIC_VARIABLES: DynamicVariable[] = [
   // ═══════════════════════════════════════════════════════════
   // CLIENTE - 35 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'cliente_ragione_sociale', label: 'Ragione Sociale', category: 'Cliente', example: 'Acme S.r.l.' },
   { key: 'cliente_nome', label: 'Nome Cliente', category: 'Cliente', example: 'Mario Rossi' },
   { key: 'cliente_email', label: 'Email Cliente', category: 'Cliente', example: 'mario@acme.it' },
   { key: 'cliente_telefono', label: 'Telefono', category: 'Cliente', example: '+39 02 1234567' },
   { key: 'cliente_partita_iva', label: 'Partita IVA', category: 'Cliente', example: 'IT12345678901' },
   { key: 'cliente_codice_fiscale', label: 'Codice Fiscale', category: 'Cliente', example: 'RSSMRA80A01H501Z' },
   { key: 'cliente_pec', label: 'PEC', category: 'Cliente', example: 'acme@pec.it' },
   { key: 'cliente_sdi', label: 'Codice SDI', category: 'Cliente', example: 'M5UXCR1' },
   { key: 'cliente_indirizzo_legale', label: 'Indirizzo Legale', category: 'Cliente', example: 'Via Roma 1, 20100 Milano MI' },
   { key: 'cliente_indirizzo_installazione', label: 'Indirizzo Installazione', category: 'Cliente', example: 'Via Verdi 10, Milano' },
   { key: 'cliente_settore', label: 'Settore', category: 'Cliente', example: 'Manifatturiero' },
   { key: 'cliente_dimensione', label: 'Dimensione Azienda', category: 'Cliente', example: 'Media (50-250)' },
   { key: 'cliente_stato', label: 'Stato Cliente', category: 'Cliente', example: 'Attivo' },
   { key: 'cliente_tier', label: 'Tier Cliente', category: 'Cliente', example: 'Gold' },
   { key: 'cliente_codice_legacy', label: 'Codice Legacy', category: 'Cliente', example: 'CLI-001234' },
   // Contatto Decisore
   { key: 'cliente_decisore_nome', label: 'Nome Decisore', category: 'Cliente', example: 'Mario Rossi' },
   { key: 'cliente_decisore_email', label: 'Email Decisore', category: 'Cliente', example: 'mario.rossi@acme.it' },
   { key: 'cliente_decisore_telefono', label: 'Tel. Decisore', category: 'Cliente', example: '+39 02 1234567' },
   // Contatto Tecnico
   { key: 'cliente_tecnico_nome', label: 'Nome Ref. Tecnico', category: 'Cliente', example: 'Luigi Bianchi' },
   { key: 'cliente_tecnico_email', label: 'Email Ref. Tecnico', category: 'Cliente', example: 'luigi@acme.it' },
   { key: 'cliente_tecnico_telefono', label: 'Tel. Ref. Tecnico', category: 'Cliente', example: '+39 02 7654321' },
   // Contatto Amministrativo
   { key: 'cliente_admin_nome', label: 'Nome Ref. Admin', category: 'Cliente', example: 'Anna Verdi' },
   { key: 'cliente_admin_email', label: 'Email Ref. Admin', category: 'Cliente', example: 'admin@acme.it' },
   { key: 'cliente_admin_telefono', label: 'Tel. Ref. Admin', category: 'Cliente', example: '+39 02 9876543' },
   // Stato blocco
   { key: 'cliente_bloccato', label: 'Cliente Bloccato', category: 'Cliente', example: 'Sì' },
   { key: 'cliente_blocco_tipo', label: 'Tipo Blocco', category: 'Cliente', example: 'Pagamento scaduto' },
   { key: 'cliente_blocco_motivo', label: 'Motivo Blocco', category: 'Cliente', example: 'Fattura FT-123 non pagata' },
   { key: 'cliente_blocco_importo', label: 'Importo Blocco', category: 'Cliente', example: '€ 1.500,00' },
   { key: 'cliente_note', label: 'Note Cliente', category: 'Cliente', example: 'Cliente storico, priorità massima' },
 
   // ═══════════════════════════════════════════════════════════
   // TICKET - 30 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'ticket_numero', label: 'Numero Ticket', category: 'Ticket', example: 'TKT-2024-001' },
   { key: 'ticket_oggetto', label: 'Oggetto', category: 'Ticket', example: 'Stampante non funziona' },
   { key: 'ticket_descrizione', label: 'Descrizione', category: 'Ticket', example: 'La stampante mostra errore E-001' },
   { key: 'ticket_tipo', label: 'Tipo Intervento', category: 'Ticket', example: 'Guasto' },
   { key: 'ticket_priorita', label: 'Priorità', category: 'Ticket', example: 'Alta' },
   { key: 'ticket_stato', label: 'Stato', category: 'Ticket', example: 'In Lavorazione' },
   { key: 'ticket_data_apertura', label: 'Data Apertura', category: 'Ticket', example: '15/01/2024 09:30' },
   { key: 'ticket_data_chiusura', label: 'Data Chiusura', category: 'Ticket', example: '15/01/2024 14:30' },
   { key: 'ticket_note_intervento', label: 'Note Intervento', category: 'Ticket', example: 'Sostituito fusore e ripristinato funzionamento' },
   { key: 'ticket_soluzione', label: 'Soluzione', category: 'Ticket', example: 'Ripristinato funzionamento dopo sostituzione fusore' },
   { key: 'ticket_parti_usate', label: 'Parti Utilizzate', category: 'Ticket', example: 'Fusore FK-8350, Rullo transfer' },
   { key: 'ticket_ore_lavoro', label: 'Ore Lavoro', category: 'Ticket', example: '2.5' },
   { key: 'ticket_km_percorsi', label: 'Km Percorsi', category: 'Ticket', example: '45' },
   { key: 'ticket_costo_manodopera', label: 'Costo Manodopera', category: 'Ticket', example: '€ 125,00' },
   { key: 'ticket_costo_parti', label: 'Costo Parti', category: 'Ticket', example: '€ 350,00' },
   { key: 'ticket_costo_trasferta', label: 'Costo Trasferta', category: 'Ticket', example: '€ 35,00' },
   { key: 'ticket_costo_totale', label: 'Costo Totale', category: 'Ticket', example: '€ 510,00' },
   { key: 'ticket_richiedente_nome', label: 'Nome Richiedente', category: 'Ticket', example: 'Mario Rossi' },
   { key: 'ticket_richiedente_email', label: 'Email Richiedente', category: 'Ticket', example: 'mario@acme.it' },
   { key: 'ticket_richiedente_telefono', label: 'Tel. Richiedente', category: 'Ticket', example: '+39 333 1234567' },
   { key: 'ticket_tecnico_nome', label: 'Tecnico Assegnato', category: 'Ticket', example: 'Giuseppe Verdi' },
   { key: 'ticket_tecnico_email', label: 'Email Tecnico', category: 'Ticket', example: 'g.verdi@cnsolution.it' },
   { key: 'ticket_tipo_intervento', label: 'Modalità Intervento', category: 'Ticket', example: 'On-site' },
   { key: 'ticket_sla_scadenza', label: 'Scadenza SLA', category: 'Ticket', example: '15/01/2024 17:00' },
   { key: 'ticket_sla_rispettato', label: 'SLA Rispettato', category: 'Ticket', example: 'Sì' },
   { key: 'ticket_fatturabile', label: 'Fatturabile', category: 'Ticket', example: 'Sì' },
   { key: 'ticket_coperto_contratto', label: 'Coperto da Contratto', category: 'Ticket', example: 'Sì' },
   { key: 'ticket_data_programmata', label: 'Data Programmata', category: 'Ticket', example: '16/01/2024 10:00' },
   { key: 'ticket_contatori_bn', label: 'Contatore B/N alla Chiusura', category: 'Ticket', example: '125.430' },
   { key: 'ticket_contatori_colore', label: 'Contatore Colore alla Chiusura', category: 'Ticket', example: '45.230' },
 
   // ═══════════════════════════════════════════════════════════
   // MPS MONITOR - 28 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'mps_stato', label: 'Stato Dispositivo', category: 'MPS Monitor', example: 'Online' },
   { key: 'mps_ultimo_aggiornamento', label: 'Ultimo Aggiornamento', category: 'MPS Monitor', example: '15/01/2024 10:30' },
   { key: 'mps_contatore_bn', label: 'Contatore B/N', category: 'MPS Monitor', example: '125.430' },
   { key: 'mps_contatore_colore', label: 'Contatore Colore', category: 'MPS Monitor', example: '45.230' },
   { key: 'mps_contatore_totale', label: 'Contatore Totale', category: 'MPS Monitor', example: '170.660' },
   { key: 'mps_volume_mensile_bn', label: 'Volume Mensile B/N', category: 'MPS Monitor', example: '3.500' },
   { key: 'mps_volume_mensile_colore', label: 'Volume Mensile Colore', category: 'MPS Monitor', example: '1.200' },
   { key: 'mps_volume_mensile_totale', label: 'Volume Mensile Totale', category: 'MPS Monitor', example: '4.700' },
   { key: 'mps_toner_nero', label: 'Livello Toner Nero', category: 'MPS Monitor', example: '45%' },
   { key: 'mps_toner_ciano', label: 'Livello Toner Ciano', category: 'MPS Monitor', example: '72%' },
   { key: 'mps_toner_magenta', label: 'Livello Toner Magenta', category: 'MPS Monitor', example: '68%' },
   { key: 'mps_toner_giallo', label: 'Livello Toner Giallo', category: 'MPS Monitor', example: '55%' },
   { key: 'mps_waste_toner', label: 'Vaschetta Recupero', category: 'MPS Monitor', example: '23%' },
   { key: 'mps_drum_nero', label: 'Tamburo Nero', category: 'MPS Monitor', example: '80%' },
   { key: 'mps_drum_colore', label: 'Tamburo Colore', category: 'MPS Monitor', example: '75%' },
   { key: 'mps_fusore', label: 'Fusore', category: 'MPS Monitor', example: '60%' },
   { key: 'mps_cinghia_trasferimento', label: 'Cinghia Trasferimento', category: 'MPS Monitor', example: '85%' },
   { key: 'mps_kit_manutenzione', label: 'Kit Manutenzione', category: 'MPS Monitor', example: '40%' },
   { key: 'mps_ip_address', label: 'Indirizzo IP', category: 'MPS Monitor', example: '192.168.1.100' },
   { key: 'mps_hostname', label: 'Hostname', category: 'MPS Monitor', example: 'KYOCERA-3253ci' },
   { key: 'mps_mac_address', label: 'MAC Address', category: 'MPS Monitor', example: '00:1A:2B:3C:4D:5E' },
   { key: 'mps_messaggio_pannello', label: 'Messaggio Pannello', category: 'MPS Monitor', example: 'Pronta' },
   { key: 'mps_ultimo_errore', label: 'Ultimo Errore', category: 'MPS Monitor', example: 'Inceppamento cassetto 2' },
   { key: 'mps_alert_attivi', label: 'Alert Attivi', category: 'MPS Monitor', example: 'Toner nero basso' },
   { key: 'mps_durata_residua_toner', label: 'Durata Residua Toner (stim.)', category: 'MPS Monitor', example: '~2.500 pagine' },
   { key: 'mps_data_esaurimento', label: 'Data Esaurimento (stim.)', category: 'MPS Monitor', example: '~25/01/2024' },
   { key: 'mps_firmware', label: 'Versione Firmware', category: 'MPS Monitor', example: '2.4.1' },
   { key: 'mps_giorni_offline', label: 'Giorni Offline', category: 'MPS Monitor', example: '0' },
 
   // ═══════════════════════════════════════════════════════════
   // MACCHINA - 20 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'macchina_marca', label: 'Marca', category: 'Macchina', example: 'Kyocera' },
   { key: 'macchina_modello', label: 'Modello', category: 'Macchina', example: 'TASKalfa 3253ci' },
   { key: 'macchina_seriale', label: 'Numero di Serie', category: 'Macchina', example: 'VXK1234567' },
   { key: 'macchina_tipo', label: 'Tipo', category: 'Macchina', example: 'Multifunzione Colore' },
   { key: 'macchina_categoria', label: 'Categoria', category: 'Macchina', example: 'Multifunzione' },
   { key: 'macchina_stato', label: 'Stato', category: 'Macchina', example: 'Attiva' },
   { key: 'macchina_proprieta', label: 'Proprietà', category: 'Macchina', example: 'Noleggio' },
   { key: 'macchina_data_installazione', label: 'Data Installazione', category: 'Macchina', example: '01/03/2023' },
   { key: 'macchina_indirizzo', label: 'Indirizzo Installazione', category: 'Macchina', example: 'Via Verdi 10, Milano' },
   { key: 'macchina_piano', label: 'Piano/Ubicazione', category: 'Macchina', example: '2° piano, ufficio 205' },
   { key: 'macchina_contatore_iniziale_bn', label: 'Contatore Iniziale B/N', category: 'Macchina', example: '0' },
   { key: 'macchina_contatore_iniziale_colore', label: 'Contatore Iniziale Colore', category: 'Macchina', example: '0' },
   { key: 'macchina_contatore_attuale_bn', label: 'Contatore Attuale B/N', category: 'Macchina', example: '125.430' },
   { key: 'macchina_contatore_attuale_colore', label: 'Contatore Attuale Colore', category: 'Macchina', example: '45.230' },
   { key: 'macchina_ultima_lettura', label: 'Data Ultima Lettura', category: 'Macchina', example: '15/01/2024' },
   { key: 'macchina_note', label: 'Note Macchina', category: 'Macchina', example: 'Macchina principale reparto vendite' },
   { key: 'macchina_ip', label: 'Indirizzo IP', category: 'Macchina', example: '192.168.1.100' },
   { key: 'macchina_accessori', label: 'Accessori Installati', category: 'Macchina', example: 'Finisher, Cassetti aggiuntivi' },
   { key: 'macchina_garanzia_scadenza', label: 'Scadenza Garanzia', category: 'Macchina', example: '01/03/2026' },
   { key: 'macchina_prossima_manutenzione', label: 'Prossima Manutenzione', category: 'Macchina', example: '01/04/2024' },
 
   // ═══════════════════════════════════════════════════════════
   // CONTRATTO - 25 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'contratto_numero', label: 'Numero Contratto', category: 'Contratto', example: 'CTR-2024-015' },
   { key: 'contratto_tipo', label: 'Tipo', category: 'Contratto', example: 'Full Service' },
   { key: 'contratto_stato', label: 'Stato', category: 'Contratto', example: 'Attivo' },
   { key: 'contratto_data_inizio', label: 'Data Inizio', category: 'Contratto', example: '01/01/2024' },
   { key: 'contratto_data_fine', label: 'Data Fine', category: 'Contratto', example: '31/12/2028' },
   { key: 'contratto_durata_mesi', label: 'Durata (mesi)', category: 'Contratto', example: '60' },
   { key: 'contratto_mesi_rimanenti', label: 'Mesi Rimanenti', category: 'Contratto', example: '48' },
   { key: 'contratto_canone_mensile', label: 'Canone Mensile', category: 'Contratto', example: '€ 150,00' },
   { key: 'contratto_canone_trimestrale', label: 'Canone Trimestrale', category: 'Contratto', example: '€ 450,00' },
   { key: 'contratto_copie_incluse_bn', label: 'Copie Incluse B/N', category: 'Contratto', example: '5.000' },
   { key: 'contratto_copie_incluse_colore', label: 'Copie Incluse Colore', category: 'Contratto', example: '1.000' },
   { key: 'contratto_costo_extra_bn', label: 'Costo Extra B/N', category: 'Contratto', example: '€ 0,008' },
   { key: 'contratto_costo_extra_colore', label: 'Costo Extra Colore', category: 'Contratto', example: '€ 0,05' },
   { key: 'contratto_copie_eccedenti_bn', label: 'Copie Eccedenti B/N', category: 'Contratto', example: '1.250' },
   { key: 'contratto_copie_eccedenti_colore', label: 'Copie Eccedenti Colore', category: 'Contratto', example: '350' },
   { key: 'contratto_sla', label: 'SLA', category: 'Contratto', example: '8h' },
   { key: 'contratto_toner_incluso', label: 'Toner Incluso', category: 'Contratto', example: 'Sì' },
   { key: 'contratto_assistenza_inclusa', label: 'Assistenza Inclusa', category: 'Contratto', example: 'Sì' },
   { key: 'contratto_carnet_ore_totali', label: 'Carnet Ore Totali', category: 'Contratto', example: '20' },
   { key: 'contratto_carnet_ore_residue', label: 'Carnet Ore Residue', category: 'Contratto', example: '12.5' },
   { key: 'contratto_carnet_ore_usate', label: 'Carnet Ore Usate', category: 'Contratto', example: '7.5' },
   { key: 'contratto_tariffa_oraria', label: 'Tariffa Oraria Carnet', category: 'Contratto', example: '€ 45,00' },
   { key: 'contratto_frequenza_canone', label: 'Frequenza Canone', category: 'Contratto', example: 'Trimestrale' },
   { key: 'contratto_giorni_scadenza', label: 'Giorni alla Scadenza', category: 'Contratto', example: '45' },
   { key: 'contratto_prossimo_rinnovo', label: 'Data Prossimo Rinnovo', category: 'Contratto', example: '01/01/2025' },
 
   // ═══════════════════════════════════════════════════════════
   // PREVENTIVO - 20 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'preventivo_numero', label: 'Numero Preventivo', category: 'Preventivo', example: 'PRV-2024-042' },
   { key: 'preventivo_stato', label: 'Stato', category: 'Preventivo', example: 'Inviato' },
   { key: 'preventivo_data', label: 'Data Creazione', category: 'Preventivo', example: '10/01/2024' },
   { key: 'preventivo_validita', label: 'Validità', category: 'Preventivo', example: '30 giorni' },
   { key: 'preventivo_scadenza', label: 'Data Scadenza', category: 'Preventivo', example: '10/02/2024' },
   { key: 'preventivo_giorni_scadenza', label: 'Giorni alla Scadenza', category: 'Preventivo', example: '15' },
   { key: 'preventivo_tipo', label: 'Tipo Preventivo', category: 'Preventivo', example: 'Noleggio' },
   { key: 'preventivo_macchina', label: 'Macchina Proposta', category: 'Preventivo', example: 'Kyocera TASKalfa 3253ci' },
   { key: 'preventivo_canone_mensile', label: 'Canone Mensile', category: 'Preventivo', example: '€ 150,00' },
   { key: 'preventivo_durata', label: 'Durata', category: 'Preventivo', example: '60 mesi' },
   { key: 'preventivo_costo_copia_bn', label: 'Costo Copia B/N', category: 'Preventivo', example: '€ 0,008' },
   { key: 'preventivo_costo_copia_colore', label: 'Costo Copia Colore', category: 'Preventivo', example: '€ 0,05' },
   { key: 'preventivo_copie_incluse_bn', label: 'Copie Incluse B/N', category: 'Preventivo', example: '5.000' },
   { key: 'preventivo_copie_incluse_colore', label: 'Copie Incluse Colore', category: 'Preventivo', example: '1.000' },
   { key: 'preventivo_imponibile', label: 'Imponibile', category: 'Preventivo', example: '€ 7.377,05' },
   { key: 'preventivo_iva', label: 'IVA', category: 'Preventivo', example: '€ 1.622,95' },
   { key: 'preventivo_totale', label: 'Totale Preventivo', category: 'Preventivo', example: '€ 9.000,00' },
   { key: 'preventivo_note', label: 'Note', category: 'Preventivo', example: 'Installazione inclusa' },
   { key: 'preventivo_link', label: 'Link Preventivo', category: 'Preventivo', example: 'https://...' },
   { key: 'preventivo_link_accettazione', label: 'Link Accettazione', category: 'Preventivo', example: 'https://...' },
 
   // ═══════════════════════════════════════════════════════════
   // FATTURA - 15 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'fattura_numero', label: 'Numero Fattura', category: 'Fattura', example: 'FT-2024-100' },
   { key: 'fattura_data', label: 'Data Fattura', category: 'Fattura', example: '15/01/2024' },
   { key: 'fattura_scadenza', label: 'Scadenza Pagamento', category: 'Fattura', example: '15/02/2024' },
   { key: 'fattura_giorni_scadenza', label: 'Giorni alla Scadenza', category: 'Fattura', example: '30' },
   { key: 'fattura_imponibile', label: 'Imponibile', category: 'Fattura', example: '€ 409,84' },
   { key: 'fattura_iva', label: 'IVA', category: 'Fattura', example: '€ 90,16' },
   { key: 'fattura_importo', label: 'Importo Totale', category: 'Fattura', example: '€ 500,00' },
   { key: 'fattura_stato', label: 'Stato', category: 'Fattura', example: 'Emessa' },
   { key: 'fattura_stato_pagamento', label: 'Stato Pagamento', category: 'Fattura', example: 'In attesa' },
   { key: 'fattura_tipo', label: 'Tipo', category: 'Fattura', example: 'Canone' },
   { key: 'fattura_periodo', label: 'Periodo di Riferimento', category: 'Fattura', example: 'Gen-Mar 2024' },
   { key: 'fattura_metodo_pagamento', label: 'Metodo Pagamento', category: 'Fattura', example: 'Bonifico' },
   { key: 'fattura_iban', label: 'IBAN', category: 'Fattura', example: 'IT60X0542811101000000123456' },
   { key: 'fattura_link_pagamento', label: 'Link Pagamento', category: 'Fattura', example: 'https://...' },
   { key: 'fattura_link_pdf', label: 'Link PDF Fattura', category: 'Fattura', example: 'https://...' },
 
   // ═══════════════════════════════════════════════════════════
   // OPPORTUNITA' - 12 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'opportunita_titolo', label: 'Titolo', category: 'Opportunità', example: 'Rinnovo parco stampanti' },
   { key: 'opportunita_descrizione', label: 'Descrizione', category: 'Opportunità', example: 'Il cliente è interessato a rinnovare le 5 stampanti in scadenza' },
   { key: 'opportunita_valore', label: 'Valore Stimato', category: 'Opportunità', example: '€ 15.000,00' },
   { key: 'opportunita_probabilita', label: 'Probabilità', category: 'Opportunità', example: '75%' },
   { key: 'opportunita_fase', label: 'Fase', category: 'Opportunità', example: 'Negoziazione' },
   { key: 'opportunita_data_chiusura', label: 'Data Chiusura Prevista', category: 'Opportunità', example: '28/02/2024' },
   { key: 'opportunita_giorni_chiusura', label: 'Giorni alla Chiusura', category: 'Opportunità', example: '45' },
   { key: 'opportunita_fonte', label: 'Fonte', category: 'Opportunità', example: 'Referral' },
   { key: 'opportunita_commerciale', label: 'Commerciale', category: 'Opportunità', example: 'Marco Bianchi' },
   { key: 'opportunita_prodotti', label: 'Prodotti Proposti', category: 'Opportunità', example: '3x TASKalfa 3253ci, 2x ECOSYS M5526cdn' },
   { key: 'opportunita_note', label: 'Note', category: 'Opportunità', example: 'Preferisce soluzioni green' },
   { key: 'opportunita_competitor', label: 'Competitor', category: 'Opportunità', example: 'Xerox' },
 
   // ═══════════════════════════════════════════════════════════
   // INTERVENTO - 15 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'intervento_data', label: 'Data Intervento', category: 'Intervento', example: '15/01/2024' },
   { key: 'intervento_ora_inizio', label: 'Ora Inizio', category: 'Intervento', example: '10:30' },
   { key: 'intervento_ora_fine', label: 'Ora Fine', category: 'Intervento', example: '12:00' },
   { key: 'intervento_durata', label: 'Durata (ore)', category: 'Intervento', example: '1.5' },
   { key: 'intervento_tecnico', label: 'Tecnico', category: 'Intervento', example: 'Luigi Bianchi' },
   { key: 'intervento_tipo', label: 'Tipo', category: 'Intervento', example: 'On-site' },
   { key: 'intervento_descrizione', label: 'Descrizione', category: 'Intervento', example: 'Manutenzione ordinaria' },
   { key: 'intervento_attivita', label: 'Attività Svolte', category: 'Intervento', example: 'Pulizia testine, sostituzione rulli' },
   { key: 'intervento_esito', label: 'Esito', category: 'Intervento', example: 'Completato con successo' },
   { key: 'intervento_note', label: 'Note Intervento', category: 'Intervento', example: 'Si consiglia sostituzione fusore entro 3 mesi' },
   { key: 'intervento_materiali', label: 'Materiali Usati', category: 'Intervento', example: 'Kit pulizia, Rulli alimentazione' },
   { key: 'intervento_costo', label: 'Costo Intervento', category: 'Intervento', example: '€ 150,00' },
   { key: 'intervento_fatturabile', label: 'Fatturabile', category: 'Intervento', example: 'No (coperto da contratto)' },
   { key: 'intervento_firma_cliente', label: 'Firmato da', category: 'Intervento', example: 'Mario Rossi' },
   { key: 'intervento_valutazione', label: 'Valutazione Cliente', category: 'Intervento', example: '⭐⭐⭐⭐⭐ (5/5)' },
 
   // ═══════════════════════════════════════════════════════════
   // AZIENDA (operatore) - 12 variabili
   // ═══════════════════════════════════════════════════════════
   { key: 'azienda_nome', label: 'Nome Azienda', category: 'Azienda', example: 'CN Solution' },
   { key: 'azienda_email', label: 'Email Azienda', category: 'Azienda', example: 'info@cnsolution.it' },
   { key: 'azienda_pec', label: 'PEC Azienda', category: 'Azienda', example: 'cnsolution@pec.it' },
   { key: 'azienda_telefono', label: 'Telefono', category: 'Azienda', example: '+39 02 1234567' },
   { key: 'azienda_indirizzo', label: 'Indirizzo', category: 'Azienda', example: 'Via Milano 100, 20100 Milano' },
   { key: 'azienda_partita_iva', label: 'Partita IVA', category: 'Azienda', example: 'IT12345678901' },
   { key: 'azienda_whatsapp', label: 'WhatsApp', category: 'Azienda', example: '+39 333 1234567' },
   { key: 'azienda_website', label: 'Sito Web', category: 'Azienda', example: 'www.cnsolution.it' },
   { key: 'azienda_link_portale', label: 'Link Portale', category: 'Azienda', example: 'https://portale.cnsolution.it' },
   { key: 'azienda_link_assistenza', label: 'Link Assistenza', category: 'Azienda', example: 'https://assistenza.cnsolution.it' },
   { key: 'azienda_orari', label: 'Orari Apertura', category: 'Azienda', example: 'Lun-Ven 9:00-18:00' },
   { key: 'azienda_social_linkedin', label: 'LinkedIn', category: 'Azienda', example: 'linkedin.com/company/cnsolution' },
];

export const BLOCK_DEFINITIONS: Record<BlockType, { label: string; icon: string; defaultContent: BlockContent; defaultSettings: BlockSettings }> = {
  'text': {
    label: 'Testo',
    icon: 'Type',
    defaultContent: { text: 'Inserisci il tuo testo qui...' },
    defaultSettings: { alignment: 'left', padding: 16 }
  },
  'heading': {
    label: 'Titolo',
    icon: 'Heading',
    defaultContent: { text: 'Titolo Sezione' },
    defaultSettings: { alignment: 'left', fontSize: 'large', fontWeight: 'bold', padding: 16 }
  },
  'image': {
    label: 'Immagine',
    icon: 'Image',
    defaultContent: { imageUrl: '', imageAlt: 'Immagine' },
    defaultSettings: { alignment: 'center', padding: 16 }
  },
  'button': {
    label: 'Bottone CTA',
    icon: 'MousePointer',
    defaultContent: { buttonText: 'Clicca qui', buttonUrl: '#' },
    defaultSettings: { alignment: 'center', padding: 16, borderRadius: 8 }
  },
  'divider': {
    label: 'Linea Separatore',
    icon: 'Minus',
    defaultContent: {},
    defaultSettings: { padding: 8 }
  },
  'spacer': {
    label: 'Spaziatura',
    icon: 'MoveVertical',
    defaultContent: {},
    defaultSettings: { padding: 32 }
  },
  'highlight-box': {
    label: 'Box Evidenza',
    icon: 'AlertCircle',
    defaultContent: { text: '⚠️ Informazione importante' },
    defaultSettings: { backgroundColor: '#FEF3C7', padding: 16, borderRadius: 8 }
  },
  'two-columns': {
    label: '2 Colonne',
    icon: 'Columns',
    defaultContent: { leftColumn: 'Colonna sinistra', rightColumn: 'Colonna destra' },
    defaultSettings: { padding: 16 }
  },
  'social': {
    label: 'Social + Contatti',
    icon: 'Share2',
    defaultContent: { 
      socialLinks: [
        { type: 'facebook', url: '#' },
        { type: 'linkedin', url: '#' },
        { type: 'whatsapp', url: '#' }
      ]
    },
    defaultSettings: { alignment: 'center', padding: 16 }
  },
  'signature': {
    label: 'Firma',
    icon: 'PenTool',
    defaultContent: { 
      html: `<p style="margin: 0;"><strong>CN Solution</strong></p>
<p style="margin: 4px 0; font-size: 14px; color: #666;">Assistenza Tecnica e IT</p>
<p style="margin: 4px 0; font-size: 13px; color: #888;">Tel: +39 02 1234567 | Email: info@cnsolution.it</p>`
    },
    defaultSettings: { padding: 16 }
  },
  'order-summary': {
    label: 'Riepilogo',
    icon: 'ClipboardList',
    defaultContent: {
      rows: [
        { cells: ['Descrizione', 'Quantità', 'Prezzo'] },
        { cells: ['Servizio 1', '1', '€ 100,00'] },
        { cells: ['Totale', '', '€ 100,00'] }
      ]
    },
    defaultSettings: { padding: 16 }
  },
  'table': {
    label: 'Tabella',
    icon: 'Table',
    defaultContent: {
      rows: [
        { cells: ['Colonna 1', 'Colonna 2'] },
        { cells: ['Valore 1', 'Valore 2'] }
      ]
    },
    defaultSettings: { padding: 16 }
   },
   // ═══════════════════════════════════════════════════════════
   // SMART BLOCKS - Blocchi preconfigurati con variabili CRM
   // ═══════════════════════════════════════════════════════════
   'ticket-summary': {
     label: 'Riepilogo Ticket',
     icon: 'FileText',
     defaultContent: {
       html: `<table style="width: 100%; border-collapse: collapse;">
 <tr style="background: #F3F4F6;"><th style="padding: 8px; text-align: left; border: 1px solid #E5E7EB;">Ticket</th><td style="padding: 8px; border: 1px solid #E5E7EB;"><strong>{{ticket_numero}}</strong></td></tr>
 <tr><th style="padding: 8px; text-align: left; border: 1px solid #E5E7EB;">Oggetto</th><td style="padding: 8px; border: 1px solid #E5E7EB;">{{ticket_oggetto}}</td></tr>
 <tr style="background: #F3F4F6;"><th style="padding: 8px; text-align: left; border: 1px solid #E5E7EB;">Priorità</th><td style="padding: 8px; border: 1px solid #E5E7EB;">{{ticket_priorita}}</td></tr>
 <tr><th style="padding: 8px; text-align: left; border: 1px solid #E5E7EB;">Stato</th><td style="padding: 8px; border: 1px solid #E5E7EB;">{{ticket_stato}}</td></tr>
 <tr style="background: #F3F4F6;"><th style="padding: 8px; text-align: left; border: 1px solid #E5E7EB;">Tecnico</th><td style="padding: 8px; border: 1px solid #E5E7EB;">{{ticket_tecnico_nome}}</td></tr>
 <tr><th style="padding: 8px; text-align: left; border: 1px solid #E5E7EB;">Macchina</th><td style="padding: 8px; border: 1px solid #E5E7EB;">{{macchina_marca}} {{macchina_modello}}</td></tr>
 </table>`
     },
     defaultSettings: { padding: 16, backgroundColor: '#FFFFFF' }
   },
   'mps-status': {
     label: 'Stato MPS',
     icon: 'Activity',
     defaultContent: {
       html: `<div style="background: linear-gradient(135deg, #EEF2FF 0%, #E0E7FF 100%); border-radius: 12px; padding: 20px;">
 <h3 style="margin: 0 0 16px 0; color: #4338CA;">📊 Stato Dispositivo: {{mps_stato}}</h3>
 <table style="width: 100%;">
   <tr>
     <td style="padding: 8px 0;"><strong>Contatori</strong></td>
     <td style="text-align: right;">B/N: {{mps_contatore_bn}} | Colore: {{mps_contatore_colore}}</td>
   </tr>
   <tr>
     <td style="padding: 8px 0;"><strong>Toner Nero</strong></td>
     <td style="text-align: right;">{{mps_toner_nero}}</td>
   </tr>
   <tr>
     <td style="padding: 8px 0;"><strong>Toner Ciano</strong></td>
     <td style="text-align: right;">{{mps_toner_ciano}}</td>
   </tr>
   <tr>
     <td style="padding: 8px 0;"><strong>Toner Magenta</strong></td>
     <td style="text-align: right;">{{mps_toner_magenta}}</td>
   </tr>
   <tr>
     <td style="padding: 8px 0;"><strong>Toner Giallo</strong></td>
     <td style="text-align: right;">{{mps_toner_giallo}}</td>
   </tr>
 </table>
 <p style="margin: 12px 0 0 0; font-size: 12px; color: #6366F1;">Ultimo aggiornamento: {{mps_ultimo_aggiornamento}}</p>
 </div>`
     },
     defaultSettings: { padding: 16 }
   },
   'client-info': {
     label: 'Dati Cliente',
     icon: 'Building2',
     defaultContent: {
       html: `<div style="border-left: 4px solid #2563EB; padding-left: 16px;">
 <h3 style="margin: 0 0 12px 0; color: #1E40AF;">{{cliente_ragione_sociale}}</h3>
 <p style="margin: 4px 0; font-size: 14px;">📍 {{cliente_indirizzo_legale}}</p>
 <p style="margin: 4px 0; font-size: 14px;">📧 {{cliente_email}}</p>
 <p style="margin: 4px 0; font-size: 14px;">📞 {{cliente_telefono}}</p>
 <p style="margin: 4px 0; font-size: 14px;">🏢 P.IVA: {{cliente_partita_iva}}</p>
 </div>`
     },
     defaultSettings: { padding: 16 }
   },
   'contract-details': {
     label: 'Dettagli Contratto',
     icon: 'FileContract',
     defaultContent: {
       html: `<table style="width: 100%; border-collapse: collapse; background: #F0FDF4; border-radius: 8px;">
 <tr><td colspan="2" style="padding: 12px; background: #166534; color: white; border-radius: 8px 8px 0 0;"><strong>📋 Contratto {{contratto_numero}}</strong></td></tr>
 <tr><td style="padding: 10px; width: 40%;">Tipo</td><td style="padding: 10px;"><strong>{{contratto_tipo}}</strong></td></tr>
 <tr style="background: #DCFCE7;"><td style="padding: 10px;">Stato</td><td style="padding: 10px;"><strong>{{contratto_stato}}</strong></td></tr>
 <tr><td style="padding: 10px;">Canone</td><td style="padding: 10px;"><strong>{{contratto_canone_mensile}}/mese</strong></td></tr>
 <tr style="background: #DCFCE7;"><td style="padding: 10px;">Copie B/N incluse</td><td style="padding: 10px;">{{contratto_copie_incluse_bn}}</td></tr>
 <tr><td style="padding: 10px;">Copie Colore incluse</td><td style="padding: 10px;">{{contratto_copie_incluse_colore}}</td></tr>
 <tr style="background: #DCFCE7;"><td style="padding: 10px;">SLA</td><td style="padding: 10px;">{{contratto_sla}}</td></tr>
 <tr><td style="padding: 10px;">Scadenza</td><td style="padding: 10px;"><strong>{{contratto_data_fine}}</strong> ({{contratto_giorni_scadenza}} giorni)</td></tr>
 </table>`
     },
     defaultSettings: { padding: 16 }
   },
   'quote-summary': {
     label: 'Riepilogo Preventivo',
     icon: 'Receipt',
     defaultContent: {
       html: `<div style="background: #FFFBEB; border: 2px solid #F59E0B; border-radius: 12px; padding: 20px;">
 <h3 style="margin: 0 0 16px 0; color: #B45309;">📝 Preventivo {{preventivo_numero}}</h3>
 <table style="width: 100%;">
   <tr>
     <td style="padding: 8px 0;">Macchina:</td>
     <td style="text-align: right;"><strong>{{preventivo_macchina}}</strong></td>
   </tr>
   <tr>
     <td style="padding: 8px 0;">Durata:</td>
     <td style="text-align: right;">{{preventivo_durata}}</td>
   </tr>
   <tr>
     <td style="padding: 8px 0;">Canone mensile:</td>
     <td style="text-align: right;"><strong>{{preventivo_canone_mensile}}</strong></td>
   </tr>
   <tr style="border-top: 2px solid #F59E0B;">
     <td style="padding: 12px 0; font-size: 18px;"><strong>TOTALE:</strong></td>
     <td style="text-align: right; font-size: 18px;"><strong>{{preventivo_totale}}</strong></td>
   </tr>
 </table>
 <p style="margin: 16px 0 0 0; text-align: center; font-size: 12px; color: #92400E;">Validità: {{preventivo_validita}} - Scadenza: {{preventivo_scadenza}}</p>
 </div>`
     },
     defaultSettings: { padding: 16 }
   },
   'intervention-report': {
     label: 'Rapporto Intervento',
     icon: 'ClipboardCheck',
     defaultContent: {
       html: `<div style="border: 1px solid #E5E7EB; border-radius: 8px; overflow: hidden;">
 <div style="background: #1F2937; color: white; padding: 12px 16px;">
   <strong>🔧 Rapporto Intervento - {{ticket_numero}}</strong>
 </div>
 <div style="padding: 16px;">
   <table style="width: 100%;">
     <tr><td style="padding: 6px 0; color: #6B7280;">Data:</td><td>{{intervento_data}} {{intervento_ora_inizio}} - {{intervento_ora_fine}}</td></tr>
     <tr><td style="padding: 6px 0; color: #6B7280;">Tecnico:</td><td><strong>{{intervento_tecnico}}</strong></td></tr>
     <tr><td style="padding: 6px 0; color: #6B7280;">Tipo:</td><td>{{intervento_tipo}}</td></tr>
     <tr><td style="padding: 6px 0; color: #6B7280;">Durata:</td><td>{{intervento_durata}} ore</td></tr>
   </table>
   <hr style="margin: 12px 0; border: none; border-top: 1px solid #E5E7EB;">
   <p style="margin: 0;"><strong>Attività svolte:</strong></p>
   <p style="margin: 8px 0; color: #374151;">{{intervento_attivita}}</p>
   <p style="margin: 12px 0 0 0;"><strong>Esito:</strong> {{intervento_esito}}</p>
 </div>
 <div style="background: #F3F4F6; padding: 12px 16px; text-align: right; font-size: 13px;">
   Firmato da: <strong>{{intervento_firma_cliente}}</strong>
 </div>
 </div>`
     },
     defaultSettings: { padding: 16 }
   },
   'invoice-reminder': {
     label: 'Promemoria Fattura',
     icon: 'CreditCard',
     defaultContent: {
       html: `<div style="background: linear-gradient(135deg, #FEF2F2 0%, #FEE2E2 100%); border-left: 4px solid #DC2626; border-radius: 0 8px 8px 0; padding: 20px;">
 <h3 style="margin: 0 0 12px 0; color: #991B1B;">⚠️ Promemoria Pagamento</h3>
 <table style="width: 100%;">
   <tr>
     <td style="padding: 6px 0;">Fattura n°:</td>
     <td style="text-align: right;"><strong>{{fattura_numero}}</strong></td>
   </tr>
   <tr>
     <td style="padding: 6px 0;">Data emissione:</td>
     <td style="text-align: right;">{{fattura_data}}</td>
   </tr>
   <tr>
     <td style="padding: 6px 0;">Scadenza:</td>
     <td style="text-align: right;"><strong style="color: #DC2626;">{{fattura_scadenza}}</strong></td>
   </tr>
   <tr style="border-top: 2px solid #FECACA; margin-top: 8px;">
     <td style="padding: 12px 0; font-size: 18px;"><strong>Importo dovuto:</strong></td>
     <td style="text-align: right; font-size: 18px;"><strong>{{fattura_importo}}</strong></td>
   </tr>
 </table>
 <p style="margin: 16px 0 8px 0; font-size: 13px;">Metodo di pagamento: {{fattura_metodo_pagamento}}</p>
 <p style="margin: 0; font-size: 13px;">IBAN: <code style="background: white; padding: 2px 6px; border-radius: 4px;">{{fattura_iban}}</code></p>
 </div>`
     },
     defaultSettings: { padding: 16 }
   }
};

export const PRESET_TEMPLATES = [
  {
    id: 'follow-up-preventivo',
    name: 'Follow-up Preventivo',
    description: 'Email di follow-up dopo invio preventivo',
    category: 'commercial',
    subject: 'Preventivo {{numero_preventivo}} - Attendiamo vostro riscontro',
    blocks: [] as EmailBlock[]
  },
  {
    id: 'conferma-intervento',
    name: 'Conferma Intervento',
    description: 'Conferma appuntamento intervento tecnico',
    category: 'ticket',
    subject: 'Conferma intervento del {{data_intervento}}',
    blocks: [] as EmailBlock[]
  },
  {
    id: 'scadenza-contratto',
    name: 'Scadenza Contratto',
    description: 'Avviso scadenza e rinnovo contratto',
    category: 'contract',
    subject: 'Contratto {{numero_contratto}} in scadenza',
    blocks: [] as EmailBlock[]
  },
  {
    id: 'ticket-aperto',
    name: 'Ticket Aperto',
    description: 'Conferma apertura ticket assistenza',
    category: 'ticket',
    subject: '🎫 Ticket #{{numero_ticket}} - Richiesta ricevuta',
    blocks: [] as EmailBlock[]
  },
  {
    id: 'ticket-chiuso',
    name: 'Ticket Chiuso',
    description: 'Conferma chiusura ticket',
    category: 'ticket',
    subject: '✅ Ticket #{{numero_ticket}} - Intervento completato',
    blocks: [] as EmailBlock[]
  },
  {
    id: 'promo-servizi',
    name: 'Promo Servizi IT',
    description: 'Comunicazione promozionale servizi',
    category: 'promotional',
    subject: 'Offerta speciale per {{azienda}}',
    blocks: [] as EmailBlock[]
  }
];

export const BRAND_COLORS = {
  primary: '#2563EB',
  secondary: '#1E40AF',
  accent: '#3B82F6',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  dark: '#1F2937',
  light: '#F3F4F6',
  white: '#FFFFFF'
};
