import jsPDF from "jspdf";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { WebsiteContract, AssistanceType } from "@/hooks/useWebsiteContracts";

interface ContractPdfData {
  contract: WebsiteContract;
  companyInfo: {
    name: string;
    address: string;
    vat: string;
    email: string;
    pec: string;
  };
  websiteFeatures?: string[];
}

const ASSISTANCE_DETAILS: Record<AssistanceType, string[]> = {
  relax: [
    "Gestione Dominio/Hosting/Email",
    "Pronto soccorso (risposta < 1h)",
    "Sicurezza 24/7 (monitoraggio e prevenzione)",
    "Manutenzione regolare (aggiornamenti WordPress/Plugin)",
    "Backup in Cloud (giornalieri)",
    "Controllo uptime e SSL",
    "Report mensile",
    "20% sconto su ticket extra"
  ],
  top: [
    "Tutti i servizi Relax inclusi",
    "Modifiche illimitate testi/immagini forniti dal cliente",
    "Ottimizzazione velocità continua",
    "Risposta prioritaria < 4h",
    "90% richieste evase in 48h"
  ],
  relax_plus: [
    "Gestione Dominio/Hosting/Email",
    "Pronto soccorso prioritario",
    "Sicurezza 24/7",
    "Supporto funzionalità avanzate (e-commerce, e-learning)",
    "Test su ambiente staging",
    "Manutenzione regolare",
    "Backup in Cloud (ogni 12h)",
    "Controllo uptime e SSL",
    "Report mensile",
    "20% sconto su ticket extra"
  ],
  advanced: [
    "Tutti i servizi Relax+ inclusi",
    "Modifiche illimitate testi/immagini",
    "Ottimizzazione velocità continua",
    "Supporto avanzato e-commerce/piattaforme",
    "Risposta prioritaria"
  ]
};

