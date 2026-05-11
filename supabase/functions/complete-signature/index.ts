import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsPDF } from "https://esm.sh/jspdf@2.5.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface CompleteSignaturePayload {
  signatureId: string;
  identityDocumentBase64: string;
  identityDocumentFilename: string;
  identityDocumentType: string;
  identityDocumentSize: number;
  consentText: string;
  eidasClauseText: string;
  signatureMethod: "otp_email" | "otp_whatsapp";
  deviceFingerprint: string;
}

async function calculateSHA256(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function base64ToUint8Array(base64: string): Uint8Array {
  const cleanBase64 = base64.includes(",") ? base64.split(",")[1] : base64;
  const binaryString = atob(cleanBase64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Fetch and convert image URL to base64 for PDF embedding
async function fetchImageAsBase64(url: string): Promise<{ base64: string; format: string } | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    
    const contentType = response.headers.get("content-type") || "image/png";
    const arrayBuffer = await response.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);
    
    let format = "PNG";
    if (contentType.includes("jpeg") || contentType.includes("jpg")) {
      format = "JPEG";
    } else if (contentType.includes("gif")) {
      format = "GIF";
    }
    
    return { base64, format };
  } catch (error) {
    console.error("Error fetching logo:", error);
    return null;
  }
}

// Sanitize text for PDF (standard fonts don't support all unicode)
function sanitizeForPdf(text: string): string {
  return text
    .replace(/→/g, " - ")
    .replace(/←/g, " - ")
    .replace(/€/g, "Euro ")
    .replace(/ª/g, "a")
    .replace(/º/g, "o")
    .replace(/è/g, "e'")
    .replace(/é/g, "e'")
    .replace(/à/g, "a'")
    .replace(/ò/g, "o'")
    .replace(/ù/g, "u'")
    .replace(/ì/g, "i'")
    .replace(/È/g, "E'")
    .replace(/À/g, "A'")
    .replace(/•/g, "-");
}

