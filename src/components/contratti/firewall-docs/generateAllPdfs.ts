import jsPDF from "jspdf";
import JSZip from "jszip";
import {
  setupPage, drawHeader, drawSectionTitle, drawKeyValue, drawKeyValueRow, drawTable,
  drawSignatureBlock, checkPage, drawParagraph, loadLogo, val,
  drawBulletList, drawInfoBox, addFooter, drawTextArea, drawDivider, drawArticleTitle,
} from "./pdfStyles";

export interface FirewallPdfData {
  contract: any;
  client: any;
  company: any;
  machines: any[];
  credentials: any[];
  networkConfigs: any[];
  contacts: any[];
  technicians: any[];
  checklistItems: any[];
  termination: any;
}

type LogoData = { base64: string; ratio: number } | null;
type PdfGenerator = (data: FirewallPdfData, logo: LogoData) => jsPDF;

const fmtDate = (d?: string | null) => d ? new Date(d).toLocaleDateString("it-IT") : "___/___/______";
const v = (s?: string | null, w = 25) => val(s, w);
const cNum = (data: FirewallPdfData) => v(data.contract.contract_number, 12);

// SLA fallback defaults
const slaHours = (data: FirewallPdfData) => ({
  critical: data.contract.sla_critical_hours || data.contract.firewall_sla_critical_hours || 4,
  medium: data.contract.sla_medium_hours || data.contract.firewall_sla_medium_hours || 8,
  low: data.contract.sla_low_hours || data.contract.firewall_sla_low_hours || 24,
});

// Foro competente — default Napoli
const foroCompetente = (data: FirewallPdfData) =>
  data.contract.foro_competente || data.contract.firewall_foro_competente || "Napoli";

// Canone label based on billing frequency
const FREQ_LABELS: Record<string, string> = {
  mensile: "Mensile", trimestrale: "Trimestrale",
  semestrale: "Semestrale", annuale: "Annuale",
};
const FREQ_MULTIPLIERS: Record<string, number> = {
  mensile: 1, trimestrale: 3, semestrale: 6, annuale: 12,
};
function getCanoneInfo(data: FirewallPdfData) {
  const freq = data.contract.fee_billing_frequency || "mensile";
  const mult = FREQ_MULTIPLIERS[freq] || 1;
  const label = FREQ_LABELS[freq] || "Mensile";
  const monthly = data.contract.monthly_fee;
  const amount = monthly ? (monthly * mult).toFixed(2) : null;
  return { freq, mult, label, amount, monthly };
}

function getSede(data: FirewallPdfData): string {
  const mifAddr = data.machines?.[0]?.machine?.installation_address;
  if (mifAddr) return mifAddr;
  return data.client?.legal_address || "";
}

/** Compact parti contrattuali — 3 rows */
function drawParti(doc: jsPDF, y: number, data: FirewallPdfData): number {
  const sede = getSede(data);
  y = drawSectionTitle(doc, y, "PARTI CONTRATTUALI");
  y = drawKeyValueRow(doc, y, "Fornitore", v(data.company?.name), "Sede", v(data.company?.address));
  y = drawKeyValueRow(doc, y, "Cliente", v(data.client?.company_name), "Sede operativa", v(sede));
  y = drawKeyValueRow(doc, y, "P.IVA", v(data.client?.vat_number), "Contratto N°", cNum(data));
  return y + 1;
}

function drawCrossRef(doc: jsPDF, y: number, text: string): number {
  y = checkPage(doc, y, 6);
  doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); doc.setTextColor(0, 74, 147);
  const pw = doc.internal.pageSize.getWidth();
  const lines = doc.splitTextToSize(`▸ ${text}`, pw - 24);
  doc.text(lines[0], 16, y);
  doc.setFont("helvetica", "normal"); doc.setTextColor(0, 0, 0);
  return y + 3.5;
}