export function generateWebsiteContractPdf(data: ContractPdfData): jsPDF {
  const { contract, companyInfo, websiteFeatures = [] } = data;
  const doc = new jsPDF();
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = 20;

  // Helper functions
  const addTitle = (text: string, size = 14) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", "bold");
    doc.text(text, margin, y);
    y += size * 0.5;
  };

  const addParagraph = (text: string, size = 10) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(text, contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * size * 0.4 + 3;
  };

  const addBullet = (text: string, size = 10) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(text, contentWidth - 10);
    doc.text("•", margin, y);
    doc.text(lines, margin + 5, y);
    y += lines.length * size * 0.4 + 2;
  };

  const checkPageBreak = (needed = 40) => {
    if (y > doc.internal.pageSize.getHeight() - needed) {
      doc.addPage();
      y = 20;
    }
  };

  // HEADER
  doc.setFillColor(0, 51, 102);
  doc.rect(0, 0, pageWidth, 35, "F");
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text(companyInfo.name, margin, 18);
  
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(companyInfo.address, margin, 26);
  doc.text(`P.IVA: ${companyInfo.vat} | ${companyInfo.email}`, margin, 32);

  // Contract number and date
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.text(`Contratto ${contract.contract_number}`, pageWidth - margin - 60, 18);
  doc.setFontSize(9);
  doc.text(format(new Date(), "dd MMMM yyyy", { locale: it }), pageWidth - margin - 60, 26);

  y = 50;
  doc.setTextColor(0, 0, 0);

  // CONTRACT TITLE
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("CONTRATTO DI SVILUPPO SITO WEB E ASSISTENZA", margin, y);
  y += 15;

  // CLIENT DATA
  addTitle("DATI DEL CLIENTE", 12);
  y += 3;
  
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  
  const clientData = [
    ["Ragione Sociale:", contract.clients?.company_name || "-"],
    ["Indirizzo:", contract.clients?.legal_address || "-"],
    ["P.IVA:", contract.clients?.vat_number || "-"],
    ["C.F.:", contract.clients?.fiscal_code || "-"],
    ["PEC:", contract.clients?.pec || "-"],
    ["Legale Rappresentante:", contract.clients?.decision_maker_name || "-"],
  ];

  clientData.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, margin, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, margin + 45, y);
    y += 6;
  });

  y += 10;
  checkPageBreak();

  // ART. 1 - OGGETTO
  addTitle("Art. 1 - OGGETTO DEL CONTRATTO");
  y += 3;
  
  if (contract.contract_type === "sviluppo_assistenza") {
    addParagraph(
      `Il presente contratto ha per oggetto la realizzazione di un sito web professionale e la fornitura ` +
      `del servizio di assistenza tecnica per la durata del contratto. Il fornitore si impegna a sviluppare ` +
      `il sito web secondo le specifiche tecniche concordate e a fornire supporto tecnico continuativo.`
    );
  } else {
    addParagraph(
      `Il presente contratto ha per oggetto la fornitura del servizio di assistenza tecnica per il sito web ` +
      `del Cliente. Il fornitore si impegna a garantire il corretto funzionamento, la sicurezza e ` +
      `l'aggiornamento del sito per la durata del contratto.`
    );
  }

  y += 5;
  checkPageBreak();

  // ART. 2 - SPECIFICHE TECNICHE
  if (contract.contract_type === "sviluppo_assistenza" && websiteFeatures.length > 0) {
    addTitle("Art. 2 - SPECIFICHE TECNICHE");
    y += 3;
    addParagraph("Il sito web includerà le seguenti funzionalità:");
    
    websiteFeatures.forEach(feature => {
      addBullet(feature);
    });
    
    y += 5;
    checkPageBreak();
  }

  // ART. 3 - FASI DI LAVORO
  if (contract.contract_type === "sviluppo_assistenza") {
    addTitle("Art. 3 - FASI DI LAVORO E TEMPISTICHE");
    y += 3;
    
    addParagraph(
      `Lo sviluppo del sito web sarà completato entro ${contract.estimated_days} giorni lavorativi dalla data ` +
      `di sottoscrizione del presente contratto, con un massimo di ${contract.max_days} giorni in caso di ` +
      `richieste aggiuntive da parte del Cliente.`
    );
    
    addParagraph("Le fasi di sviluppo sono così suddivise:");
    addBullet("Fase 1 - Analisi e progettazione: definizione struttura e contenuti");
    addBullet("Fase 2 - Sviluppo mockup: realizzazione bozza grafica per approvazione");
    addBullet("Fase 3 - Sviluppo: implementazione tecnica del sito");
    addBullet("Fase 4 - Test e revisioni: verifiche tecniche e correzioni");
    addBullet("Fase 5 - Pubblicazione: messa online e formazione");
    
    y += 5;
    checkPageBreak();
  }

  // ART. 4 - SERVIZIO ASSISTENZA
  if (contract.assistance_type) {
    addTitle("Art. 4 - SERVIZIO DI ASSISTENZA");
    y += 3;
    
    const assistanceName = {
      relax: "RELAX",
      top: "TOP",
      relax_plus: "RELAX+",
      advanced: "ADVANCED"
    }[contract.assistance_type];
    
    addParagraph(
      `Il Cliente sottoscrive il servizio di Assistenza ${assistanceName} con fatturazione ` +
      `${contract.assistance_period === "mensile" ? "mensile" : "annuale"}.`
    );
    
    addParagraph("Il servizio include:");
    
    const features = ASSISTANCE_DETAILS[contract.assistance_type] || [];
    features.forEach(feature => {
      addBullet(feature);
    });
    
    y += 5;
    checkPageBreak();
  }

  // ART. 5 - DURATA
  addTitle("Art. 5 - DURATA DEL CONTRATTO");
  y += 3;
  
  addParagraph(
    `Il presente contratto ha durata di 12 (dodici) mesi a decorrere dalla data di attivazione. ` +
    `Alla scadenza, il contratto si intenderà automaticamente rinnovato per ulteriori 12 mesi, ` +
    `salvo disdetta scritta da comunicarsi almeno 30 giorni prima della scadenza.`
  );
  
  y += 5;
  checkPageBreak();

  // ART. 6 - CONDIZIONI ECONOMICHE
  addTitle("Art. 6 - CONDIZIONI ECONOMICHE");
  y += 3;

  if (contract.contract_type === "sviluppo_assistenza" && contract.website_price > 0) {
    addParagraph("SVILUPPO SITO WEB");
    
    const depositAmount = (contract.website_price * contract.payment_deposit_percent / 100).toFixed(2);
    const mockupAmount = (contract.website_price * contract.payment_mockup_percent / 100).toFixed(2);
    const finalAmount = (contract.website_price * contract.payment_final_percent / 100).toFixed(2);
    
    addBullet(`Acconto alla firma (${contract.payment_deposit_percent}%): € ${depositAmount} + IVA`);
    addBullet(`Approvazione mockup (${contract.payment_mockup_percent}%): € ${mockupAmount} + IVA`);
    addBullet(`Consegna finale (${contract.payment_final_percent}%): € ${finalAmount} + IVA`);
    addParagraph(`Totale sviluppo sito: € ${contract.website_price.toFixed(2)} + IVA`);
    
    y += 3;
  }

  if (contract.assistance_type) {
    addParagraph("SERVIZIO DI ASSISTENZA");
    
    if (contract.first_year_assistance_price > 0) {
      addBullet(`Primo anno (incluso nell'offerta): € ${contract.first_year_assistance_price.toFixed(2)} + IVA`);
    }
    
    if (contract.annual_assistance_price > 0) {
      addBullet(`Canone ${contract.assistance_period === "mensile" ? "mensile" : "annuale"} successivo: € ${contract.annual_assistance_price.toFixed(2)} + IVA`);
    }
    
    y += 3;
  }

  if (contract.hosting_annual_price > 0) {
    addParagraph("HOSTING E DOMINIO");
    addBullet(`Canone annuale hosting + dominio: € ${contract.hosting_annual_price.toFixed(2)} + IVA`);
  }

  y += 5;
  checkPageBreak(80);

  // ART. 7 - GARANZIE
  addTitle("Art. 7 - GARANZIE");
  y += 3;
  addParagraph(
    `Il fornitore garantisce: soddisfatti o rimborsati entro 14 giorni dall'attivazione del servizio ` +
    `di assistenza; backup giornalieri dei dati; uptime garantito al 99,9%; supporto tecnico ` +
    `negli orari lavorativi (Lun-Ven 9:00-18:00).`
  );

  y += 5;
  checkPageBreak(80);

  // SIGNATURES
  addTitle("ACCETTAZIONE E FIRMA");
  y += 10;

  doc.setFontSize(10);
  doc.text("Data: _____________________", margin, y);
  doc.text("Data: _____________________", pageWidth / 2 + 10, y);
  y += 15;

  doc.text("IL FORNITORE", margin, y);
  doc.text("IL CLIENTE", pageWidth / 2 + 10, y);
  y += 5;
  doc.text(companyInfo.name, margin, y);
  doc.text(contract.clients?.company_name || "", pageWidth / 2 + 10, y);
  y += 20;

  doc.text("Timbro e Firma", margin, y);
  doc.text("Timbro e Firma", pageWidth / 2 + 10, y);
  y += 5;

  doc.line(margin, y, margin + 60, y);
  doc.line(pageWidth / 2 + 10, y, pageWidth / 2 + 70, y);

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(128, 128, 128);
    doc.text(
      `${companyInfo.name} - ${contract.contract_number} - Pagina ${i} di ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: "center" }
    );
  }

  return doc;
}

export function downloadWebsiteContractPdf(data: ContractPdfData, filename?: string) {
  const doc = generateWebsiteContractPdf(data);
  const name = filename || `Contratto_${data.contract.contract_number}.pdf`;
  doc.save(name);
}