// Contract articles (legal text) - All 30 articles
const CONTRACT_ARTICLES = [
  {
    title: "Art. 1 - Oggetto del contratto",
    content: `1. Con il presente contratto il Locatore concede in noleggio al Conduttore, che accetta, le seguenti apparecchiature (di seguito anche "Beni" o "Apparecchiature"): Stampanti e multifunzioni (A4 e/o A3, B/N e/o Colore), dotate di funzioni di stampa, copia e scansione; Scanner professionali dedicati esclusivamente alla digitalizzazione di documenti; Plotter e stampanti di grande formato (stampa tecnica, grafica, poster, CAD, ecc.); eventuali accessori, moduli e componenti aggiuntive (finitori, alimentatori ADF, cassetti carta aggiuntivi, schede fax, ecc.).
2. I Beni sono identificati in apposito Allegato Tecnico (Allegato A), che riporta per ciascuna apparecchiatura: Marca e Modello; Matricola/Numero di serie; Tipologia (Multifunzione, Stampante, Scanner, Plotter); Formato (A4/A3/Grande formato); Colore o B/N; Data di consegna e installazione.
3. Il presente contratto disciplina: l'utilizzo dei Beni per la durata contrattuale; le condizioni economiche (canone, copie incluse, soglia assoluta, ecc.); la manutenzione ordinaria e straordinaria hardware; i servizi di monitoraggio (MPS Monitor, ERS Epson); le condizioni di assistenza tecnica remota e on-site; le responsabilita' del Cliente; le condizioni in caso di noleggio operativo tramite locataria terza.`
  },
  {
    title: "Art. 2 - Consegna, installazione e collaudo",
    content: `1. Le Apparecchiature saranno consegnate presso la sede operativa del Cliente.
2. CN Solution provvede a: a) consegna fisica del Bene; b) posizionamento e collegamento elettrico (presupponendo prese a norma gia' presenti); c) collegamento di rete (se infrastruttura esistente e funzionante); d) prima installazione e configurazione dei driver di stampa/scansione su tutti i computer presenti al momento dell'installazione; e) test di stampa e scansione.
3. Il Cliente, all'atto del collaudo, sottoscrive il Verbale di Consegna e Collaudo dichiarando che: l'apparecchiatura e' integra e funzionante; la configurazione iniziale sui PC presenti e' stata effettuata; non vi sono vizi apparenti o difformita'.
4. Eventuali difformita' o malfunzionamenti devono essere comunicati per iscritto entro 5 giorni lavorativi dalla data di consegna; in difetto, il Bene si intende accettato senza riserve.
5. Lo smaltimento degli imballaggi e' a carico del Cliente; CN Solution non e' tenuta a portar via gli imballi, salvo diverso accordo.`
  },
  {
    title: "Art. 3 - Durata, decorrenza e rinnovo",
    content: `1. La durata del contratto e' indicata nell'Allegato Tecnico.
2. La decorrenza del contratto coincide con la data di consegna e collaudo indicata nel Verbale.
3. Alla scadenza naturale il contratto si rinnova automaticamente per ulteriori 12 mesi alle stesse condizioni, salvo disdetta da comunicarsi con preavviso di almeno 60 giorni a mezzo PEC o raccomandata A/R.
4. In mancanza di disdetta, il Cliente sara' tenuto al pagamento dei canoni anche per i periodi di rinnovo.`
  },
  {
    title: "Art. 4 - Canone di noleggio e corrispettivi",
    content: `Il canone include: utilizzo del Bene per tutta la durata contrattuale; prima installazione sui PC presenti; carnet iniziale di 1 ora di assistenza tecnica; manutenzione hardware ordinaria e straordinaria (nei limiti di cui al contratto); consumabili inclusi, ove previsti; servizi di monitoraggio mediante MPS Monitor/ERS Epson.
Per i plotter grande formato, sono espressamente esclusi dal canone: gli inchiostri; le testine di stampa; le vaschette di manutenzione; altri materiali di consumo specifici. Tali elementi saranno fatturati a parte, secondo listino in vigore.`
  },
  {
    title: "Art. 5 - Modalita' di pagamento, ritardi e penali",
    content: `I canoni e gli altri corrispettivi saranno pagati con le seguenti modalita': SDD SEPA (addebito diretto bancario) e/o bonifico bancario alle coordinate comunicate da CN Solution. La scadenza dei pagamenti e' indicata in fattura.
In caso di ritardo superiore a 5 giorni rispetto alla scadenza: CN Solution potra' sospendere immediatamente l'erogazione dei servizi, inclusa assistenza tecnica e invio consumabili; tale sospensione non libera il Cliente dall'obbligo di pagamento.
In caso di ritardo superiore a 10 giorni lavorativi: maturano interessi di mora nella misura del 9% annuo; si applica una penale fissa di Euro 20,00 + IVA per ogni fattura pagata oltre il decimo giorno; CN Solution potra' esercitare la facolta' di blocco remoto dell'apparecchiatura.
In caso di SDD insoluto: sara' applicata una penale amministrativa di Euro 20,00 + IVA per ogni insoluto; in caso di piu' di 2 insoluti in 12 mesi, CN Solution potra' richiedere il pagamento anticipato dei canoni.`
  },
  {
    title: "Art. 6 - Copie e scansioni incluse, soglie periodiche e soglia assoluta",
    content: `1. Il contratto puo' prevedere copie e/o scansioni incluse, espresse in uno o piu' intervalli: mensile, trimestrale, semestrale, annuale, soglia assoluta.
2. Le copie/scansioni incluse possono essere distinte in: Copie/Stampate B/N; Copie/Stampate Colore; Scansioni da multifunzione; Scansioni da scanner professionali.
3. Le eccedenze rispetto alle copie/scansioni incluse saranno fatturate secondo i costi unitari indicati nell'Allegato Economico.
4. In alternativa o in aggiunta alle copie periodiche, il contratto puo' prevedere una Soglia Assoluta Cumulativa di copie e/o scansioni.
5. La Soglia Assoluta rappresenta il monte totale di copie/scansioni a disposizione del Cliente per l'intera durata contrattuale. Una volta esaurita, ogni ulteriore copia/scansione sara' fatturata come eccedenza.
6. In caso di disdetta anticipata, si applica un calcolo pro-rata della Soglia Assoluta.`
  },
  {
    title: "Art. 7 - Lettura contatori e obblighi di comunicazione",
    content: `Nei casi in cui le Apparecchiature siano dotate di sistemi di telemetria (MPS Monitor, ERS Epson, ecc.), le letture dei contatori avverranno automaticamente.
Qualora la telemetria non sia disponibile, il Cliente e' tenuto a comunicare mensilmente i contatori a: assistenza@cnsolution.it
In mancanza di comunicazione, CN Solution potra': stimare le copie/scansioni in base ai consumi storici; addebitare penali: prima mancata comunicazione Euro 50,00 + IVA; seconda mancata comunicazione Euro 100,00 + IVA; dalla terza in poi Euro 150,00 + IVA.
Oltre due mancate comunicazioni in 12 mesi, CN Solution potra' risolvere il contratto ai sensi dell'art. 1456 c.c.`
  },
  {
    title: "Art. 8 - Fatturazione e pro-rata (noleggio diretto)",
    content: `In caso di noleggio diretto (senza locataria), la fatturazione dei canoni e delle copie/scansioni avviene con cadenza quadrimestrale, il giorno 1 di: GENNAIO, APRILE, LUGLIO, OTTOBRE.
Se l'installazione avviene in corso di quadrimestre, al Cliente verra' fatturato un prezzo pro-rata per: il canone e le copie/scansioni incluse nel periodo.
In caso di noleggio tramite locataria, le modalita' di fatturazione saranno quelle previste dal contratto della locataria.`
  },
  {
    title: "Art. 9 - Copertura di stampa e variazione costo copia",
    content: `I costi copia B/N e Colore sono calcolati sulla base di una copertura media del 5% del foglio A4.
Qualora dai report emerga una copertura media superiore al 5%, CN Solution avra' facolta' di adeguare il costo copia in misura proporzionata al maggiore consumo.
In caso di copertura costantemente superiore al 10%, CN Solution potra': proporre un nuovo piano copie; aumentare ulteriormente il costo copia; proporre un contratto sostitutivo.
Eventuali variazioni saranno comunicate con preavviso minimo di 15 giorni.`
  },
  {
    title: "Art. 10 - Consumabili inclusi, esclusi e smarrimento",
    content: `1. Per stampanti e multifunzioni sono normalmente inclusi (se previsto): toner B/N; toner colore; tamburi; kit di manutenzione standard.
2. Per plotter e stampanti grande formato NON sono inclusi: inchiostri; testine di stampa; vaschette di manutenzione; altri materiali di consumo speciali.
3. Per scanner professionali: la sostituzione di rulli ADF, vetri scanner, pad separatori per usura normale puo' essere inclusa; elementi danneggiati da incuria restano a carico del Cliente.
4. Lo smaltimento di tutti i consumabili esausti e' sempre a carico del Cliente, in conformita' alle normative sui rifiuti speciali.
5. CN Solution puo' offrire un servizio di ritiro e smaltimento a pagamento, secondo preventivo.`
  },
  {
    title: "Art. 11 - Monitoraggio toner e consumabili - MPS Monitor",
    content: `1. CN Solution utilizza il software MPS Monitor per il monitoraggio remoto delle apparecchiature.
2. Per il funzionamento e' necessaria l'installazione di un connettore su un PC del Cliente, che deve: rimanere acceso durante il normale orario di lavoro; rimanere connesso a Internet; essere collegato alla stessa rete delle apparecchiature.
3. Il Cliente deve comunicare tempestivamente variazioni (formattazione PC, sostituzione PC, modifiche rete) a: assistenza@cnsolution.it
4. La mancata comunicazione esonera CN Solution da qualsiasi responsabilita' per mancato reintegro tempestivo dei consumabili.
5. Consumabili richiesti in urgenza per mancata telemetria: Euro 15,00 + IVA con consegna entro 2 giorni lavorativi.`
  },
  {
    title: "Art. 12 - Software ERS (Epson Remote Service)",
    content: `1. Per le apparecchiature Epson, puo' essere utilizzato il software ERS che consente: monitoraggio remoto; acquisizione contatori; gestione guasti; invio automatico inchiostri.
2. Le condizioni sono analoghe a quelle per MPS Monitor (art. 11).
3. CN Solution non risponde di ritardi dell'invio automatico per cause imputabili all'infrastruttura del Cliente.`
  },
  {
    title: "Art. 13 - Responsabilita' informatica e aggiornamenti di sistema",
    content: `1. Il Cliente e' unico responsabile della propria infrastruttura informatica: PC, server, rete, sistemi operativi, software gestionali, antivirus, VPN.
2. Aggiornamenti automatici dei sistemi operativi possono: modificare la gestione dei driver; impedire stampa o scansione; alterare la resa colore.
3. In caso di problemi generati da tali aggiornamenti: CN Solution non e' responsabile; eventuali interventi saranno a pagamento.
4. Il cliente resta comunque obbligato al pagamento dei canoni e delle copie/scansioni prodotte.
5. Se il Cliente incarica terzi per configurazioni, CN Solution non potra' essere ritenuta responsabile per problemi derivanti.`
  },
  {
    title: "Art. 14 - Assistenza tecnica hardware e software",
    content: `1. Compresa nel canone: assistenza hardware ordinaria e straordinaria per guasti non imputabili a incuria; interventi on-site e da remoto per ripristino del corretto funzionamento.
2. Non compresa nel canone: configurazioni di rete; problemi legati a PC, server, NAS; configurazioni di software gestionali; problemi nelle scansioni verso cartelle di rete; problemi legati ad aggiornamenti di sistemi operativi.
Tali interventi saranno tariffati secondo listino vigente, salvo utilizzo di carnet.`
  },
  {
    title: "Art. 15 - Installazioni successive, formattazioni e carnet di assistenza",
    content: `Il contratto include la prima installazione dei driver su tutti i PC presenti al momento dell'installazione iniziale.
Il Cliente riceve un carnet di 1 ora di assistenza tecnica aggiuntiva, utilizzabile per: installazione driver su nuovi PC; installazione driver dopo formattazione; riprogrammazione della macchina; piccoli interventi di ottimizzazione.
Le ore saranno scalate in base al tempo effettivo impiegato (minimo 30 minuti per interventi on-site).
Una volta esaurito il carnet, il Cliente potra': acquistare un nuovo carnet; richiedere interventi una tantum a pagamento; affidare la configurazione a terzi (a proprio rischio).`
  },
  {
    title: "Art. 16 - Chiamate urgenti",
    content: `Il Cliente puo' richiedere interventi in modalita' urgente o consegna urgente consumabili.
In tali casi: puo' essere applicata una maggiorazione fino al 30% sulle tariffe orarie; per consegna toner/inchiostri urgente: Euro 15,00 + IVA con consegna entro 2 giorni lavorativi, ove logisticamente possibile.`
  },
  {
    title: "Art. 17 - Blocco remoto della macchina per mancato pagamento",
    content: `1. In caso di mancato pagamento: superiore a 5 giorni: sospensione servizi; superiore a 10 giorni lavorativi: CN Solution puo' limitare o bloccare il funzionamento della macchina da remoto.
2. Il Cliente accetta che il blocco: non costituisce inadempimento da parte di CN Solution; non legittima sospensione dei pagamenti; e' una misura di autotutela proporzionata.
3. Il blocco verra' rimosso entro 24-48 ore lavorative dall'effettivo incasso.`
  },
  {
    title: "Art. 18 - Clausola di autotutela - Ritiro immediato del bene",
    content: `1. Nel caso di noleggio diretto (proprieta' CN Solution), in presenza di: reiterato mancato pagamento; uso improprio; violazioni gravi; situazioni di rischio per il bene; CN Solution potra' ritirare immediatamente il Bene.
2. Il Cliente si impegna a consentire l'accesso ai locali per il ritiro.
3. Il ritiro non esclude il diritto di CN Solution a richiedere i canoni dovuti e il risarcimento per danni.`
  },
  {
    title: "Art. 19 - Facolta' di chiusura del contratto da parte di CN Solution",
    content: `1. CN Solution potra' risolvere il contratto senza pretendere i canoni residui, nei casi in cui: la macchina presenta rotture gravi antieconomiche; i ricambi non siano piu' disponibili; la tecnologia sia obsoleta; la prosecuzione non sia conveniente.
2. In tali casi, CN Solution potra': ritirare il bene; chiudere senza addebito di canoni futuri; proporre un nuovo contratto con apparecchiatura aggiornata.
Il Cliente riconosce che si tratta di una facolta' di CN Solution, non di un diritto del Cliente.`
  },
  {
    title: "Art. 20 - Assistenza Clienti",
    content: `Per ogni problematica relativa alle macchine noleggiate e' possibile effettuare richieste tramite mail: assistenza@cnsolution.it
Uffici aperti: lunedi-venerdi, ore 9:00-13:00 e 15:00-18:00.`
  },
  {
    title: "Art. 21 - Prelazione di CN Solution sull'acquisto del bene",
    content: `In caso di: mancati pagamenti verso la locataria; risoluzione del contratto di noleggio operativo; volonta' della locataria di vendere o dismettere il bene; CN Solution ha diritto di prelazione sull'acquisto rispetto al Cliente e a terzi.`
  },
  {
    title: "Art. 22 - Cessione del contratto",
    content: `CN Solution ha facolta' di cedere il presente contratto, in tutto o in parte, a: altre societa' del gruppo; partner tecnici; societa' specializzate nel settore.
La cessione avverra' senza modifica delle condizioni economiche a carico del Cliente, che sin d'ora acconsente.`
  },
  {
    title: "Art. 23 - Furto, smarrimento e sottrazione del bene",
    content: `1. In caso di furto, smarrimento o rapina del Bene, il Cliente deve: sporgere denuncia alle autorita' entro 24 ore; inviarne copia a CN Solution via PEC: cnsolution@pec.it
2. Il Cliente sara' tenuto a: pagare tutte le rate residue fino alla scadenza naturale; oppure corrispondere il valore attuale del bene.
3. Importi minimi: Euro 1.000,00 + IVA per apparecchiature A4; Euro 2.000,00 + IVA per apparecchiature A3.
4. Per scanner e plotter: valore commerciale residuo stimato da CN Solution.
5. In presenza di locataria, si applicano inoltre le condizioni previste dal contratto della stessa.`
  },
  {
    title: "Art. 24 - Danni da incuria, scariche elettriche e danni ambientali",
    content: `1. In caso di danni dovuti a incuria, manomissioni, urti, cadute, liquidi, uso improprio, la riparazione e' a carico del Cliente.
2. In caso di danni da: scariche elettriche; sbalzi di corrente; fulmini; allagamenti; incendi; condizioni ambientali non idonee; CN Solution rediger' un preventivo di riparazione.
L'eventuale mancata riparazione non libera il Cliente dagli obblighi di pagamento dei canoni.`
  },
  {
    title: "Art. 25 - Disdetta anticipata e canoni residui",
    content: `1. In caso di disdetta anticipata per motivo non imputabile a CN Solution, il Cliente sara' obbligato a: corrispondere tutti i canoni residui; pagare tutte le eccedenze copie/scansioni; pagare i servizi tecnici gia' erogati.
2. Se prevista una Soglia Assoluta, verra' calcolata la soglia pro-rata; eventuali eccedenze saranno fatturate come extra.
3. In caso di noleggio tramite locataria, valgono le condizioni del contratto con la locataria.`
  },
  {
    title: "Art. 26 - Restituzione del bene",
    content: `1. Alla scadenza o risoluzione del contratto, il Cliente dovra' restituire il Bene: in normali condizioni di usura; completo di tutti gli accessori.
2. Le spese di trasporto e ritiro sono a carico del Cliente, salvo diverso accordo.`
  },
  {
    title: "Art. 27 - Legge applicabile e foro competente",
    content: `1. Il presente contratto e' regolato dalla legge italiana.
2. Per qualsiasi controversia sara' competente in via esclusiva il Foro di Napoli, con espressa rinuncia a qualsiasi altro foro concorrente.`
  },
  {
    title: "Art. 28 - Trattamento dei dati personali (GDPR)",
    content: `Il Cliente dichiara che i dati personali forniti si riferiscono a referenti aziendali autorizzati e di averli informati ai sensi del Regolamento (UE) 2016/679 (GDPR).
Il Cliente dichiara di aver ricevuto l'informativa sul trattamento dei dati personali e di prestare il proprio consenso per finalita' di marketing e contatto commerciale.
Il consenso potra' essere revocato in qualsiasi momento. Il mancato conferimento del consenso per le finalita' di marketing non pregiudica la conclusione e l'esecuzione del presente contratto.`
  },
  {
    title: "Art. 29 - Approvazione delle clausole vessatorie",
    content: `Ai sensi degli artt. 1341 e 1342 c.c., il Cliente dichiara di aver letto e di approvare specificamente le seguenti clausole:
- Art. 3-4 (Durata, decorrenza, rinnovo, canone)
- Art. 5-6 (Pagamento, penali, copie, soglie)
- Art. 7-8-9-10 (Lettura contatori, fatturazione, copertura, consumabili)
- Art. 11-12-13-14-15-16-17-18-19-20 (Monitoraggio, responsabilita', assistenza, carnet, urgenze, blocco remoto, autotutela, chiusura, assistenza clienti)
- Art. 21-22-23 (Prelazione, cessione, furto)
- Art. 24-25-26-27-28 (Danni, disdetta, restituzione, foro competente, GDPR)`
  },
  {
    title: "Art. 30 - Privacy",
    content: `Le Parti si prestano vicendevolmente il consenso al trattamento dei rispettivi dati personali, secondo i principi del Regolamento UE 679/2016.
Le Parti si impegnano al rigoroso rispetto della normativa con riferimento a qualunque dato personale raccolto, conservato, comunicato, diffuso o comunque trattato in adempimento o in conseguenza del presente contratto.`
  },
];