// ========== DOC 00 - Indice ==========
function gen00Indice(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "INDICE PACCHETTO DOCUMENTALE", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);
  y = drawKeyValueRow(doc, y, "Data emissione", fmtDate(data.contract.start_date), "Validità", data.contract.duration_months ? `${data.contract.duration_months} mesi` : "______ mesi");
  y += 1;
  y = drawSectionTitle(doc, y, "ELENCO DOCUMENTI INCLUSI");
  const docs = [
    ["00", "Indice Pacchetto Documentale", "Riepilogo"],
    ["01", "Contratto Assistenza Firewall Remota", "Accordo"],
    ["02", "All. A — Nomina Resp. Trattamento GDPR", "Privacy"],
    ["03", "All. B — Registro Amministratori di Sistema", "Compliance"],
    ["04", "All. C — Procedura Operativa Accessi Remoti", "Operativo"],
    ["05", "All. D — Procedura Incidenti e Data Breach", "Sicurezza"],
    ["06", "All. E — Checklist Attivazione e Verifica", "Operativo"],
    ["07", "Verbale di Presa in Carico Iniziale", "Operativo"],
    ["08", "Modulo Autorizzazione Modifiche Firewall", "Change Mgmt"],
    ["09", "Elenco Tecnici e Subfornitori Autorizzati", "Personale"],
    ["10", "Verbale di Cessazione Servizio", "Chiusura"],
    ["11", "All. F — Gestione Accessi Firewall", "Sicurezza"],
    ["12", "Verbale di Installazione Firewall", "Operativo"],
  ];
  y = drawTable(doc, y, ["#", "Documento", "Cat."], docs, [10, 120, 30]);
  y += 2;
  y = drawInfoBox(doc, y, "Il presente pacchetto è parte integrante del contratto di assistenza firewall remota. Tutti i documenti devono essere conservati per tutta la durata del contratto e per i 10 anni successivi alla cessazione.");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-00 | ${v(data.contract.contract_number, 10)}`);
  return doc;
}

// ========== DOC 01 - Contratto Assistenza Firewall (COMPLETO) ==========
function gen01Contratto(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  const sede = getSede(data);
  let y = drawHeader(doc, "CONTRATTO DI ASSISTENZA FIREWALL REMOTA", `Rif. ${cNum(data)}`, logo);

  // PARTI CONTRATTUALI
  y = drawSectionTitle(doc, y, "PARTI CONTRATTUALI");
  y = drawKeyValueRow(doc, y, "Fornitore", v(data.company?.name), "Sede", v(data.company?.address));
  y = drawKeyValueRow(doc, y, "Cliente", v(data.client?.company_name), "Sede Legale", v(data.client?.legal_address));
  y = drawKeyValueRow(doc, y, "Sede Operativa (MIF)", v(sede), "PEC", v(data.client?.pec));
  y = drawKeyValueRow(doc, y, "P.IVA", v(data.client?.vat_number), "C.F.", v(data.client?.fiscal_code));
  y += 2;

  // PREMESSE
  y = drawSectionTitle(doc, y, "PREMESSE");
  y = drawBulletList(doc, y, [
    "CN Solution fornisce servizi professionali ICT e di sicurezza informatica anche mediante accesso remoto ai sistemi del Cliente.",
    "Il Cliente intende acquistare un servizio annuale limitato alla gestione da remoto dell'apparato firewall e dei servizi espressamente inclusi.",
    "Le Parti riconoscono che eventuali accessi a sistemi, log o informazioni del Cliente devono avvenire nel rispetto delle istruzioni documentate del Cliente, della normativa privacy applicabile e delle misure di sicurezza concordate.",
  ]);
  y += 1;

  // APPARATI
  y = drawSectionTitle(doc, y, "APPARATI OGGETTO DEL CONTRATTO");
  if (data.machines.length > 0) {
    const machRows = data.machines.map(m => [v(m.machine?.brand, 8), v(m.machine?.model, 8), v(m.machine?.serial_number, 10), v(m.machine?.installation_address, 12)]);
    y = drawTable(doc, y, ["Marca", "Modello", "S/N", "Ubicazione"], machRows, [28, 35, 40, 55]);
  } else {
    y = drawTable(doc, y, ["Marca", "Modello", "S/N", "Ubicazione"], [["______", "______", "________", "__________"]], [28, 35, 40, 55]);
  }

  // ART 1
  y = drawArticleTitle(doc, y, "Art. 1 — Oggetto del contratto");
  y = drawParagraph(doc, y, "CN Solution fornisce al Cliente, per la durata del presente contratto, assistenza tecnica esclusivamente da remoto relativa alla configurazione, manutenzione ordinaria, troubleshooting, aggiornamenti configurativi e supporto operativo del firewall e dei soli servizi espressamente indicati nell'allegato tecnico.");
  y = drawParagraph(doc, y, "Sono inclusi, se espressamente previsti nell'offerta, l'analisi iniziale di configurazione, la verifica delle policy, la gestione delle VPN, la revisione delle regole, il supporto su NAT, routing, oggetti, profili di sicurezza, log essenziali e disponibilita del servizio.");
  y = drawParagraph(doc, y, "Il servizio non comporta presidio continuativo, monitoraggio H24, SOC, presa in carico generale dell'intera infrastruttura IT del Cliente, ne assunzione del ruolo di responsabile unico della sicurezza informatica del Cliente, salvo diverso accordo scritto.");

  // ART 2
  y = drawArticleTitle(doc, y, "Art. 2 — Modalita di erogazione");
  y = drawParagraph(doc, y, "Il servizio e erogato solo da remoto mediante canali sicuri concordati tra le Parti, preferibilmente VPN dedicata, accesso amministrativo nominativo, MFA ove disponibile, connessione cifrata e registrazione degli accessi.");
  y = drawParagraph(doc, y, "Ogni intervento deve essere aperto tramite ticket, e-mail o altro canale tracciabile definito nell'allegato procedurale. Le richieste provenienti da soggetti non autorizzati possono essere sospese fino a conferma del referente del Cliente.");
  y = drawParagraph(doc, y, "CN Solution potra operare nei soli limiti dei privilegi tecnici assegnati dal Cliente e delle istruzioni documentate ricevute.");

  // ART 3
  y = drawArticleTitle(doc, y, "Art. 3 — Referenti autorizzati e richieste valide");
  y = drawParagraph(doc, y, "Il Cliente nomina per iscritto uno o piu referenti autorizzati a richiedere attivita, approvare modifiche e ricevere report, con indicazione di nome, ruolo, e-mail e numero di telefono.");
  y = drawParagraph(doc, y, "In assenza di conferma da parte di un referente autorizzato, CN Solution puo rifiutare o sospendere modifiche che comportino rischio, apertura porte, cambi di instradamento, esposizione di servizi, disattivazione controlli di sicurezza o variazioni sostanziali della policy firewall.");
  y = drawCrossRef(doc, y, "Elenco referenti autorizzati: vedi Allegato C sez. 4 (DOC-04)");

  // TABELLA REFERENTI
  if (data.contacts.length > 0) {
    const cRows = data.contacts.map(c => [v(c.name, 12), v(c.role, 8), v(c.email, 18), v(c.phone, 10)]);
    y = drawTable(doc, y, ["Nome", "Ruolo", "Email", "Telefono"], cRows, [40, 25, 50, 35]);
  }

  // ART 4
  y = drawArticleTitle(doc, y, "Art. 4 — Change management");
  y = drawParagraph(doc, y, "Le modifiche ordinarie devono essere precedute, ove tecnicamente possibile, da richiesta tracciata, descrizione dell'intervento, valutazione di impatto, eventuale finestra operativa e piano di rollback.");
  y = drawParagraph(doc, y, "Prima di ogni modifica sostanziale CN Solution effettuera, ove possibile, esportazione o backup della configurazione corrente e ne annotera data e ora nel ticket.");
  y = drawParagraph(doc, y, "Le modifiche urgenti per contenimento incidenti o ripristino del servizio potranno essere effettuate con iter abbreviato, fermo restando l'obbligo di verbalizzazione successiva nel report di chiusura.");
  y = drawCrossRef(doc, y, "Modulo autorizzazione modifiche: vedi DOC-08");

  // ART 5
  y = drawArticleTitle(doc, y, "Art. 5 — Attivita escluse");
  y = drawParagraph(doc, y, "Sono escluse, salvo specifica offerta separata: attivita on-site; cablaggi; sostituzione apparati; consulenza generale sull'intera rete; interventi su server, endpoint, Wi-Fi, switch, posta, backup, domini, centralini, software applicativi o servizi cloud non indicati nel perimetro.");
  y = drawParagraph(doc, y, "Sono altresi escluse analisi forensi, penetration test, SOC/MDR, presidio 24/7, gestione incident response avanzata, formazione utenti, redazione completa della documentazione privacy del Cliente e adeguamenti normativi non espressamente inclusi.");

  // ART 6
  y = drawArticleTitle(doc, y, "Art. 6 — Interventi on-site");
  y = drawParagraph(doc, y, "L'eventuale assistenza on-site non e compresa nel presente pacchetto annuale e sara fatturata separatamente secondo il listino tecnico vigente di CN Solution, salvo diverso accordo scritto.");
  y = drawParagraph(doc, y, "Rientrano tra gli interventi on-site, a titolo esemplificativo, accessi fisici in sede, sostituzione apparati, verifiche locali di rete, collegamenti, cablaggi, riavvii fisici, installazioni hardware e ogni altra attivita non eseguibile da remoto.");

  // ART 7
  y = drawArticleTitle(doc, y, "Art. 7 — Obblighi del Cliente");
  y = drawParagraph(doc, y, "Il Cliente resta responsabile delle decisioni aziendali, della liceita dei trattamenti svolti tramite i propri sistemi, della correttezza delle istruzioni impartite, dei backup, della continuita dei collegamenti, del rinnovo delle licenze e della custodia fisica e logica dei propri ambienti.");
  y = drawParagraph(doc, y, "Il Cliente garantisce di avere titolo per autorizzare gli accessi di CN Solution, di informare i propri utenti interni secondo la normativa applicabile e di mantenere attive le misure minime concordate: account nominativi, MFA ove disponibile, segmentazione, backup e referenti aggiornati.");
  y = drawParagraph(doc, y, "Il Cliente si impegna a comunicare tempestivamente malfunzionamenti, anomalie, sospetti incidenti o richieste di terzi che possano influire sul firewall o sui log.");

  // ART 8
  y = drawArticleTitle(doc, y, "Art. 8 — Privacy, accessi remoti e riservatezza");
  y = drawParagraph(doc, y, "Quando, nell'erogazione del servizio, CN Solution puo accedere a dati personali trattati dal Cliente, il Cliente opera quale Titolare del trattamento e CN Solution quale Responsabile del trattamento nei limiti dell'allegato privacy ex art. 28 GDPR.");
  y = drawParagraph(doc, y, "I tecnici di CN Solution autorizzati all'accesso operano con vincolo di riservatezza e secondo il principio di minimizzazione e least privilege.");
  y = drawParagraph(doc, y, "L'elenco degli amministratori di sistema / tecnici con privilegi elevati, gli ambiti operativi e le regole di logging sono disciplinati dall'allegato dedicato.");
  y = drawCrossRef(doc, y, "Nomina GDPR: vedi Allegato A (DOC-02) — Amministratori: vedi Allegato B (DOC-03)");

  // ART 9
  y = drawArticleTitle(doc, y, "Art. 9 — Tracciabilita e reportistica");
  y = drawParagraph(doc, y, "CN Solution registra gli interventi mediante ticket o registro attivita riportando almeno: data, ora, tecnico incaricato, richiesta ricevuta, attivita svolte, eventuale modifica effettuata, esito, backup/rollback disponibili e chiusura.");
  y = drawParagraph(doc, y, "Su richiesta del Cliente, CN Solution mette a disposizione report riepilogativi periodici nei limiti dei dati tecnicamente disponibili e compatibilmente con la riservatezza e la sicurezza dei sistemi.");

  // ART 10
  y = drawArticleTitle(doc, y, "Art. 10 — Incidenti di sicurezza e data breach");
  y = drawParagraph(doc, y, "Qualora CN Solution rilevi o sospetti un incidente di sicurezza o una possibile violazione di dati personali durante l'erogazione del servizio, informera tempestivamente il Cliente secondo la procedura allegata, fornendo gli elementi tecnici disponibili e collaborando al contenimento.");
  y = drawParagraph(doc, y, "Resta in capo al Cliente, quale titolare, la valutazione finale circa gli eventuali obblighi di notifica alle autorita e agli interessati, salvo quanto diversamente imposto dalla legge.");
  y = drawCrossRef(doc, y, "Procedura incidenti e data breach: vedi Allegato D (DOC-05)");

  // ART 11
  y = drawArticleTitle(doc, y, "Art. 11 — Corrispettivo, extra e sospensione");
  const ci = getCanoneInfo(data);
  const canoneText = ci.amount ? `Euro ${ci.amount}` : "Euro ________";
  y = drawParagraph(doc, y, `Il corrispettivo ${ci.label.toLowerCase()} del pacchetto remoto e pari a ${canoneText} oltre IVA, da fatturarsi con cadenza ${ci.label.toLowerCase()} secondo le modalita concordate in offerta.`);
  y = drawParagraph(doc, y, "Sono extra, e saranno fatturati separatamente, tutte le attivita fuori perimetro, i progetti straordinari, gli interventi urgenti oltre fascia oraria pattuita, gli on-site e le attivita richieste da terzi non previste dal presente contratto.");
  y = drawParagraph(doc, y, "CN Solution puo sospendere il servizio in caso di mancato pagamento, rischio grave per la sicurezza, assenza di canali sicuri di accesso, violazione delle misure minime concordate o richieste incompatibili con legge, contratto o buona pratica tecnica.");

  // CONDIZIONI ECONOMICHE
  y = drawSectionTitle(doc, y, "CONDIZIONI ECONOMICHE E SLA");
  y = drawKeyValueRow(doc, y, `Canone ${ci.label}`, ci.amount ? `Euro ${ci.amount}` : "Euro ________", "Durata", data.contract.duration_months ? `${data.contract.duration_months} mesi` : "______ mesi");
  y = drawKeyValueRow(doc, y, "Decorrenza", fmtDate(data.contract.start_date), "Scadenza", fmtDate(data.contract.end_date));
  const sla = slaHours(data);
  y = drawTable(doc, y, ["Priorita", "Descrizione", "Presa in Carico"],
    [
      ["Critico", "Servizio non disponibile / blocco totale", `${sla.critical}h lavorative`],
      ["Medio", "Funzionalita degradata", `${sla.medium}h lavorative`],
      ["Basso", "Richiesta informativa / modifica", `${sla.low}h lavorative`],
    ], [25, 75, 40]);

  // ART 12
  y = drawArticleTitle(doc, y, "Art. 12 — Limitazione di responsabilita");
  y = drawParagraph(doc, y, "CN Solution esegue le attivita con diligenza professionale ma non garantisce l'assenza assoluta di incidenti, intrusioni, downtime, vulnerabilita zero-day o errori di terzi.");
  y = drawParagraph(doc, y, "Salvo dolo o colpa grave e nei limiti inderogabili di legge, CN Solution non risponde di danni indiretti, perdita di profitto, perdita di opportunita, fermo operativo, perdita di dati imputabile a mancanza di backup, indisponibilita di connettivita o malfunzionamenti di sistemi terzi.");
  y = drawParagraph(doc, y, "Fermo quanto inderogabilmente previsto dalla legge, la responsabilita complessiva di CN Solution derivante dal presente contratto e limitata all'importo del corrispettivo annuale effettivamente pagato dal Cliente nei dodici mesi precedenti l'evento dannoso.");

  // ART 13
  y = drawArticleTitle(doc, y, "Art. 13 — Durata, rinnovo e recesso");
  y = drawParagraph(doc, y, "Il contratto ha durata di 12 mesi dalla data di attivazione indicata nel verbale iniziale o nella prima data utile di presa in carico e si rinnova automaticamente di ulteriori 12 mesi salvo disdetta scritta da inviarsi almeno 30 giorni prima della scadenza.");
  y = drawParagraph(doc, y, "Ciascuna Parte puo recedere per giusta causa con effetto immediato. In caso di recesso del Cliente senza giusta causa nel corso dell'annualita gia avviata, restano dovuti i corrispettivi maturati e le attivita gia eseguite.");

  // ART 14
  y = drawArticleTitle(doc, y, "Art. 14 — Disposizioni finali");
  y = drawParagraph(doc, y, "Formano parte integrante del contratto: Allegato A - Nomina a responsabile del trattamento; Allegato B - Amministratori di sistema; Allegato C - Procedura operativa accessi remoti e change management; Allegato D - Gestione incidenti e data breach; Allegato E - Checklist attivazione e verifica annuale.");
  y = drawParagraph(doc, y, "Ogni modifica del presente contratto deve risultare da atto scritto. Per quanto non espressamente previsto si applica la normativa italiana ed europea vigente.");

  // FORO COMPETENTE
  y = drawArticleTitle(doc, y, "Foro competente");
  y = drawParagraph(doc, y, `Per qualsiasi controversia sara competente il Foro di ${foroCompetente(data)}, salvo diverso foro inderogabile previsto dalla legge.`);

  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-01 | Contratto ${v(data.contract.contract_number, 10)}`);
  return doc;
}

// ========== DOC 02 - Nomina GDPR ==========
function gen02NominaGDPR(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "ALLEGATO A — NOMINA RESPONSABILE DEL TRATTAMENTO", "Art. 28 Reg. UE 2016/679 (GDPR)", logo);
  y = drawParti(doc, y, data);

  y = drawSectionTitle(doc, y, "TITOLARE DEL TRATTAMENTO");
  y = drawKeyValueRow(doc, y, "Ragione Sociale", v(data.client?.company_name), "P.IVA", v(data.client?.vat_number));
  y = drawKeyValue(doc, y, "Sede Legale", v(data.client?.legal_address));

  y = drawSectionTitle(doc, y, "RESPONSABILE DEL TRATTAMENTO");
  y = drawKeyValueRow(doc, y, "Ragione Sociale", v(data.company?.name), "Sede", v(data.company?.address));
  y += 1;

  y = drawSectionTitle(doc, y, "OGGETTO E FINALITÀ");
  y = drawParagraph(doc, y, "Il Titolare nomina CN Solution S.R.L. quale Responsabile del trattamento dei dati personali, limitatamente alle attività di gestione, monitoraggio e manutenzione degli apparati firewall oggetto del contratto.");

  y = drawSectionTitle(doc, y, "OBBLIGHI DEL RESPONSABILE");
  y = drawBulletList(doc, y, [
    "Trattare i dati solo su istruzione documentata del Titolare",
    "Garantire la riservatezza delle persone autorizzate al trattamento",
    "Adottare le misure di sicurezza richieste dall'art. 32 del GDPR",
    "Non ricorrere a sub-responsabili senza autorizzazione scritta",
    "Assistere il Titolare per gli obblighi artt. 32-36 del GDPR",
    "Fornire le informazioni necessarie per dimostrare la conformità",
    "A fine servizio, cancellare o restituire i dati secondo le istruzioni",
  ]);

  y = drawCrossRef(doc, y, "Amministratori di Sistema: vedi Allegato B (DOC-03)");
  y += 1;
  y = drawSectionTitle(doc, y, "DURATA");
  y = drawParagraph(doc, y, "La presente nomina ha validità per tutta la durata del contratto di assistenza e cessa automaticamente alla sua scadenza o risoluzione anticipata.");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-02 | Allegato A — GDPR`);
  return doc;
}

// ========== DOC 03 - Amministratori ==========
function gen03Amministratori(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "ALLEGATO B — REGISTRO AMMINISTRATORI DI SISTEMA", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);
  y = drawInfoBox(doc, y, "Registro redatto ai sensi del Provvedimento del Garante Privacy del 27/11/2008. Le attività degli amministratori sono soggette a verifica almeno annuale.");

  y = drawSectionTitle(doc, y, "AMMINISTRATORI DESIGNATI");
  const activeTech = data.technicians.filter(t => t.is_active);
  if (activeTech.length > 0) {
    const techRows = activeTech.map(t => [v(t.name, 10), v(t.role, 7), v(t.perimeter, 8), v(t.privilege_level, 7), fmtDate(t.start_date), t.mfa_enabled ? "Sì" : "No"]);
    y = drawTable(doc, y, ["Nome", "Ruolo", "Perimetro", "Privilegio", "Nomina", "MFA"], techRows, [32, 22, 28, 22, 22, 14]);
  } else {
    y = drawTable(doc, y, ["Nome", "Ruolo", "Perimetro", "Privilegio", "Nomina", "MFA"],
      [["__________", "______", "________", "______", "___/___/___", "☐"],
       ["__________", "______", "________", "______", "___/___/___", "☐"],
       ["__________", "______", "________", "______", "___/___/___", "☐"]], [32, 22, 28, 22, 22, 14]);
  }

  y = drawCrossRef(doc, y, "Elenco tecnici e subfornitori: vedi DOC-09");
  y = drawCrossRef(doc, y, "Matrice accessi: vedi Allegato F (DOC-11)");
  y += 1;
  y = drawSectionTitle(doc, y, "ULTIMA VERIFICA ANNUALE");
  y = drawKeyValueRow(doc, y, "Data verifica", "___/___/______", "Verificato da", "________________________");
  y = drawParagraph(doc, y, "Le parti confermano la correttezza e l'aggiornamento dell'elenco sopra riportato.");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-03 | Allegato B — Amministratori`);
  return doc;
}