async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: CompleteSignaturePayload = await req.json();
    const {
      signatureId,
      identityDocumentBase64,
      identityDocumentFilename,
      identityDocumentType,
      identityDocumentSize,
      consentText,
      eidasClauseText,
      signatureMethod,
      deviceFingerprint,
    } = payload;

    if (!signatureId || !identityDocumentBase64) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const ipAddress = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || 
                      req.headers.get("cf-connecting-ip") || "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 1. Fetch signature record with contract data
    const { data: signature, error: sigError } = await supabase
      .from("contract_signatures")
      .select(`
        *,
        contracts:contract_id (
          id,
          contract_number,
          contract_type,
          monthly_fee,
          start_date,
          end_date,
          duration_months,
          company_id,
          fee_billing_frequency,
          copies_billing_frequency_mono,
          copies_billing_frequency_color,
          included_copies_bw,
          included_copies_color,
          extra_copy_cost_bw,
          extra_copy_cost_color,
          bank_practice_number,
          clients:client_id (
            id,
            company_name,
            legal_address,
            installation_address,
            vat_number,
            fiscal_code
          ),
          machines:machine_id (
            id,
            brand,
            model,
            serial_number,
            machine_type,
            ownership_bank_id
          )
        )
      `)
      .eq("id", signatureId)
      .single();

    if (sigError || !signature) {
      console.error("Signature not found:", sigError);
      return new Response(
        JSON.stringify({ success: false, error: "Signature not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (signature.status !== "pending") {
      return new Response(
        JSON.stringify({ success: false, error: "Signature already processed" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (signature.otp_code !== null) {
      return new Response(
        JSON.stringify({ success: false, error: "OTP not verified" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const contract = signature.contracts as any;
    const client = contract?.clients;
    const machine = contract?.machines;
    const contractId = signature.contract_id;
    const companyId = contract?.company_id || signature.company_id;

    // Fetch company info for logo
    let companyLogoUrl: string | null = null;
    if (companyId) {
      const { data: companyData } = await supabase
        .from("companies")
        .select("logo_url")
        .eq("id", companyId)
        .single();
      companyLogoUrl = companyData?.logo_url || null;
    }

    // Fetch installation meter reading for starting counters
    let installationReading: { counter_bw: number; counter_color: number; reading_date: string } | null = null;
    if (machine?.id) {
      const { data: readingData } = await supabase
        .from("meter_readings")
        .select("counter_bw, counter_color, reading_date")
        .eq("machine_id", machine.id)
        .eq("source", "installazione")
        .order("reading_date", { ascending: false })
        .limit(1)
        .single();
      if (readingData) {
        installationReading = readingData;
      }
    }

    // Fetch financing bank info if machine has ownership_bank_id
    let financingBankName: string | null = null;
    if (machine?.ownership_bank_id) {
      const { data: bankData } = await supabase
        .from("financing_banks")
        .select("name")
        .eq("id", machine.ownership_bank_id)
        .single();
      financingBankName = bankData?.name || null;
    }

    // Fetch counter groups with price tiers for accurate copy data
    const { data: counterGroups } = await supabase
      .from("contract_counter_groups")
      .select(`
        id, name, counter_type, billing_frequency,
        contract_price_tiers (from_copies, to_copies, price_per_copy)
      `)
      .eq("contract_id", contractId)
      .order("counter_type");
    
    const bwGroup = (counterGroups || []).find((g: any) => g.counter_type === "bw");
    const colorGroup = (counterGroups || []).find((g: any) => g.counter_type === "color");
    
    const FREQ_MULTIPLIER: Record<string, number> = {
      mensile: 1,
      bimestrale: 2,
      trimestrale: 3,
      quadrimestrale: 4,
      semestrale: 6,
      annuale: 12,
      biennale: 24,
      quinquennale: 60,
    };

    const getGroupData = (
      group: any,
      fallbackIncludedMonthly: number,
      fallbackCost: number,
      fallbackFreq: string,
    ) => {
      const frequency = group?.billing_frequency || fallbackFreq || "mensile";

      // Priority: explicit tiers from counter groups (already period-based)
      if (group?.contract_price_tiers?.length > 0) {
        const tiers = group.contract_price_tiers;
        const includedTier = tiers.find((t: any) => t.price_per_copy === 0);
        const extraTier = tiers.find((t: any) => t.price_per_copy > 0);
        return {
          included: includedTier?.to_copies || 0,
          extraCost: extraTier?.price_per_copy || fallbackCost,
          frequency,
        };
      }

      // Fallback: DB stores included copies as MONTHLY base → scale to billing period
      const multiplier = FREQ_MULTIPLIER[frequency] || 1;
      const included = Math.round((fallbackIncludedMonthly || 0) * multiplier);
      return { included, extraCost: fallbackCost, frequency };
    };
    
    const bwData = getGroupData(bwGroup, contract?.included_copies_bw || 0, contract?.extra_copy_cost_bw || 0.01, contract?.copies_billing_frequency_mono || "mensile");
    const colorData = getGroupData(colorGroup, contract?.included_copies_color || 0, contract?.extra_copy_cost_color || 0.08, contract?.copies_billing_frequency_color || "mensile");
    
    const FREQ_LABELS: Record<string, string> = {
      mensile: "Mensile",
      trimestrale: "Trimestrale",
      semestrale: "Semestrale",
      annuale: "Annuale",
      biennale: "Biennale",
      quinquennale: "Quinquennale",
    };

    const signedAt = new Date().toISOString();
    const signedAtDate = new Date(signedAt);
    const signedAtHuman = signedAtDate.toLocaleString("it-IT", { timeZone: "Europe/Rome" });
    const signedDateOnly = signedAtDate.toLocaleDateString("it-IT", { timeZone: "Europe/Rome" });
    const fullConsentText = `${consentText} | ${eidasClauseText}`;

    // 3. Calculate document hash
    const contractDataForHash = {
      contractNumber: contract?.contract_number,
      contractType: contract?.contract_type,
      signedAt,
      signatureId,
      signerName: signature.signer_name,
      signerEmail: signature.signer_email,
    };
    const documentHash = await calculateSHA256(JSON.stringify(contractDataForHash));

    // 4. Upload identity document to storage
    const fileExt = identityDocumentFilename.split(".").pop()?.toLowerCase() || "jpg";
    const idDocPath = `${contractId}/identity-doc-${signatureId}.${fileExt}`;
    const identityDocBytes = base64ToUint8Array(identityDocumentBase64);

    const { error: idUploadError } = await supabase.storage
      .from("contract-attachments")
      .upload(idDocPath, identityDocBytes, {
        contentType: identityDocumentType,
        upsert: true,
      });

    if (idUploadError) {
      console.error("Failed to upload identity document:", idUploadError);
      return new Response(
        JSON.stringify({ success: false, error: "Failed to upload identity document" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: idUrlData } = supabase.storage
      .from("contract-attachments")
      .getPublicUrl(idDocPath);
    const identityDocumentUrl = idUrlData.publicUrl;

    // =====================================================
    // 5. Generate COMPLETE signed contract PDF
    // =====================================================
    
    // Pre-fetch company logo for PDF embedding
    let logoImageData: { base64: string; format: string } | null = null;
    if (companyLogoUrl) {
      logoImageData = await fetchImageAsBase64(companyLogoUrl);
    }
    
    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const marginLeft = 40;
    const marginRight = 40;
    const contentWidth = pageWidth - marginLeft - marginRight;
    const lineHeight = 13;
    let cursorY = 40;

    // Colors
    const COLORS = {
      primary: [0, 51, 102] as const,
      accent: [0, 128, 96] as const,
      success: [34, 139, 34] as const,
      text: [30, 30, 30] as const,
      muted: [100, 100, 100] as const,
      white: [255, 255, 255] as const,
      lightBg: [248, 250, 252] as const,
      border: [200, 200, 200] as const,
      headerBg: [0, 51, 102] as const,
    };

    const checkPageBreak = (needed: number = 40) => {
      if (cursorY + needed > pageHeight - 70) {
        pdf.addPage();
        cursorY = 40;
        addHeader();
        cursorY = 75;
      }
    };

    const addHeader = () => {
      // Blue header bar
      pdf.setFillColor(COLORS.headerBg[0], COLORS.headerBg[1], COLORS.headerBg[2]);
      pdf.rect(0, 0, pageWidth, 50, "F");
      
      // Logo image or fallback text
      if (logoImageData) {
        try {
          // Add logo image (40px height, proportional width)
          const logoHeight = 35;
          const logoWidth = logoHeight * 3; // Approximate aspect ratio
          pdf.addImage(
            `data:image/${logoImageData.format.toLowerCase()};base64,${logoImageData.base64}`,
            logoImageData.format,
            marginLeft,
            8,
            logoWidth,
            logoHeight
          );
        } catch (e) {
          // Fallback to text if image fails
          console.error("Logo image error:", e);
          pdf.setFontSize(20);
          pdf.setFont("helvetica", "bold");
          pdf.setTextColor(255, 255, 255);
          pdf.text("CN SOLUTION S.R.L.", marginLeft, 30);
        }
      } else {
        // Fallback text logo
        pdf.setFontSize(20);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(255, 255, 255);
        pdf.text("CN", marginLeft, 30);
        pdf.setFontSize(12);
        pdf.text("SOLUTION S.R.L.", marginLeft + 28, 30);
        pdf.setFontSize(8);
        pdf.setFont("helvetica", "italic");
        pdf.text("One Partner. Every Solution.", marginLeft, 42);
      }
      
      // Contract number on right
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      pdf.setTextColor(255, 255, 255);
      pdf.text(`Contratto: ${contract?.contract_number || ""}`, pageWidth - marginRight, 25, { align: "right" });
      
      // Signed badge
      pdf.setFillColor(COLORS.success[0], COLORS.success[1], COLORS.success[2]);
      pdf.roundedRect(pageWidth - marginRight - 120, 32, 120, 14, 3, 3, "F");
      pdf.setFontSize(8);
      pdf.setTextColor(255, 255, 255);
      pdf.text("FIRMATO DIGITALMENTE", pageWidth - marginRight - 60, 42, { align: "center" });
    };

    const addFooter = (pageNum: number) => {
      pdf.setFontSize(7);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(COLORS.muted[0], COLORS.muted[1], COLORS.muted[2]);
      pdf.text("CN Solution S.r.l. - Viale della resistenza 227, 80143 Napoli (NA) - info@cnsolution.it - www.cnsolution.it", pageWidth / 2, pageHeight - 20, { align: "center" });
      pdf.text(`Pag. ${pageNum}`, pageWidth - marginRight, pageHeight - 20, { align: "right" });
      
      // Signature line for article pages
      pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
      pdf.line(pageWidth - marginRight - 130, pageHeight - 40, pageWidth - marginRight, pageHeight - 40);
      pdf.setFontSize(7);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
      pdf.text("Firma per presa visione:", pageWidth - marginRight - 130, pageHeight - 45);
    };

    const addTitle = (text: string, size = 14) => {
      checkPageBreak(30);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(size);
      pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
      pdf.text(sanitizeForPdf(text), marginLeft, cursorY);
      cursorY += size + 8;
    };

    const addSectionTitle = (text: string) => {
      checkPageBreak(20);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.setTextColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
      pdf.text(sanitizeForPdf(text), marginLeft, cursorY);
      cursorY += 14;
    };

    const addText = (text: string, indent = 0, bold = false) => {
      pdf.setFont("helvetica", bold ? "bold" : "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
      const sanitized = sanitizeForPdf(text);
      const lines = pdf.splitTextToSize(sanitized, contentWidth - indent) as string[];
      for (const line of lines) {
        checkPageBreak(lineHeight);
        pdf.text(line, marginLeft + indent, cursorY);
        cursorY += lineHeight;
      }
    };

    const addLabelValue = (label: string, value: string, y: number, x: number = marginLeft) => {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(COLORS.muted[0], COLORS.muted[1], COLORS.muted[2]);
      pdf.text(label, x, y);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
      pdf.text(value, x, y + 12);
    };

    const addLine = () => {
      checkPageBreak(10);
      pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
      pdf.line(marginLeft, cursorY, pageWidth - marginRight, cursorY);
      cursorY += 10;
    };

    const addInfoBox = (content: { label: string; value: string }[], bgColor = COLORS.lightBg) => {
      const boxHeight = 50;
      checkPageBreak(boxHeight + 10);
      pdf.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
      pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
      pdf.roundedRect(marginLeft, cursorY, contentWidth, boxHeight, 4, 4, "FD");
      
      const cols = Math.min(content.length, 4);
      const colWidth = contentWidth / cols;
      content.forEach((item, i) => {
        addLabelValue(item.label, item.value, cursorY + 12, marginLeft + 10 + (i % cols) * colWidth);
      });
      cursorY += boxHeight + 10;
    };

    // ===== PAGE 1: HEADER & CONTRACT DATA =====
    addHeader();
    cursorY = 65;

    // Client Section
    addSectionTitle("DATI CLIENTE");
    if (client) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
      pdf.text(client.company_name || "", marginLeft, cursorY);
      cursorY += 14;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      if (client.legal_address) { pdf.text(`Sede: ${client.legal_address}`, marginLeft, cursorY); cursorY += 12; }
      if (client.vat_number) {
        let taxLine = `P.IVA: ${client.vat_number}`;
        if (client.fiscal_code) taxLine += `    C.F.: ${client.fiscal_code}`;
        pdf.text(taxLine, marginLeft, cursorY);
        cursorY += 12;
      }
    }
    cursorY += 8;

    // Contract Summary Box
    const startDateFmt = contract?.start_date ? new Date(contract.start_date).toLocaleDateString("it-IT") : "N/D";
    const endDateFmt = contract?.end_date ? new Date(contract.end_date).toLocaleDateString("it-IT") : "N/D";
    addInfoBox([
      { label: "Contratto N.", value: contract?.contract_number || "N/D" },
      { label: "Tipo", value: (contract?.contract_type || "noleggio").replace(/_/g, " ") },
      { label: "Durata", value: `${contract?.duration_months || 0} mesi` },
      { label: "Canone", value: `Euro ${(contract?.monthly_fee || 0).toFixed(2)} + IVA/mese` },
    ]);
    addInfoBox([
      { label: "Decorrenza", value: startDateFmt },
      { label: "Scadenza", value: endDateFmt },
      { label: "Fatturazione", value: FREQ_LABELS[contract?.fee_billing_frequency] || "Mensile" },
      { label: "Stato", value: "FIRMATO" },
    ]);

    // Copies Section
    addSectionTitle("DETTAGLIO COPIE E SCANSIONI");
    const tableX = marginLeft;
    const colWidths = [90, 80, 70, 70, 90];
    const tableWidth = colWidths.reduce((a, b) => a + b, 0);
    const tableStartY = cursorY;

    // Table Header
    pdf.setFillColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    pdf.rect(tableX, cursorY, tableWidth, 16, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "bold");
    const headers = ["Tipo", "Fatturazione", "Da copie", "A copie", "Costo"];
    let xPos = tableX + 5;
    headers.forEach((h, i) => { pdf.text(h, xPos, cursorY + 11); xPos += colWidths[i]; });
    cursorY += 16;

    pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);

    const isMono = machine?.machine_type === "mono";
    const hideColor = isMono || (colorData.included === 0 && colorData.extraCost === 0);

    const rows: string[][] = [
      ["Copie B/N incluse", FREQ_LABELS[bwData.frequency] || "Mensile", "0", bwData.included.toLocaleString("it-IT"), "Incluse"],
      ["Copie B/N extra", FREQ_LABELS[bwData.frequency] || "Mensile", (bwData.included + 1).toLocaleString("it-IT"), "illimitate", `Euro ${bwData.extraCost.toFixed(4)}`],
    ];
    if (!hideColor) {
      rows.push(
        ["Copie Colore incluse", FREQ_LABELS[colorData.frequency] || "Mensile", "0", colorData.included.toLocaleString("it-IT"), "Incluse"],
        ["Copie Colore extra", FREQ_LABELS[colorData.frequency] || "Mensile", (colorData.included + 1).toLocaleString("it-IT"), "illimitate", `Euro ${colorData.extraCost.toFixed(4)}`]
      );
    }

    rows.forEach((row, idx) => {
      const bg = idx % 2 === 0 ? [255, 255, 255] : [248, 250, 252];
      pdf.setFillColor(bg[0], bg[1], bg[2]);
      pdf.rect(tableX, cursorY, tableWidth, 14, "F");
      xPos = tableX + 5;
      row.forEach((cell, i) => { pdf.text(cell, xPos, cursorY + 10); xPos += colWidths[i]; });
      cursorY += 14;
    });

    pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
    pdf.rect(tableX, tableStartY, tableWidth, cursorY - tableStartY);
    cursorY += 6;
    pdf.setFontSize(7);
    pdf.setTextColor(COLORS.muted[0], COLORS.muted[1], COLORS.muted[2]);
    pdf.text("* Copertura standard 5% foglio A4 80gr.", marginLeft, cursorY);
    cursorY += 14;

    // Machine Section
    addSectionTitle("APPARECCHIATURA");
    const machineTableY = cursorY;
    pdf.setFillColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    pdf.rect(marginLeft, cursorY, contentWidth, 16, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "bold");
    pdf.text("Marca - Modello - Matricola", marginLeft + 5, cursorY + 11);
    pdf.text("Indirizzo Installazione", marginLeft + 220, cursorY + 11);
    cursorY += 16;

    pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
    pdf.setFont("helvetica", "normal");
    pdf.setFillColor(255, 255, 255);
    pdf.rect(marginLeft, cursorY, contentWidth, 14, "F");
    if (machine) {
      const machineText = `${machine.brand || ""} ${machine.model || ""} (S/N: ${machine.serial_number || ""})`;
      const installAddr = client?.installation_address || client?.legal_address || "-";
      pdf.text(machineText.substring(0, 50), marginLeft + 5, cursorY + 10);
      pdf.text(installAddr.substring(0, 40), marginLeft + 220, cursorY + 10);
    } else {
      pdf.text("Nessuna macchina associata", marginLeft + 5, cursorY + 10);
    }
    cursorY += 14;
    pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
    pdf.rect(marginLeft, machineTableY, contentWidth, cursorY - machineTableY);

    // Starting Counters Section
    if (installationReading) {
      cursorY += 10;
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
      pdf.text("Contatori di partenza:", marginLeft, cursorY);
      pdf.setFont("helvetica", "normal");
      
      const installDateFmt = new Date(installationReading.reading_date).toLocaleDateString("it-IT");
      let counterText = `B/N: ${(installationReading.counter_bw || 0).toLocaleString("it-IT")}`;
      if (!isMono) {
        counterText += `  |  Colore: ${(installationReading.counter_color || 0).toLocaleString("it-IT")}`;
      }
      counterText += `  |  Data: ${installDateFmt}`;
      
      pdf.text(counterText, marginLeft + 50, cursorY);
      cursorY += 10;
    }

    // Bank Info (for noleggio_finanziato contracts)
    if (contract?.contract_type === "noleggio_finanziato") {
      const hasBankInfo = financingBankName || contract?.bank_practice_number;
      if (hasBankInfo) {
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
        pdf.text("Finanziamento:", marginLeft, cursorY);
        pdf.setFont("helvetica", "normal");
        
        let bankText = "";
        if (financingBankName) {
          bankText = `Banca: ${financingBankName}`;
        }
        if (contract?.bank_practice_number) {
          bankText += (bankText ? "  |  " : "") + `N. Pratica: ${contract.bank_practice_number}`;
        }
        
        pdf.text(bankText, marginLeft + 35, cursorY);
        cursorY += 10;
      }
    }

    // ===== PAGES 2+: CONTRACT ARTICLES =====
    pdf.addPage();
    cursorY = 40;
    addHeader();
    cursorY = 75;
    addTitle("CONDIZIONI GENERALI DI CONTRATTO", 14);
    addLine();

    for (const article of CONTRACT_ARTICLES) {
      checkPageBreak(55);
      addSectionTitle(article.title);
      addText(article.content, 5);
      cursorY += 6;
    }

    // ===== SIGNATURE PAGE =====
    pdf.addPage();
    cursorY = 40;
    addHeader();
    cursorY = 75;

    // Green success banner
    pdf.setFillColor(34, 139, 34);
    pdf.roundedRect(marginLeft, cursorY, contentWidth, 30, 4, 4, "F");
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(255, 255, 255);
    pdf.text("CONTRATTO FIRMATO CON SUCCESSO", pageWidth / 2, cursorY + 20, { align: "center" });
    cursorY += 45;

    // Signer info box
    pdf.setFillColor(COLORS.lightBg[0], COLORS.lightBg[1], COLORS.lightBg[2]);
    pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
    pdf.roundedRect(marginLeft, cursorY, contentWidth, 80, 4, 4, "FD");
    
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    pdf.text("DATI FIRMATARIO", marginLeft + 10, cursorY + 16);
    
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
    pdf.text(`Nome: ${signature.signer_name}`, marginLeft + 10, cursorY + 32);
    pdf.text(`Email: ${signature.signer_email}`, marginLeft + 10, cursorY + 46);
    if (signature.signer_phone) pdf.text(`Telefono: ${signature.signer_phone}`, marginLeft + 10, cursorY + 60);
    pdf.text(`Ruolo: ${(signature.signer_role || "firmatario").replace(/_/g, " ")}`, marginLeft + 10, cursorY + (signature.signer_phone ? 74 : 60));
    
    pdf.text(`Data e Ora: ${signedAtHuman}`, marginLeft + contentWidth / 2, cursorY + 32);
    pdf.text(`Metodo: ${signatureMethod === "otp_email" ? "OTP via Email" : "OTP via WhatsApp"}`, marginLeft + contentWidth / 2, cursorY + 46);
    cursorY += 95;

    // Audit Trail Box
    pdf.setFillColor(248, 248, 248);
    pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
    pdf.roundedRect(marginLeft, cursorY, contentWidth, 100, 4, 4, "FD");
    
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    pdf.text("AUDIT TRAIL", marginLeft + 10, cursorY + 16);
    
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
    pdf.text(`Hash Documento (SHA-256):`, marginLeft + 10, cursorY + 32);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.text(documentHash, marginLeft + 10, cursorY + 44);
    
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(`Indirizzo IP: ${ipAddress}`, marginLeft + 10, cursorY + 58);
    pdf.text(`User Agent: ${userAgent.substring(0, 80)}...`, marginLeft + 10, cursorY + 72);
    pdf.text(`Device Fingerprint: ${deviceFingerprint.substring(0, 60)}...`, marginLeft + 10, cursorY + 86);
    cursorY += 115;

    // eIDAS Legal Clause
    pdf.setFillColor(255, 250, 240);
    pdf.setDrawColor(255, 193, 7);
    pdf.setLineWidth(1);
    pdf.roundedRect(marginLeft, cursorY, contentWidth, 50, 4, 4, "FD");
    pdf.setLineWidth(0.5);
    
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
    pdf.text("CLAUSOLA LEGALE eIDAS", marginLeft + 10, cursorY + 14);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    const eidasLines = pdf.splitTextToSize(sanitizeForPdf(eidasClauseText), contentWidth - 20) as string[];
    eidasLines.forEach((line: string, i: number) => {
      pdf.text(line, marginLeft + 10, cursorY + 28 + i * 10);
    });
    cursorY += 65;

    // Consent Box
    pdf.setFillColor(COLORS.lightBg[0], COLORS.lightBg[1], COLORS.lightBg[2]);
    pdf.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
    pdf.roundedRect(marginLeft, cursorY, contentWidth, 45, 4, 4, "FD");
    
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(COLORS.text[0], COLORS.text[1], COLORS.text[2]);
    pdf.text("CONSENSI RACCOLTI", marginLeft + 10, cursorY + 14);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    const consentLines = pdf.splitTextToSize(sanitizeForPdf(consentText), contentWidth - 20) as string[];
    consentLines.slice(0, 2).forEach((line: string, i: number) => {
      pdf.text(line, marginLeft + 10, cursorY + 28 + i * 9);
    });
    cursorY += 60;

    // Final Signature Block
    checkPageBreak(80);
    pdf.setFillColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    pdf.roundedRect(marginLeft, cursorY, contentWidth, 60, 4, 4, "F");
    
    pdf.setFontSize(11);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(255, 255, 255);
    pdf.text("FIRMATO DIGITALMENTE DA:", marginLeft + 15, cursorY + 18);
    
    pdf.setFontSize(16);
    pdf.text(signature.signer_name.toUpperCase(), marginLeft + 15, cursorY + 38);
    
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.text(`in data ${signedDateOnly}`, marginLeft + 15, cursorY + 52);

    // Generate PDF bytes
    const pdfArrayBuffer = pdf.output("arraybuffer");
    const signedPdfBytes = new Uint8Array(pdfArrayBuffer);
    const signedPdfPath = `${contractId}/contratto-firmato-${signatureId}.pdf`;

    const { error: pdfUploadError } = await supabase.storage
      .from("contract-attachments")
      .upload(signedPdfPath, signedPdfBytes, {
        contentType: "application/pdf",
        upsert: true,
      });

    let signedContractUrl: string | null = null;
    if (!pdfUploadError) {
      const { data: pdfUrlData } = supabase.storage
        .from("contract-attachments")
        .getPublicUrl(signedPdfPath);
      signedContractUrl = pdfUrlData.publicUrl;
    }

    // 6. Create contract_attachments records
    const attachments = [];

    if (signedContractUrl) {
      attachments.push({
        contract_id: contractId,
        company_id: companyId,
        file_name: `Contratto Firmato OTP - ${signature.signer_name}.pdf`,
        file_url: signedContractUrl,
        file_type: "application/pdf",
        file_size: signedPdfBytes.length,
        description: `Contratto firmato digitalmente via ${
          signatureMethod === "otp_email" ? "OTP Email" : "OTP WhatsApp"
        } il ${signedDateOnly}`,
        visible_to_customer: true,
      });
    }

    attachments.push({
      contract_id: contractId,
      company_id: companyId,
      file_name: `Documento Identita' - ${signature.signer_name}.${fileExt}`,
      file_url: identityDocumentUrl,
      file_type: identityDocumentType,
      file_size: identityDocumentSize,
      description: "Documento di identita' allegato alla firma digitale",
      visible_to_customer: false,
    });

    const { error: attachError } = await supabase
      .from("contract_attachments")
      .insert(attachments);

    if (attachError) {
      console.error("Failed to create attachments:", attachError);
    }

    // 7. Update signature record
    const { error: updateSigError } = await supabase
      .from("contract_signatures")
      .update({
        signature_data: `OTP_VERIFIED:${signedAt}`,
        signed_at: signedAt,
        ip_address: ipAddress,
        user_agent: userAgent,
        status: "signed",
        signature_method: signatureMethod,
        consent_accepted_at: signedAt,
        consent_text: fullConsentText,
        document_hash: documentHash,
        identity_document_url: identityDocumentUrl,
        signed_contract_url: signedContractUrl,
      })
      .eq("id", signatureId);

    if (updateSigError) {
      console.error("Failed to update signature:", updateSigError);
      return new Response(
        JSON.stringify({ success: false, error: "Failed to update signature record" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 8. Update contract status
    await supabase
      .from("contracts")
      .update({
        signature_status: "signed",
        signed_at: signedAt,
        signed_by_name: signature.signer_name,
      })
      .eq("id", contractId);

    // 9. Log activity
    await supabase.from("signature_activity_log").insert({
      signature_id: signatureId,
      action: signatureMethod === "otp_email" ? "signed_otp_email" : "signed_otp_whatsapp",
      method: signatureMethod,
      ip_address: ipAddress,
      user_agent: userAgent,
      device_fingerprint: deviceFingerprint,
      document_hash: documentHash,
      otp_channel: signatureMethod.replace("otp_", ""),
      metadata: {
        consent_accepted: true,
        consent_text: fullConsentText,
        identity_document_attached: true,
        signed_pdf_generated: !!signedContractUrl,
      },
    });

    console.log(`Signature ${signatureId} completed successfully`);

    return new Response(
      JSON.stringify({
        success: true,
        signed_contract_url: signedContractUrl,
        document_hash: documentHash,
        signed_at: signedAt,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Unexpected error in complete-signature:", err);
    return new Response(
      JSON.stringify({ success: false, error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}

serve(handler);