// ========== DOC 04 - Accessi Remoti ==========
function gen04AccRemoti(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "ALLEGATO C — PROCEDURA OPERATIVA ACCESSI REMOTI", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  y = drawSectionTitle(doc, y, "1. CANALI AMMESSI");
  const channels = data.contract.ticket_channels;
  if (channels && Array.isArray(channels) && channels.length) {
    y = drawBulletList(doc, y, channels);
  } else {
    y = drawBulletList(doc, y, ["PEC", "Email", "Portale Web", "Telefono"], { checked: false });
  }

  y = drawSectionTitle(doc, y, "2. CLASSIFICAZIONE RICHIESTE");
  const sla2 = slaHours(data);
  y = drawTable(doc, y, ["Priorità", "Descrizione", "Presa in Carico"],
    [
      ["Critico", "Servizio non disponibile / blocco totale", `${sla2.critical}h lavorative`],
      ["Medio", "Funzionalità degradata", `${sla2.medium}h lavorative`],
      ["Basso", "Richiesta informativa / modifica", `${sla2.low}h lavorative`],
    ], [25, 70, 40]);

  y = drawSectionTitle(doc, y, "3. WORKFLOW OPERATIVO");
  const steps = [
    "Il Cliente apre la richiesta indicando la priorità percepita",
    "CN Solution classifica, assegna priorità definitiva e conferma presa in carico",
    "Il tecnico effettua l'accesso remoto tramite VPN dedicata con MFA",
    "Ogni sessione è tracciata con data, ora, operatore e operazioni svolte",
    "Report dettagliato inviato al referente autorizzato al termine",
    "Il Cliente conferma la chiusura dell'intervento",
  ];
  y = drawBulletList(doc, y, steps.map((s, i) => `${i + 1}. ${s}`));

  y = drawSectionTitle(doc, y, "4. REFERENTI AUTORIZZATI A RICHIEDERE INTERVENTI");
  if (data.contacts.length > 0) {
    const cRows = data.contacts.map(c => [v(c.name, 12), v(c.role, 8), v(c.email, 18), v(c.phone, 10)]);
    y = drawTable(doc, y, ["Nome", "Ruolo", "Email", "Telefono"], cRows, [40, 25, 50, 35]);
  } else {
    y = drawTable(doc, y, ["Nome", "Ruolo", "Email", "Telefono"],
      [["______________", "______", "________________", "__________"],
       ["______________", "______", "________________", "__________"]], [40, 25, 50, 35]);
  }
  y = drawCrossRef(doc, y, "Incidenti e data breach: vedi Allegato D (DOC-05)");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-04 | Allegato C — Accessi Remoti`);
  return doc;
}

// ========== DOC 05 - Data Breach ==========
function gen05DataBreach(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "ALLEGATO D — PROCEDURA INCIDENTI E DATA BREACH", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  y = drawSectionTitle(doc, y, "1. LIVELLI DI ESCALATION");
  y = drawTable(doc, y, ["Livello", "Classificazione", "Azione"],
    [
      ["1 — Anomalia", "Anomalia tecnica rilevata", "Analisi, contenimento, notifica interna"],
      ["2 — Incidente", "Incidente sicurezza confermato", "Notifica immediata al referente"],
      ["3 — Data Breach", "Violazione dati accertata", "Notifica DPO e Garante entro 72h"],
    ], [28, 55, 55]);

  y = drawSectionTitle(doc, y, "2. CONTATTI EMERGENZA E ESCALATION");
  const escalation = data.contract.escalation_contacts;
  if (escalation && Array.isArray(escalation) && escalation.length) {
    const eRows = escalation.map((e: any) => [v(e.name, 12), v(e.role, 8), v(e.phone, 10), v(e.email, 15)]);
    y = drawTable(doc, y, ["Nome", "Ruolo", "Telefono", "Email"], eRows, [35, 30, 30, 45]);
  } else {
    y = drawTable(doc, y, ["Nome", "Ruolo", "Telefono", "Email"],
      [["______________", "______", "__________", "________________"],
       ["______________", "______", "__________", "________________"]], [35, 30, 30, 45]);
  }

  y = drawSectionTitle(doc, y, "3. CONTATTI DATA BREACH");
  const breach = data.contract.data_breach_contacts;
  if (breach && Array.isArray(breach) && breach.length) {
    const bRows = breach.map((b: any) => [v(b.name, 12), v(b.role, 8), v(b.phone, 10), v(b.email, 15)]);
    y = drawTable(doc, y, ["Nome", "Ruolo", "Telefono", "Email"], bRows, [35, 30, 30, 45]);
  } else {
    y = drawTable(doc, y, ["Nome", "Ruolo", "Telefono", "Email"],
      [["______________", "______", "__________", "________________"],
       ["______________", "______", "__________", "________________"]], [35, 30, 30, 45]);
  }

  y = drawCrossRef(doc, y, "Referenti autorizzati: vedi Allegato C, sez. 4 (DOC-04)");
  y = drawCrossRef(doc, y, "Nomina GDPR: vedi Allegato A (DOC-02)");
  y += 1;
  y = drawInfoBox(doc, y, "CN Solution si impegna a notificare qualsiasi violazione dei dati personali senza ritardo e, ove possibile, entro 24 ore. La notifica includerà: natura della violazione, categorie di interessati, conseguenze probabili, misure adottate.");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-05 | Allegato D — Data Breach`);
  return doc;
}

// ========== DOC 06 - Checklist ==========
function gen06Checklist(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "ALLEGATO E — CHECKLIST ATTIVAZIONE E VERIFICA", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  const attivazione = data.checklistItems.filter(i => i.checklist_type === "attivazione");
  const verifica = data.checklistItems.filter(i => i.checklist_type === "verifica_annuale");
  const resultMap: Record<string, string> = { conforme: "✓", non_conforme: "✗", na: "N/A" };

  y = drawSectionTitle(doc, y, "CHECKLIST ATTIVAZIONE INIZIALE");
  y = drawKeyValueRow(doc, y, "Data", fmtDate(data.contract.start_date), "Tecnico", "________________________");
  if (attivazione.length > 0) {
    const aRows = attivazione.map(i => [i.item_label, resultMap[i.result] || "☐", i.notes || ""]);
    y = drawTable(doc, y, ["Voce", "Esito", "Note"], aRows, [70, 25, 45]);
  } else {
    const items = ["Accesso firewall verificato", "Regole firewall validate", "VPN configurata e testata",
      "Backup config. iniziale", "Firmware aggiornato", "Log attivi", "Monitoraggio attivo",
      "Credenziali consegnate", "Policy sicurezza applicate", "Test connettività"];
    y = drawTable(doc, y, ["Voce", "Esito", "Note"], items.map(i => [i, "☐ C. ☐ NC. ☐ NA", ""]), [70, 25, 45]);
  }

  y = drawDivider(doc, y);
  y = drawSectionTitle(doc, y, "CHECKLIST VERIFICA ANNUALE");
  y = drawKeyValueRow(doc, y, "Data", "___/___/______", "Tecnico", "________________________");
  if (verifica.length > 0) {
    const vRows = verifica.map(i => [i.item_label, resultMap[i.result] || "☐", i.notes || ""]);
    y = drawTable(doc, y, ["Voce", "Esito", "Note"], vRows, [70, 25, 45]);
  } else {
    const items = ["Firmware aggiornato", "Regole revisionate", "Log anomalie verificati",
      "Backup aggiornato", "Licenze valide", "VPN testate", "Report generato", "Credenziali valide"];
    y = drawTable(doc, y, ["Voce", "Esito", "Note"], items.map(i => [i, "☐ C. ☐ NC. ☐ NA", ""]), [70, 25, 45]);
  }
  y = drawCrossRef(doc, y, "Gestione accessi e credenziali: vedi Allegato F (DOC-11)");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-06 | Allegato E — Checklist`);
  return doc;
}

// ========== DOC 07 - Presa in Carico ==========
function gen07PresaInCarico(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "VERBALE DI PRESA IN CARICO INIZIALE", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  y = drawSectionTitle(doc, y, "1. SERVIZI INCLUSI");
  y = drawBulletList(doc, y, [
    "Monitoraggio remoto continuo", "Gestione regole firewall", "Gestione tunnel VPN",
    "Aggiornamento firmware e patch", "Backup periodico configurazione", "Analisi log di sicurezza",
    "Gestione incidenti", "Report periodici", "Supporto tecnico remoto"
  ], { checked: false });

  y = drawSectionTitle(doc, y, "2. STATO INIZIALE APPARATI");
  if (data.machines.length > 0) {
    data.machines.forEach(m => {
      y = checkPage(doc, y, 20);
      const nc = data.networkConfigs.find((n: any) => n.machine_id === m.machine_id);
      y = drawKeyValueRow(doc, y, "Dispositivo", `${v(m.machine?.brand, 6)} ${v(m.machine?.model, 6)}`, "S/N", v(m.machine?.serial_number));
      y = drawKeyValueRow(doc, y, "IP WAN", v(nc?.wan_ip), "IP LAN", v(nc?.lan_ip));
      y = drawKeyValueRow(doc, y, "Firmware", v(nc?.firmware_version), "Gateway", v(nc?.gateway));
      y += 1;
    });
  } else {
    y = drawKeyValueRow(doc, y, "Dispositivo", null, "S/N", null);
    y = drawKeyValueRow(doc, y, "IP WAN", null, "IP LAN", null);
    y = drawKeyValueRow(doc, y, "Firmware", null, "Gateway", null);
  }

  y = drawSectionTitle(doc, y, "3. CREDENZIALI CONSEGNATE");
  y = drawCrossRef(doc, y, "Matrice completa accessi: vedi Allegato F (DOC-11)");
  const creds = data.credentials.filter(c => ["a3_admin_client", "a4_readonly_client"].includes(c.access_type));
  if (creds.length > 0) {
    const cRows = creds.map(c => [c.access_type === "a3_admin_client" ? "A3 — Admin Cliente" : "A4 — Read-only", v(c.username), v(c.custody_method, 12)]);
    y = drawTable(doc, y, ["Profilo", "Username", "Custodia"], cRows, [45, 50, 50]);
  } else {
    y = drawTable(doc, y, ["Profilo", "Username", "Custodia"],
      [["A3 — Admin Cliente", "______________", "☐ Busta chiusa ☐ Altro"],
       ["A4 — Read-only", "______________", "☐ Busta chiusa ☐ Altro"]], [45, 50, 50]);
  }
  y = drawCrossRef(doc, y, "Referenti autorizzati: vedi Contratto sez. 5 (DOC-01)");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-07 | Verbale Presa in Carico`);
  return doc;
}

// ========== DOC 08 - Modifiche ==========
function gen08Modifiche(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "MODULO AUTORIZZAZIONE MODIFICHE FIREWALL", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  y = drawSectionTitle(doc, y, "DATI RICHIESTA");
  y = drawKeyValueRow(doc, y, "Data", "___/___/______", "N° Progressivo", "________");
  y = drawKeyValue(doc, y, "Richiedente", "________________________");
  y = drawCrossRef(doc, y, "Il richiedente deve essere un referente autorizzato: vedi All. C sez. 4 (DOC-04)");

  y = drawSectionTitle(doc, y, "TIPOLOGIA MODIFICA");
  y = drawBulletList(doc, y, [
    "Modifica regole firewall", "Apertura/chiusura porte", "Configurazione VPN",
    "Aggiornamento firmware", "Modifica policy sicurezza", "NAT/PAT",
    "Modifica VLAN", "Routing", "Altro: ________________________"
  ], { checked: false });

  y = drawSectionTitle(doc, y, "DESCRIZIONE TECNICA");
  y = drawTextArea(doc, y, 16);
  y = drawSectionTitle(doc, y, "MOTIVAZIONE");
  y = drawTextArea(doc, y, 12);
  y = drawSectionTitle(doc, y, "RISCHIO");
  y = drawBulletList(doc, y, ["Basso — Nessun impatto", "Medio — Impatto limitato", "Alto — Richiede pianificazione", "Critico — Finestra manutenzione"], { checked: false });
  y = drawSectionTitle(doc, y, "PIANO ROLLBACK");
  y = drawTextArea(doc, y, 12);
  y = drawSectionTitle(doc, y, "APPROVAZIONI");
  y = drawKeyValueRow(doc, y, "Approvato (Cliente)", "________________________", "Data", "___/___/______");
  y = drawKeyValueRow(doc, y, "Eseguito (CN Solution)", "________________________", "Data", "___/___/______");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-08 | Autorizzazione Modifiche`);
  return doc;
}

// ========== DOC 09 - Tecnici ==========
function gen09Tecnici(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "ELENCO TECNICI E SUBFORNITORI AUTORIZZATI", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  const interni = data.technicians.filter(t => t.technician_type === "interno");
  const subfornitori = data.technicians.filter(t => t.technician_type === "subfornitore");

  y = drawSectionTitle(doc, y, "TECNICI INTERNI CN SOLUTION");
  if (interni.length > 0) {
    const iRows = interni.map(t => [v(t.name, 10), v(t.role, 8), v(t.scope, 10), t.mfa_enabled ? "Sì" : "No", t.is_active ? "Attivo" : "Revocato"]);
    y = drawTable(doc, y, ["Nome", "Ruolo", "Ambito", "MFA", "Stato"], iRows, [35, 28, 40, 15, 22]);
  } else {
    y = drawTable(doc, y, ["Nome", "Ruolo", "Ambito", "MFA", "Stato"],
      [["__________", "______", "__________", "☐", "______"],
       ["__________", "______", "__________", "☐", "______"]], [35, 28, 40, 15, 22]);
  }

  y = drawSectionTitle(doc, y, "SUBFORNITORI AUTORIZZATI");
  if (subfornitori.length > 0) {
    const sRows = subfornitori.map(t => [v(t.name, 8), v(t.company_name, 8), v(t.scope, 8), v(t.perimeter, 8), t.is_active ? "Attivo" : "Revocato"]);
    y = drawTable(doc, y, ["Nome", "Azienda", "Ambito", "Perimetro", "Stato"], sRows, [30, 32, 30, 28, 20]);
  } else {
    y = drawTable(doc, y, ["Nome", "Azienda", "Ambito", "Perimetro", "Stato"],
      [["________", "________", "________", "________", "______"],
       ["________", "________", "________", "________", "______"]], [30, 32, 30, 28, 20]);
  }

  y = drawCrossRef(doc, y, "Registro Amministratori: vedi Allegato B (DOC-03)");
  y = drawCrossRef(doc, y, "Matrice accessi: vedi Allegato F (DOC-11)");
  y += 1;
  y = drawInfoBox(doc, y, "Tutti i tecnici e subfornitori sono soggetti a NDA e formati sulle procedure di sicurezza. Ogni variazione deve essere comunicata per iscritto al Cliente.");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-09 | Tecnici Autorizzati`);
  return doc;
}

// ========== DOC 10 - Cessazione ==========
function gen10Cessazione(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "VERBALE DI CESSAZIONE SERVIZIO", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  y = drawSectionTitle(doc, y, "1. DATI CESSAZIONE");
  y = drawKeyValueRow(doc, y, "Data", fmtDate(data.termination?.termination_date), "Motivo", v(data.termination?.termination_reason, 20));

  y = drawSectionTitle(doc, y, "2. CHECKLIST CHIUSURA");
  const chiusura = data.checklistItems.filter(i => i.checklist_type === "chiusura");
  const resultMap: Record<string, string> = { conforme: "✓", non_conforme: "✗", na: "N/A" };
  const defaultItems = ["Accessi CN Solution revocati", "Accessi tecnici revocati", "VPN dismesse",
    "Monitoraggio rimosso", "Backup finale eseguito", "Config. consegnata", "Ticket chiusi", "Log archiviati"];
  if (chiusura.length > 0) {
    y = drawTable(doc, y, ["Attività", "Stato", "Note"], chiusura.map(i => [i.item_label, resultMap[i.result] || "☐", i.notes || ""]), [70, 25, 45]);
  } else {
    y = drawTable(doc, y, ["Attività", "Stato", "Note"], defaultItems.map(i => [i, "☐ Eseg. ☐ N/A", ""]), [70, 25, 45]);
  }

  y = drawSectionTitle(doc, y, "3. MATERIALI CONSEGNATI");
  y = drawBulletList(doc, y, [
    "Config. finale firewall", "Backup completo", "Report attività",
    "Log archiviati", "Credenziali aggiornate", "Altro: __________________"
  ], { checked: false });
  y = drawCrossRef(doc, y, "Accessi revocati: vedi Allegato F (DOC-11)");

  y = drawSectionTitle(doc, y, "4. DICHIARAZIONI FINALI");
  y = drawParagraph(doc, y, "CN Solution dichiara di aver rimosso ogni accesso remoto e di aver cancellato o restituito tutti i dati personali, salvo obblighi di conservazione di legge.");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-10 | Cessazione Servizio`);
  return doc;
}

// ========== DOC 11 - Gestione Accessi ==========
function gen11Accessi(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  let y = drawHeader(doc, "ALLEGATO F — GESTIONE ACCESSI FIREWALL", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  const profileLabels: Record<string, string> = {
    a1_admin_cn: "A1 — Admin CN Solution",
    a2_admin_tech: "A2 — Admin Tecnico",
    a3_admin_client: "A3 — Admin Cliente (Break-glass)",
    a4_readonly_client: "A4 — Sola Visualizzazione",
  };

  y = drawSectionTitle(doc, y, "MATRICE ACCESSI PER APPARATO");
  const machinesList = data.machines.length > 0 ? data.machines : [{ machine_id: null, machine: null }];
  machinesList.forEach(m => {
    y = checkPage(doc, y, 50);
    if (m.machine) {
      doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.setTextColor(0, 46, 93);
      doc.text(`${v(m.machine.brand, 6)} ${v(m.machine.model, 6)} — S/N: ${v(m.machine.serial_number, 10)}`, 12, y);
      doc.setTextColor(0, 0, 0); doc.setFont("helvetica", "normal");
      y += 4;
    }

    const machCreds = m.machine_id ? data.credentials.filter(c => c.machine_id === m.machine_id) : [];
    const credRows = ["a1_admin_cn", "a2_admin_tech", "a3_admin_client", "a4_readonly_client"].map(type => {
      const cred = machCreds.find(c => c.access_type === type);
      return [
        profileLabels[type],
        v(cred?.username, 12),
        v(cred?.password, 12),
        cred?.mfa_enabled ? "Sì" : "☐",
        v(cred?.custody_method, 8),
      ];
    });
    y = drawTable(doc, y, ["Profilo", "Username", "Password", "MFA", "Custodia"], credRows, [38, 28, 28, 12, 30]);
    y += 1;
  });

  y = drawSectionTitle(doc, y, "VERBALE CONSEGNA CREDENZIALI");
  y = drawInfoBox(doc, y, "Il Cliente conferma di aver ricevuto le credenziali A3 in busta chiusa sigillata. In caso di apertura, comunicare immediatamente a CN Solution per la rigenerazione.");
  y = drawKeyValueRow(doc, y, "Data consegna", "___/___/______", "Luogo conservazione", "________________________");
  y = drawKeyValueRow(doc, y, "Consegnato da", "________________________", "Ricevuto da", "________________________");
  y = drawCrossRef(doc, y, "Amministratori di Sistema: vedi Allegato B (DOC-03)");
  y = drawCrossRef(doc, y, "Tecnici autorizzati: vedi DOC-09");
  drawSignatureBlock(doc, y + 3);
  addFooter(doc, `DOC-11 | Allegato F — Accessi`);
  return doc;
}

// ========== DOC 12 - Verbale Installazione Firewall ==========
function gen12VerbaleInstallazione(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  const pw = doc.internal.pageSize.getWidth();
  const ml = 12, mr = 12, cw = pw - ml - mr;
  let y = drawHeader(doc, "VERBALE DI INSTALLAZIONE FIREWALL", `Contratto ${cNum(data)}`, logo);
  y = drawParti(doc, y, data);

  const drawCB = (x: number, yp: number) => {
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.25);
    doc.rect(x, yp - 2.8, 3.5, 3.5);
  };
  const drawSiNo = (label: string, yp: number): number => {
    doc.setFontSize(7); doc.setFont("helvetica", "normal"); doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(label, cw - 40);
    doc.text(lines, ml + 4, yp);
    const lineH = lines.length * 3.2;
    drawCB(pw - mr - 28, yp - 1); doc.text("Sì", pw - mr - 23.5, yp + 1);
    drawCB(pw - mr - 14, yp - 1); doc.text("No", pw - mr - 9.5, yp + 1);
    return yp + Math.max(lineH, 5) + 1.5;
  };

  // === SEZIONE 1: DATI APPARATO ===
  y = drawSectionTitle(doc, y, "1. DATI APPARATO INSTALLATO");
  if (data.machines.length > 0) {
    data.machines.forEach(m => {
      y = drawKeyValueRow(doc, y, "Marca/Modello", `${v(m.machine?.brand, 10)} ${v(m.machine?.model, 10)}`, "S/N", v(m.machine?.serial_number, 15));
      y = drawKeyValueRow(doc, y, "Sede installazione", v(m.machine?.installation_address || getSede(data), 30), "MAC Address", "________________________");
    });
  } else {
    y = drawKeyValueRow(doc, y, "Marca/Modello", null, "S/N", null);
    y = drawKeyValue(doc, y, "Sede installazione", null);
    y = drawKeyValue(doc, y, "MAC Address", null);
  }
  y = drawKeyValueRow(doc, y, "Firmware ver.", null, "Data installazione", fmtDate(data.contract.start_date));

  // === SEZIONE 2: CONFIGURAZIONE DI RETE ===
  y = drawSectionTitle(doc, y, "2. CONFIGURAZIONE DI RETE");
  const nc = data.networkConfigs?.[0];
  y = drawKeyValueRow(doc, y, "Indirizzo WAN", v(nc?.wan_ip), "Gateway", v(nc?.gateway));
  y = drawKeyValueRow(doc, y, "Indirizzo LAN", v(nc?.lan_ip), "Subnet Mask", "________________________");
  y = drawKeyValueRow(doc, y, "DNS Primario", v(nc?.dns_primary), "DNS Secondario", v(nc?.dns_secondary));
  y = drawKeyValueRow(doc, y, "VLAN configurate", null, "N° porte attive", null);

  // === SEZIONE 3: SERVIZI CONFIGURATI ===
  y = drawSectionTitle(doc, y, "3. SERVIZI E POLICY CONFIGURATI");
  const services = [
    "Firewall attivo e regole di base configurate",
    "NAT/PAT configurato correttamente",
    "VPN Site-to-Site configurata e testata",
    "VPN Client-to-Site configurata e testata",
    "IDS/IPS (Intrusion Detection/Prevention) attivo",
    "Content Filtering / URL Filtering attivo",
    "Anti-Malware gateway attivo",
    "DHCP Server configurato",
    "DNS Forwarding configurato",
    "QoS / Traffic Shaping configurato",
    "Logging e invio syslog configurato",
  ];
  services.forEach(s => { y = checkPage(doc, y, 7); y = drawSiNo(s, y); });

  // === SEZIONE 4: ACCESSO REMOTO ===
  y = checkPage(doc, y, 20);
  y = drawSectionTitle(doc, y, "4. ACCESSO REMOTO E MONITORAGGIO");
  const remoteItems = [
    "Accesso remoto CN Solution configurato e verificato",
    "Piattaforma di monitoraggio (Nebula/Cloud) associata",
    "Alert e notifiche configurati",
    "Backup configurazione automatico attivato",
  ];
  remoteItems.forEach(s => { y = checkPage(doc, y, 7); y = drawSiNo(s, y); });
  y = drawKeyValue(doc, y, "Piattaforma monitoraggio", null);
  y = drawKeyValue(doc, y, "ID dispositivo su piattaforma", null);

  // === SEZIONE 5: TEST E COLLAUDO ===
  y = checkPage(doc, y, 25);
  y = drawSectionTitle(doc, y, "5. TEST E COLLAUDO");
  const tests = [
    "Connettività Internet verificata da rete LAN",
    "Risoluzione DNS funzionante",
    "Accesso VPN da remoto verificato",
    "Regole firewall testate (traffico consentito/bloccato)",
    "Failover/HA testato (se applicabile)",
    "Navigazione utenti verificata con filtering attivo",
  ];
  tests.forEach(s => { y = checkPage(doc, y, 7); y = drawSiNo(s, y); });

  // === SEZIONE 6: CREDENZIALI CONSEGNATE ===
  y = checkPage(doc, y, 30);
  y = drawSectionTitle(doc, y, "6. CREDENZIALI CONSEGNATE");
  y = drawCrossRef(doc, y, "Per il dettaglio delle credenziali A1-A4 si rimanda all'All. F (DOC-11) e alla Busta Chiusa");

  // A4 Read-only credentials table
  y = drawArticleTitle(doc, y, "Accesso A4 — Sola Visualizzazione (da consegnare al Cliente)");
  const a4Creds = data.credentials.filter(c => c.access_type === "a4_readonly_client");
  if (a4Creds.length > 0) {
    const a4Rows = a4Creds.map(c => {
      const machine = data.machines.find(m => m.machine_id === c.machine_id);
      return [
        v(machine?.machine?.brand, 6) + " " + v(machine?.machine?.model, 6),
        v(c.username, 15),
        v(c.password, 15),
        c.mfa_enabled ? "Si" : "No",
      ];
    });
    y = drawTable(doc, y, ["Apparato", "Username", "Password", "MFA"], a4Rows, [40, 40, 40, 15]);
  } else {
    y = drawTable(doc, y, ["Apparato", "Username", "Password", "MFA"],
      [["______________", "________________", "________________", "☐"]], [40, 40, 40, 15]);
  }
  y += 1;

  const credItems = [
    "Credenziali A3 (Admin Cliente) consegnate in busta chiusa",
    "Credenziali A4 (Sola Visualizzazione) comunicate al referente",
  ];
  credItems.forEach(s => { y = checkPage(doc, y, 7); y = drawSiNo(s, y); });

  // === SEZIONE 7: NOTE TECNICHE ===
  y = checkPage(doc, y, 20);
  y = drawSectionTitle(doc, y, "7. NOTE TECNICHE");
  y = drawTextArea(doc, y, 18);

  // === SEZIONE 8: ESITO INSTALLAZIONE ===
  y = checkPage(doc, y, 18);
  y = drawSectionTitle(doc, y, "8. ESITO INSTALLAZIONE");
  doc.setFontSize(7); doc.setFont("helvetica", "normal"); doc.setTextColor(0, 0, 0);
  drawCB(ml + 4, y + 0.5); doc.text("Installazione completata con successo — apparato pienamente operativo", ml + 10, y + 1.5);
  y += 6;
  drawCB(ml + 4, y + 0.5); doc.text("Installazione parziale — intervento di completamento necessario (specificare nelle note)", ml + 10, y + 1.5);
  y += 6;
  drawCB(ml + 4, y + 0.5); doc.text("Installazione non completata — causa: ________________________________________________", ml + 10, y + 1.5);
  y += 8;

  // === FIRMA ===
  y = checkPage(doc, y, 35);
  drawSignatureBlock(doc, y);
  addFooter(doc, `DOC-12 | Verbale Installazione Firewall | ${cNum(data)}`);
  return doc;
}

// ========== Export ==========
export const PDF_GENERATORS: { id: string; label: string; generate: PdfGenerator }[] = [
  { id: "00", label: "Indice Pacchetto", generate: gen00Indice },
  { id: "01", label: "Contratto Assistenza Firewall", generate: gen01Contratto },
  { id: "02", label: "Nomina Privacy GDPR", generate: gen02NominaGDPR },
  { id: "03", label: "Amministratori di Sistema", generate: gen03Amministratori },
  { id: "04", label: "Procedura Accessi Remoti", generate: gen04AccRemoti },
  { id: "05", label: "Incidenti e Data Breach", generate: gen05DataBreach },
  { id: "06", label: "Checklist Attivazione/Verifica", generate: gen06Checklist },
  { id: "07", label: "Verbale Presa in Carico", generate: gen07PresaInCarico },
  { id: "08", label: "Modulo Autorizzazione Modifiche", generate: gen08Modifiche },
  { id: "09", label: "Elenco Tecnici/Subfornitori", generate: gen09Tecnici },
  { id: "10", label: "Verbale Cessazione Servizio", generate: gen10Cessazione },
  { id: "11", label: "Gestione Accessi Firewall", generate: gen11Accessi },
  { id: "12", label: "Verbale Installazione Firewall", generate: gen12VerbaleInstallazione },
];

// ========== BUSTA CHIUSA ==========
export function genBustaChiusa(data: FirewallPdfData, logo: LogoData): jsPDF {
  const doc = new jsPDF(); setupPage(doc);
  const sede = getSede(data);
  const pw = doc.internal.pageSize.getWidth();
  const ml = 12, mr = 12, cw = pw - ml - mr;

  let y = drawHeader(doc, "BUSTA CHIUSA — CREDENZIALI DI EMERGENZA", `Contratto ${cNum(data)}`, logo);

  // === LARGE RED WARNING BANNER ===
  const bannerH = 24;
  doc.setFillColor(180, 30, 30);
  doc.roundedRect(ml, y, cw, bannerH, 2, 2, "F");
  doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.5);
  doc.roundedRect(ml + 1.5, y + 1.5, cw - 3, bannerH - 3, 1.5, 1.5, "S");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9); doc.setFont("helvetica", "bold");
  doc.text("DOCUMENTO STRETTAMENTE RISERVATO E CONFIDENZIALE", pw / 2, y + 7, { align: "center" });
  doc.setFontSize(6.5); doc.setFont("helvetica", "normal");
  doc.text("Da conservare in busta chiusa e sigillata", pw / 2, y + 13, { align: "center" });
  doc.text("Apertura consentita esclusivamente in caso di emergenza", pw / 2, y + 17, { align: "center" });
  doc.setFontSize(6);
  doc.text("Vietata la distribuzione, la copia e la condivisione a qualsiasi titolo", pw / 2, y + 21, { align: "center" });
  doc.setTextColor(0, 0, 0);
  y += bannerH + 5;

  // === DATI CONTRATTUALI COMPATTI ===
  doc.setFillColor(245, 247, 250);
  doc.roundedRect(ml, y, cw, 20, 1.5, 1.5, "F");
  doc.setDrawColor(208, 213, 221); doc.setLineWidth(0.3);
  doc.roundedRect(ml, y, cw, 20, 1.5, 1.5, "S");

  doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); doc.setTextColor(0, 46, 93);
  doc.text("FORNITORE", ml + 4, y + 4);
  doc.text("CLIENTE", pw / 2 + 2, y + 4);
  doc.setFont("helvetica", "normal"); doc.setTextColor(51, 51, 51);
  doc.setFontSize(6);
  doc.text(v(data.company?.name, 30) || "CN SOLUTION S.R.L.", ml + 4, y + 8.5);
  doc.text(v(data.company?.address, 40), ml + 4, y + 12);
  doc.text(`Contratto: ${v(data.contract.contract_number, 15)}`, ml + 4, y + 16);

  doc.text(v(data.client?.company_name, 30), pw / 2 + 2, y + 8.5);
  doc.text(`P.IVA: ${v(data.client?.vat_number, 15)}`, pw / 2 + 2, y + 12);
  doc.text(`Sede: ${v(sede, 35)}`, pw / 2 + 2, y + 16);
  doc.setTextColor(0, 0, 0);
  y += 24;

  // === APPARATI OGGETTO DEL SERVIZIO ===
  y = drawSectionTitle(doc, y, "APPARATI OGGETTO DEL SERVIZIO");
  if (data.machines.length > 0) {
    data.machines.forEach(m => {
      doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); doc.setTextColor(0, 46, 93);
      const brand = v(m.machine?.brand, 10);
      const model = v(m.machine?.model, 12);
      const sn = v(m.machine?.serial_number, 18);
      doc.text(`${brand} ${model}`, ml + 4, y + 1);
      doc.setFont("helvetica", "normal"); doc.setTextColor(51, 51, 51);
      doc.text(`S/N: ${sn}`, ml + 80, y + 1);
      y += 4;
      doc.setFontSize(6); doc.setTextColor(102, 102, 102);
      doc.text(`Sede: ${v(m.machine?.installation_address || sede, 50)}`, ml + 6, y + 1); y += 4;
      doc.setTextColor(0, 0, 0);
    });
  } else {
    y = drawKeyValue(doc, y, "Dispositivo", "________________________________");
  }
  y += 1;

  // === CREDENZIALI DI EMERGENZA ===
  y = drawSectionTitle(doc, y, "CREDENZIALI DI ACCESSO — UTILIZZO ESCLUSIVO IN EMERGENZA");
  const machinesList = data.machines.length > 0 ? data.machines : [{ machine_id: null, machine: null }];
  machinesList.forEach(m => {
    const machCreds = m.machine_id ? data.credentials.filter(c => c.machine_id === m.machine_id) : [];
    const profiles = [
      { type: "a3_admin_client", label: "A3 — Amministratore Cliente (Emergenza)", color: [180, 30, 30] as [number, number, number] },
      { type: "a4_readonly_client", label: "A4 — Sola Visualizzazione (Emergenza)", color: [0, 74, 147] as [number, number, number] },
    ];
    profiles.forEach(p => {
      y = checkPage(doc, y, 24);
      const cred = machCreds.find(c => c.access_type === p.type);

      // Profile header bar
      doc.setFillColor(p.color[0], p.color[1], p.color[2]);
      doc.roundedRect(ml + 2, y, cw - 4, 5.5, 1, 1, "F");
      doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.setTextColor(255, 255, 255);
      doc.text(p.label, ml + 6, y + 3.8);
      doc.setTextColor(0, 0, 0); y += 8;

      // Credential box
      doc.setFillColor(255, 252, 245);
      doc.setDrawColor(200, 160, 60); doc.setLineWidth(0.4);
      doc.roundedRect(ml + 4, y - 1, cw - 8, 14, 1.5, 1.5, "FD");

      doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.setTextColor(0, 46, 93);
      doc.text("Username:", ml + 8, y + 4);
      doc.setFont("helvetica", "normal"); doc.setTextColor(51, 51, 51);
      doc.text(cred?.username || "________________________________________", ml + 32, y + 4);

      doc.setFont("helvetica", "bold"); doc.setTextColor(0, 46, 93);
      doc.text("Password:", ml + 8, y + 10);
      doc.setFont("helvetica", "normal"); doc.setTextColor(51, 51, 51);
      doc.text(cred?.password || "________________________________________", ml + 32, y + 10);
      doc.setTextColor(0, 0, 0);
      y += 17;
    });
  });

  // === ISTRUZIONI DI CUSTODIA ===
  y = checkPage(doc, y, 36);
  y = drawSectionTitle(doc, y, "ISTRUZIONI DI CUSTODIA E RESPONSABILITÀ");
  const warnings = [
    "Le credenziali contenute nel presente documento sono strettamente personali e riservate.",
    "La busta deve essere conservata in luogo sicuro, protetto e ad accesso controllato (cassaforte o archivio chiuso a chiave).",
    "L'apertura della busta è consentita esclusivamente in situazioni di emergenza documentata.",
    "Dopo ogni apertura è obbligatorio comunicare l'avvenuto utilizzo a CN Solution entro 24 ore per la rigenerazione delle credenziali.",
    "In caso di smarrimento, furto o sospetta compromissione, contattare immediatamente CN Solution.",
    "CN Solution S.R.L. declina ogni responsabilità derivante da un uso improprio, dalla mancata custodia o dalla divulgazione non autorizzata delle credenziali.",
  ];
  warnings.forEach((w, i) => {
    y = checkPage(doc, y, 6);
    doc.setFontSize(6); doc.setFont("helvetica", "normal"); doc.setTextColor(51, 51, 51);
    const lines = doc.splitTextToSize(`${i + 1}. ${w}`, cw - 10);
    doc.text(lines, ml + 4, y + 1);
    y += lines.length * 3.2 + 1;
  });
  doc.setTextColor(0, 0, 0);
  y += 2;

  // === FIRMA DIGITALE ===
  y = checkPage(doc, y, 30);
  doc.setFillColor(245, 247, 250);
  doc.setDrawColor(0, 74, 147); doc.setLineWidth(0.5);
  doc.roundedRect(ml, y, cw, 26, 2, 2, "FD");

  // Left side: signature
  doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); doc.setTextColor(0, 46, 93);
  doc.text("PER CN SOLUTION S.R.L.", ml + 5, y + 5);
  doc.setFontSize(12); doc.setFont("helvetica", "bolditalic"); doc.setTextColor(0, 46, 93);
  doc.text("Carmine Zincone", ml + 5, y + 13);
  doc.setFontSize(6); doc.setFont("helvetica", "normal"); doc.setTextColor(102, 102, 102);
  doc.text("Amministratore Unico", ml + 5, y + 17);
  doc.setFontSize(5); doc.setTextColor(153, 153, 153);
  doc.text("Firmato digitalmente ai sensi dell'art. 24 del D.Lgs. 82/2005 (CAD)", ml + 5, y + 21);

  // Right side: audit trail
  const now = new Date();
  doc.setFontSize(5.5); doc.setTextColor(102, 102, 102); doc.setFont("helvetica", "normal");
  const rx = pw - mr - 5;
  doc.text(`Data: ${now.toLocaleDateString("it-IT")}`, rx, y + 7, { align: "right" });
  doc.text(`Ora: ${now.toLocaleTimeString("it-IT")}`, rx, y + 11, { align: "right" });
  doc.text(`Rif. ${v(data.contract.contract_number, 10)}`, rx, y + 15, { align: "right" });
  doc.text("Documento informatico", rx, y + 19, { align: "right" });
  doc.setTextColor(0, 0, 0);

  addFooter(doc, `BUSTA CHIUSA — RISERVATO | ${v(data.contract.contract_number, 10)} | ${now.toLocaleDateString("it-IT")}`);
  return doc;
}

export async function downloadSinglePdf(generator: PdfGenerator, data: FirewallPdfData, filename: string) {
  const logo = await loadLogo(data.company?.logo_url);
  const doc = generator(data, logo);
  doc.save(filename);
}

export async function downloadAllAsZip(data: FirewallPdfData, zipFilename: string) {
  const logo = await loadLogo(data.company?.logo_url);
  const zip = new JSZip();
  const folder = zip.folder("Pacchetto_Firewall_" + (data.contract.contract_number || ""))!;
  for (const gen of PDF_GENERATORS) {
    const doc = gen.generate(data, logo);
    const blob = doc.output("arraybuffer");
    folder.file(`${gen.id}_${gen.label.replace(/[^a-zA-Z0-9_àèéìòùÀÈÉÌÒÙ -]/g, "_")}.pdf`, blob);
  }
  const content = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(content);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipFilename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadBustaChiusa(data: FirewallPdfData, filename: string) {
  const logo = await loadLogo(data.company?.logo_url);
  const doc = genBustaChiusa(data, logo);
  doc.save(filename);
}

// ========== COPERTINA BUSTA (23.3cm x 16cm, orizzontale) ==========
export function genCopertinaBusta(data: FirewallPdfData, logo: LogoData): jsPDF {
  // Page: 233mm wide x 160mm tall (landscape)
  const doc = new jsPDF({ unit: "mm", format: [160, 233], orientation: "landscape" });
  setupPage(doc);
  const pw = 233;
  const ph = 160;
  const cx = pw / 2;

  // White background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pw, ph, "F");

  // Outer navy border
  doc.setDrawColor(0, 74, 147);
  doc.setLineWidth(1.2);
  doc.rect(5, 5, pw - 10, ph - 10, "S");

  // Inner red dashed border
  doc.setDrawColor(180, 30, 30);
  doc.setLineWidth(0.5);
  doc.setLineDashPattern([3, 2], 0);
  doc.rect(9, 9, pw - 18, ph - 18, "S");
  doc.setLineDashPattern([], 0);

  // Logo centered at top - larger
  const logoH_used = logo ? (() => {
    const logoMaxH = 30;
    const logoMaxW = 75;
    let logoW = logoMaxH * logo.ratio;
    let logoH = logoMaxH;
    if (logoW > logoMaxW) { logoW = logoMaxW; logoH = logoMaxW / logo.ratio; }
    try {
      doc.addImage(logo.base64, "PNG", cx - logoW / 2, 14, logoW, logoH);
    } catch { /* skip */ }
    return logoH;
  })() : 0;

  // Calculate vertical center for remaining content (below logo)
  const topAfterLogo = 14 + logoH_used + 4;
  const bottomMargin = ph - 14;
  const availH = bottomMargin - topAfterLogo;
  // Content block: lines(2) + TOP SECRET(16) + client(7) + machines(~5*n) + contract(5) + warning(5) + note(5) ≈ 50
  const contentH = 55 + data.machines.length * 5;
  const cy = topAfterLogo + (availH - contentH) / 2 + 20;

  // TOP SECRET - perfectly centered
  doc.setFontSize(48);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(180, 30, 30);
  doc.text("TOP SECRET", cx, cy, { align: "center" });

  // Red separator lines tight around TOP SECRET
  doc.setDrawColor(180, 30, 30);
  doc.setLineWidth(0.8);
  doc.line(cx - 70, cy - 14, cx + 70, cy - 14);
  doc.line(cx - 70, cy + 4, cx + 70, cy + 4);

  // Client name below
  let y = cy + 16;
  const clientName = data.client?.company_name || "________________________";
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text(clientName, cx, y, { align: "center" });
  y += 7;

  // Firewall data
  if (data.machines.length > 0) {
    data.machines.forEach(m => {
      const brand = m.machine?.brand || "";
      const model = m.machine?.model || "";
      const sn = m.machine?.serial_number || "";
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(51, 51, 51);
      doc.text(`${brand} ${model}  —  S/N: ${sn}`, cx, y, { align: "center" });
      y += 4.5;
    });
  }

  // Contract + date
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(102, 102, 102);
  doc.text(`Contratto: ${val(data.contract.contract_number)}  —  Installazione: ${fmtDate(data.contract.start_date)}`, cx, y, { align: "center" });
  y += 10;

  // Emergency warning
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(180, 30, 30);
  doc.text("APRIRE ESCLUSIVAMENTE IN CASO DI EMERGENZA", cx, y, { align: "center" });
  y += 5;

  doc.setFontSize(6.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(102, 102, 102);
  doc.text("Contiene credenziali di accesso riservate — Conservare in luogo sicuro", cx, y, { align: "center" });

  doc.setTextColor(0, 0, 0);
  return doc;
}

export async function downloadCopertinaBusta(data: FirewallPdfData, filename: string) {
  const logo = await loadLogo(data.company?.logo_url);
  const doc = genCopertinaBusta(data, logo);
  doc.save(filename);
}
