import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigationGuard } from "@/hooks/useNavigationGuard";
import { UnsavedChangesDialog } from "@/components/ui/UnsavedChangesDialog";
import { CommissionActivityTimeline } from "@/components/contratti/CommissionActivityTimeline";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SignaturePad } from "@/components/signature/SignaturePad";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useSalesCommissions, type SalesCommission, type CommissionLine } from "@/hooks/useSalesCommissions";
import { useEmployees } from "@/hooks/useEmployees";
import { useSalesReferrers } from "@/hooks/useSalesReferrers";
import { useProducts, type Product } from "@/hooks/useProducts";
import { useDebounce } from "@/hooks/use-debounce";
import { useCommissionAttachments, useGenerateUploadToken, useDeleteCommissionAttachment, ATTACHMENT_CATEGORIES } from "@/hooks/useCommissionAttachments";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuthContext } from "@/contexts/AuthContext";
import { Save, Send, ArrowLeft, Plus, Trash2, Search, MapPin, Building2, UserPlus, X, Check, ChevronDown, FileDown, ChevronRight, User, Package, Printer, FileText, PenTool, ClipboardList, Mail, Loader2, Link, Download, Paperclip, Upload } from "lucide-react";
import { generateCommissionPdf, generateDocumentHash } from "@/lib/commissionPdfGenerator";
import { toast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { parseAddressComponents } from "@/lib/parseAddressComponents";
import { useCarnetPresets, type CarnetPreset } from "@/hooks/useCarnetPresets";
import { useOpenApiCompany, type OpenApiSearchResult, type SedeOperativa } from "@/hooks/useOpenApiCompany";
import { useQuoteIncludedServices, filterServicesByDeviceType, isServiceDefaultForDeviceType, type QuoteIncludedService } from "@/hooks/useQuoteIncludedServices";
import { Wrench, Shield, Monitor as MonitorIcon, Settings2 } from "lucide-react";
import { DEVICE_TYPES } from "@/lib/modelCategories";

const OLD_DEFAULT_NOTE_START = "Il noleggio riguarda esclusivamente il bene hardware fornito.";
const OLD_DEFAULT_VENDITA_START = "Condizioni generali di vendita";

function buildDefaultNoteVendita(): string {
  return `CONDIZIONI DI VENDITA PER PRODOTTI ORDINATI SU SPECIFICA COMMESSA DEL CLIENTE

1. Oggetto
Le presenti condizioni disciplinano la vendita da parte di CN Solution S.r.l. di prodotti hardware, informatici, elettronici, arredi, stampanti, server, NAS, computer, accessori e/o altri beni ordinati su specifica richiesta del Cliente e non facenti parte della normale disponibilità immediata di magazzino.

2. Formazione dell'ordine
L'ordine si intende perfezionato ed efficace solo a seguito di accettazione scritta da parte di CN Solution S.r.l..

3. Ordini su commessa / merce dedicata
I prodotti ordinati su specifica richiesta del Cliente, approvvigionati da CN Solution S.r.l. presso fornitori o distributori appositamente per l'esecuzione della commessa, si considerano beni acquistati su ordinazione dedicata.
Tali ordini, una volta confermati per iscritto da CN Solution S.r.l. o una volta effettuato l'ordine al fornitore, non possono essere annullati, revocati o modificati unilateralmente dal Cliente, salvo diverso accordo scritto.

4. Prezzi
Tutti i prezzi si intendono al netto di IVA, trasporto, facchinaggio, montaggio, installazione, configurazione software, avviamento, formazione, smaltimento usato, consumabili, canoni, licenze, servizi accessori e qualsiasi altra attività non espressamente inclusa nell'offerta scritta.

5. Termini di consegna
I termini di consegna eventualmente indicati da CN Solution S.r.l. hanno natura meramente indicativa e non essenziale, salvo diverso accordo scritto.
Eventuali ritardi dovuti a indisponibilità del produttore, del distributore, del vettore, a difficoltà logistiche, ritardi di approvvigionamento, cause di forza maggiore o fatti non imputabili a CN Solution S.r.l. non daranno diritto al Cliente ad annullare l'ordine, rifiutare la merce o pretendere risarcimenti, salvo dolo o colpa grave.

6. Consegna, verifica e contestazioni
Al momento della consegna il Cliente è tenuto a verificare immediatamente:
a) l'integrità degli imballi;
b) la corrispondenza quantitativa dei colli;
c) l'eventuale presenza di danni visibili o anomalie manifeste.
Eventuali contestazioni dovranno essere annotate sul documento di trasporto con riserva specifica e comunicate per iscritto a CN Solution S.r.l. senza ritardo.

7. Installazione e configurazione
Salvo espresso accordo scritto, la vendita del bene non comprende attività di installazione, configurazione, migrazione dati, collegamento a reti o server, montaggio, formazione del personale, configurazione software, recupero dati o altri servizi tecnici accessori, che saranno oggetto di separata quotazione.

8. Responsabilità sulle specifiche richieste dal Cliente
CN Solution S.r.l. non risponde di incompatibilità, inidoneità o limitazioni funzionali derivanti da specifiche tecniche, scelte di configurazione, richieste di marca/modello, compatibilità ambientali o indicazioni fornite dal Cliente, ove il bene consegnato corrisponda a quanto richiesto o approvato dal medesimo.

9. Pagamenti
I pagamenti dovranno essere effettuati nei termini indicati in offerta, fattura o conferma d'ordine.
In caso di ritardato pagamento decorreranno gli interessi di mora nella misura prevista dalla normativa vigente, oltre alle eventuali spese di recupero.

10. Riserva della proprietà
Fino all'integrale pagamento del prezzo, il bene resterà di proprietà di CN Solution S.r.l., anche se già consegnato o installato, fatti salvi i rischi a carico del Cliente dal momento della consegna.

11. Garanzia
Per le vendite tra professionisti si applicano le garanzie previste dalla legge, con obbligo del Cliente di denunciare eventuali vizi nei termini di legge, salvo diverso accordo scritto.
Resta ferma, ove applicabile, la garanzia legale di conformità prevista dalla normativa inderogabile a tutela del consumatore.

12. Resi e restituzioni
Salvo difetti coperti da garanzia o diverso accordo scritto, non sono accettati resi di beni ordinati su specifica commessa, beni fuori catalogo, beni approvvigionati su richiesta, beni configurati su misura o prodotti personalizzati.

13. Foro competente
Per ogni controversia sarà competente in via esclusiva il Foro di Napoli, salvo i casi di competenza inderogabile previsti dalla legge.

14. Approvazione espressa
Il Cliente dichiara di aver letto, compreso e approvato specificamente, ai sensi degli artt. 1341 e 1342 c.c., le clausole di cui ai nn. 3, 5, 6, 8, 9, 10, 12 e 13.`;
}

const COMMISSION_UPDATABLE_FIELDS = new Set([
  "company_id",
  "created_by",
  "status",
  "agent_id",
  "client_id",
  "ragione_sociale",
  "tipo_soggetto",
  "partita_iva",
  "sede_legale_via",
  "sede_legale_nr",
  "sede_legale_cap",
  "sede_legale_citta",
  "sede_legale_prov",
  "telefono",
  "cellulare",
  "email",
  "pec",
  "codice_univoco",
  "codice_fiscale",
  "referente",
  "sede_operativa_via",
  "sede_operativa_nr",
  "sede_operativa_cap",
  "sede_operativa_citta",
  "sede_operativa_prov",
  "iban",
  "presente_camerale",
  "copie_bw_incluse",
  "copie_colore_incluse",
  "eccedenza_bw",
  "eccedenza_colore",
  "eccedenza_scansioni",
  "soglia_bw",
  "soglia_colore",
  "omaggi",
  "note_installazione",
  "gdpr_consenso",
  "gdpr_codice_fiscale",
  "signature_data",
  "signer_name",
  "signed_at",
  "device_info",
  "ip_address",
  "luogo_firma",
  "upload_token",
  "upload_token_expires_at",
  "frequenza_conguaglio_eccedenze",
  "frequenza_conguaglio_soglia",
  "contatore_unico",
  "otp_verified",
  "otp_email",
  "document_hash",
  "referrer_id",
  "source_quote_id",
  "notes",
  "commission_type",
  "termini_pagamento",
  "acconto",
  "condizioni_consegna",
  "riferimento_ordine",
  "sedi_operative",
]);

function sanitizeCommissionPayload(payload: Record<string, any>) {
  return Object.fromEntries(
    Object.entries(payload).filter(([key, value]) => COMMISSION_UPDATABLE_FIELDS.has(key) && value !== undefined)
  );
}

function buildDefaultNote(presets: CarnetPreset[]): string {
  const carnetLines = presets.length > 0
    ? presets.map(p => {
        const label = p.hours === 1 ? "1 ora" : `${p.hours} ore`;
        return `${label}: €${Number(p.price).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      }).join("\n\n")
    : "120 minuti: €150,00\n\n300 minuti: €250,00\n\n600 minuti: €450,00";

  return `Servizi inclusi ed esclusi nel noleggio

Il noleggio riguarda esclusivamente il bene hardware fornito. Il Locatore consegna il bene in condizioni pienamente funzionali sotto il profilo meccanico e hardware.

1. Assistenza software esclusa

Salvo diverso accordo scritto, nel canone di noleggio non è compresa l'assistenza software.
A titolo esemplificativo, ma non esaustivo, sono da considerarsi esclusi:

installazione o aggiornamento di driver;

configurazione scanner, scansione in rete o cartelle di scansione;

configurazione o risoluzione di problemi relativi alla posta elettronica;

configurazione, collegamento o interventi su server e rete aziendale;

installazione di nuovi software o dispositivi;

risoluzione di anomalie causate da software non originale, virus, malware o aggiornamenti di sistema.

Tutte le attività software non espressamente incluse nel contratto saranno considerate interventi extra e fatturate separatamente.

2. Assistenza hardware inclusa

Nel canone è compresa esclusivamente l'assistenza relativa a:

guasti hardware;

difetti meccanici;

malfunzionamenti direttamente riferibili al bene noleggiato.

Restano esclusi gli interventi dovuti a incuria, manomissione, uso improprio, software, rete, configurazioni di sistema o altri fattori esterni non imputabili al bene stesso.

3. Pacchetti di assistenza software facoltativi

Su richiesta del Cliente, è possibile acquistare pacchetti di assistenza software a scalare, con addebito sui minuti effettivamente utilizzati.
I pacchetti disponibili, IVA esclusa, sono i seguenti:

${carnetLines}

Servizi inclusi nel noleggio di MFP / Stampanti Multifunzione

Per le MFP e stampanti multifunzione a noleggio, sono inclusi i seguenti servizi:

prima installazione e configurazione della stampante multifunzione sui PC aziendali;

formazione iniziale del personale sull'utilizzo della macchina;

assistenza tecnica on-site e supporto hotline sulla stampante multifunzione per tutta la durata del noleggio, con intervento entro 24 ore lavorative;

trasporto;

materiali di consumo;

ricambi e schede elettroniche;

installazione del sistema di monitoraggio toner e lettura copie automatica (es. MPS Monitor);

fornitura di un muletto sostitutivo in caso di guasto, se disponibile;

pacchetto omaggio di assistenza software di 60 minuti a scalare.

Ricambistica e reinstallazioni

Per le stampanti, la fornitura comprende la ricambistica ordinaria, con esclusione dei danni causati da:

incuria;

manomissione;

uso improprio;

eventi esterni non imputabili al normale utilizzo.

L'installazione iniziale è inclusa nel canone.
Eventuali reinstallazioni successive, nuove configurazioni o riconfigurazioni richieste dal Cliente saranno invece a pagamento.

L'installazione o reinstallazione del software di monitoraggio toner/copertura copie (es. MPS Monitor) è a pagamento. In caso di reinstallazione resa necessaria dalla rimozione volontaria del software da parte del Cliente, il costo sarà pari a €5,00 + IVA.

Servizi inclusi nel noleggio di PC

Per tutti i PC a noleggio, sono inclusi i seguenti servizi:

consegna;

installazione e configurazione iniziale;

installazione del pacchetto Office e dell'antivirus;

garanzia hardware per tutta la durata del noleggio;

pacchetto omaggio di assistenza software di 60 minuti a scalare, del valore di €70,00 + IVA.

Esclusione di responsabilità

Il Locatore non risponde, in nessun caso, di danni diretti o indiretti derivanti da:

utilizzo di software non originale o non regolarmente licenziato;

virus, malware o altre compromissioni informatiche;

incompatibilità ambientali o di rete;

perdita di dati;

configurazioni di sistema, server o rete effettuate dal Cliente o da terzi;

interventi non autorizzati eseguiti dal Cliente o da soggetti terzi sul bene noleggiato`;
}

const GDPR_FULL_TEXT = `INFORMATIVA RIGUARDO AL TRATTAMENTO DEI DATI PERSONALI
(ART. 13 REG. UE 2016/679)

Gentile Cliente,
ai fini previsti dal Regolamento UE 2016/679 sopra richiamato (di seguito "G.D.P.R. 2016/679"), recante le nuove disposizioni a tutela della "privacy" e relativo alla protezione e al trattamento dei dati personali, si informa che il trattamento dei dati personali da Lei già forniti ed acquisiti e che da Lei saranno forniti in futuro in qualità di "interessato", saranno oggetto di trattamento nel rispetto della normativa prevista dal citato Regolamento e degli obblighi di riservatezza, correttezza, liceità e trasparenza.

a) Titolare del trattamento
Il titolare del trattamento è CN Solution con sede in Via della resistenza 227 – 80144 Napoli – P.Iva: 10553711218 in nome del suo legale rappresentante Carmine Zincone, C.F. ZNCCMN98B18F839P;

b) Finalità del trattamento
I dati personali forniti sono necessari ai fini:
• gestione attività inerenti all'evento oggetto del presente "Modulo Anagrafica"
• amministrazione dei contratti, ordini, spedizioni, fatture e caricamento pratiche di Noleggio Operativo su portali bancari
• gestione del contenzioso (inadempimenti contrattuali; diffide; transazioni; recupero crediti; arbitrati; controversie giudiziarie)
• indagini statistiche, compimento di ricerche di mercato;

c) Modalità di trattamento e conservazione
Il trattamento dei dati da Lei forniti è svolto sia in forma automatizzata sia in forma manuale nel rispetto di quanto previsto dall'art. 32 del G.D.P.R. 2016/679, ad opera di soggetti appositamente incaricati e in ottemperanza a quanto previsto dall'art 29 del G.D.P.R. 2016/679. Le segnaliamo che, nel rispetto dei principi di liceità, limitazione delle finalità e minimizzazione dei dati, ai sensi dell'art. 5 del G.D.P.R. 2016/679, previo il Suo consenso libero ed esplicito espresso nell'allegato alla presente informativa, i suoi dati personali saranno conservati per il periodo di tempo necessario per il conseguimento delle finalità per le quali sono raccolti e trattati e comunque non oltre i termini stabiliti dalle normative fiscali, normative del lavoro e previdenziale dal codice civile in materia e per ulteriori dieci anni.

d) Ambito di comunicazione e diffusione
La informiamo, inoltre, che i dati raccolti non saranno mai diffusi e non saranno oggetto di comunicazione senza il Suo esplicito consenso, salvo le comunicazioni necessarie che possono comportare il trasferimento di dati ad enti pubblici, a consulenti o ad altri soggetti per l'adempimento degli obblighi di legge. Inoltre tali dati potranno essere conosciuti, nei limiti della normativa vigente da dipendenti e/o collaboratori espressamente nominati ed incaricati dal Titolare.

e) Categorie particolari di dati personali
Ai sensi degli articoli 9 e 10 del G.D.P.R. 2016/679, Lei potrebbe conferire alla nostra organizzazione dati qualificabili come "categorie particolari di dati personali" e cioè quei dati che rivelano "l'origine razziale o etnica, le opinioni politiche, le convenzioni religiose o filosofiche, o l'appartenenza sindacale, nonché dati genetici, dati biometrici intesi a identificare in modo univoco una persona fisica, dati relativi alla salute o alla vita sessuale o all'orientamento sessuale della persona" tali categorie di dati potranno essere trattate solo previo ed esplicito consenso, manifestato in forma scritta in allegato alla presente informativa.

f) Diritti dell'interessato
In relazione ai dati oggetto del trattamento di cui alla presente informativa all'interessato è riconosciuto in qualsiasi momento il diritto di:
• Accesso (art. 15 Regolamento UE n. 2016/679);
• Rettifica (art. 16 Regolamento UE n. 2016/679);
• Cancellazione (art. 17 Regolamento UE n. 2016/679);
• Limitazione (art. 18 Regolamento UE n. 2016/679);
• Portabilità, intesa come diritto ad ottenere dal titolare del trattamento i dati in un formato strutturato di uso comune e leggibile da dispositivo automatico per trasmetterli ad un altro titolare del trattamento senza impedimenti (art. 20 Regolamento UE n. 2016/679);
• Opposizione al trattamento (art. 21 Regolamento UE n. 2016/679);
• Revoca del consenso al trattamento, senza pregiudizio per la liceità del trattamento basata sul consenso acquisito prima della revoca (art. 7, par. 3 Regolamento UE n. 2016/679);
• Proporre reclamo all'Autorità Garante per la Protezione dei dati personali (art. 51 Regolamento UE n. 2016/679).

g) Esercizio dei diritti
L'esercizio dei diritti può essere esercitato mediante comunicazione scritta da inviare a mezzo pec all'indirizzo cnsolution@pec.it o lettera raccomandata a/r all'indirizzo Viale della resistenza 227 - Napoli 80144.`;

const TIPO_SOGGETTO_OPTIONS = [
  { value: "associazione", label: "Associazione" },
  { value: "libero_professionista", label: "Libero Professionista" },
  { value: "societa", label: "Società" },
  { value: "ditta_individuale", label: "Ditta Individuale" },
];

const WIZARD_STEPS_NOLEGGIO = [
  { id: 1, title: "Cliente", icon: User, description: "Dati anagrafici" },
  { id: 2, title: "Beni", icon: Package, description: "Noleggio / Vendita" },
  { id: 3, title: "Copie", icon: Printer, description: "Copie e conguaglio" },
  { id: 4, title: "Note & GDPR", icon: FileText, description: "Condizioni e privacy" },
  { id: 5, title: "Firma", icon: PenTool, description: "Firma grafometrica" },
  { id: 6, title: "Riepilogo", icon: ClipboardList, description: "Verifica e salva" },
];

const WIZARD_STEPS_VENDITA = [
  { id: 1, title: "Cliente", icon: User, description: "Dati anagrafici" },
  { id: 2, title: "Beni", icon: Package, description: "Beni in vendita" },
  { id: 3, title: "Note & GDPR", icon: FileText, description: "Condizioni e pagamento" },
  { id: 4, title: "Firma", icon: PenTool, description: "Firma grafometrica" },
  { id: 5, title: "Riepilogo", icon: ClipboardList, description: "Verifica e salva" },
];

const RATE_OPTIONS: Record<string, number[]> = {
  M: [12, 24, 36, 48, 60, 72],
  T: [4, 8, 12, 16, 20, 24],
  S: [2, 4, 6, 8, 10, 12],
  A: [1, 2, 3, 4, 5, 6],
};

// Frequency multipliers for calculating billing amount
const FREQUENCY_MULTIPLIERS: Record<string, number> = {
  M: 1,
  T: 3,
  S: 6,
  A: 12,
};

const CONGUAGLIO_COPY_OPTIONS = [
  { value: "mensile", label: "Mensile", multiplier: 1 },
  { value: "bimestrale", label: "Bimestrale", multiplier: 2 },
  { value: "trimestrale", label: "Trimestrale", multiplier: 3 },
  { value: "semestrale", label: "Semestrale", multiplier: 6 },
  { value: "annuale", label: "Annuale", multiplier: 12 },
  { value: "quinquennale", label: "Quinquennale", multiplier: 60 },
];

const emptyLine = (): CommissionLine => ({
  line_number: 1,
  description: "",
  importo_rata: 0,
  quantita: 1,
  totale: 0,
  nr_rate: 12,
  frequenza_fatturazione: "M",
  tipo: "noleggio",
  copie_bw_incluse: 0,
  copie_colore_incluse: 0,
  eccedenza_bw: 0,
  eccedenza_colore: 0,
  eccedenza_scansioni: 0,
  soglia_bw: 0,
  soglia_colore: 0,
  omaggi: "",
  model_id: undefined,
  conguaglio_copie_bw: "mensile",
  conguaglio_copie_colore: "mensile",
  conguaglio_eccedenze: "mensile",
  sconto: 0,
  garanzia: "",
  manual_device_type: "",
  riscatto_finale: false,
  importo_riscatto: 0,
  purchase_price: 0,
  min_qty: undefined,
  multiple_qty: undefined,
  selling_unit: undefined,
});

export default function CommissioneForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const fromQuoteId = searchParams.get("from_quote");
  const quoteType = searchParams.get("quote_type") as "vendita" | "noleggio" | null;
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const currentCompanyId = currentCompany?.id;
  const isCommerciale = employee?.company_role === 'commerciale';
  const { createCommission, updateCommission } = useSalesCommissions();
  const { data: allEmployees } = useEmployees();
  const commercialAgents = useMemo(() => 
    (allEmployees || []).filter(e => e.company_role === 'commerciale' && e.status === 'attivo'),
    [allEmployees]
  );
  const { data: products } = useProducts();
  const { data: referrers } = useSalesReferrers();
  const { data: carnetPresets = [] } = useCarnetPresets();
  const { lookupByVat, isLooking: isOpenApiLooking } = useOpenApiCompany();

  // Machine models for rental goods selector
  const { data: machineModels = [] } = useQuery({
    queryKey: ["machine-models-simple", currentCompanyId],
    queryFn: async () => {
      const { data } = await supabase.from("machine_models")
        .select("id, brand, model, device_type, image_url")
        .eq("company_id", currentCompanyId!);
      return (data || []).map(m => ({ ...m, label: `${m.brand} ${m.model}`.trim() }));
    },
    enabled: !!currentCompanyId,
  });

  // Warranties
  const { data: warranties = [] } = useQuery({
    queryKey: ["warranties-active", currentCompanyId],
    queryFn: async () => {
      const { data } = await supabase.from("warranties")
        .select("*")
        .eq("is_active", true)
        .order("sort_order");
      return data || [];
    },
  });

  const [currentStep, setCurrentStep] = useState(1);
  const [form, setForm] = useState<SalesCommission>({
    status: "bozza",
    commission_type: "noleggio",
    note_installazione: buildDefaultNote([]),
    copie_bw_incluse: 0,
    copie_colore_incluse: 0,
    eccedenza_bw: 0,
    eccedenza_colore: 0,
    eccedenza_scansioni: 0,
    soglia_bw: 0,
    soglia_colore: 0,
    presente_camerale: false,
    gdpr_consenso: null,
    tipo_soggetto: "",
    partita_iva: "",
    luogo_firma: `Napoli, ${new Date().toLocaleDateString("it-IT")}`,
    contatore_unico: true,
  });

  const isVendita = form.commission_type === "vendita";
  const WIZARD_STEPS = isVendita ? WIZARD_STEPS_VENDITA : WIZARD_STEPS_NOLEGGIO;
  const maxStep = WIZARD_STEPS.length;

  const [lines, setLines] = useState<CommissionLine[]>([{ ...emptyLine(), tipo: form.commission_type === "vendita" ? "vendita" : "noleggio" }]);
  const [sediOperative, setSediOperative] = useState<SedeOperativa[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{ lines: Record<number, string[]>; general: string[] }>({ lines: {}, general: [] });
  const [commissionId, setCommissionId] = useState<string | undefined>(id);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLoadingRef = useRef(true); // Prevent autosave during initial load

  // ─── Services ───
  const { data: allServices = [] } = useQuoteIncludedServices();
  // lineServices: map of lineIndex -> Set of service_ids that are included
  const [lineServices, setLineServices] = useState<Record<number, Set<string>>>({});
  const [lineServiceGifts, setLineServiceGifts] = useState<Record<number, Set<string>>>({});

  const hasLineError = (lineIndex: number, field: string) => validationErrors.lines[lineIndex]?.includes(field);
  const hasGeneralError = (field: string) => validationErrors.general.includes(field);
  const errCls = "ring-2 ring-yellow-400 bg-yellow-50 dark:bg-yellow-900/20";

  const getDeviceTypeForLine = useCallback((lineIndex: number) => {
    const line = lines[lineIndex];
    if (line?.model_id) {
      const model = machineModels.find(m => m.id === line.model_id);
      return model?.device_type || null;
    }
    return line?.manual_device_type || null;
  }, [lines, machineModels]);

  const getServicesForLine = useCallback((lineIndex: number) => {
    const line = lines[lineIndex];
    const lineType = isVendita ? "vendita" : (line?.tipo || "noleggio");
    const deviceType = getDeviceTypeForLine(lineIndex);
    const filtered = allServices.filter(svc => {
      if (svc.applies_to !== "entrambi" && svc.applies_to !== lineType) return false;
      return true;
    });
    return filterServicesByDeviceType(filtered, deviceType);
  }, [allServices, lines, isVendita, getDeviceTypeForLine]);

  const toggleLineService = useCallback((lineIndex: number, serviceId: string) => {
    setLineServices(prev => {
      const current = new Set(prev[lineIndex] || []);
      if (current.has(serviceId)) current.delete(serviceId);
      else current.add(serviceId);
      return { ...prev, [lineIndex]: current };
    });
    setIsDirty(true);
  }, []);

  const applyDefaultServicesForLine = useCallback((lineIndex: number, deviceType: string | null) => {
    if (!allServices.length) return;
    const lineType = isVendita ? "vendita" : (lines[lineIndex]?.tipo || "noleggio");
    const applicable = allServices.filter(svc => {
      if (svc.applies_to !== "entrambi" && svc.applies_to !== lineType) return false;
      if (svc.device_types && svc.device_types.length > 0 && deviceType && !svc.device_types.includes(deviceType)) return false;
      return true;
    });
    const defaultIds = new Set<string>();
    applicable.forEach(svc => {
      if (isServiceDefaultForDeviceType(svc, deviceType)) {
        defaultIds.add(svc.id);
      }
    });
    setLineServices(prev => ({ ...prev, [lineIndex]: defaultIds }));
    setIsDirty(true);
  }, [allServices, isVendita, lines]);

  const isServiceIncluded = useCallback((lineIndex: number, serviceId: string) => {
    return lineServices[lineIndex]?.has(serviceId) || false;
  }, [lineServices]);

  const toggleServiceGift = useCallback((lineIndex: number, serviceId: string) => {
    setLineServiceGifts(prev => {
      const current = new Set(prev[lineIndex] || []);
      if (current.has(serviceId)) current.delete(serviceId);
      else current.add(serviceId);
      return { ...prev, [lineIndex]: current };
    });
    setIsDirty(true);
  }, []);

  const isServiceGift = useCallback((lineIndex: number, serviceId: string) => {
    return lineServiceGifts[lineIndex]?.has(serviceId) || false;
  }, [lineServiceGifts]);

  const isCarnetService = useCallback((svc: QuoteIncludedService) => {
    return svc.name.toLowerCase().includes("carnet");
  }, []);

  const buildPdfServiceOptions = useCallback(() => {
    const lsMap: Record<number, string[]> = {};
    const resolvedNames: Record<number, string[]> = {};
    Object.entries(lineServices).forEach(([idx, sids]) => {
      const i = parseInt(idx);
      const sidsArray = sids instanceof Set ? Array.from(sids) : (Array.isArray(sids) ? sids : []);
      lsMap[i] = sidsArray;
      resolvedNames[i] = sidsArray
        .map(sid => {
          const svc = allServices.find(s => s.id === sid);
          if (!svc) return null;
          const isGift = lineServiceGifts[i]?.has(sid);
          return isGift ? `${svc.name} (OMAGGIO)` : svc.name;
        })
        .filter(Boolean) as string[];
    });
    // Build warranty descriptions map (name -> description)
    const warrantyDescriptions: Record<string, string> = {};
    for (const w of warranties) {
      if ((w as any).description) {
        warrantyDescriptions[(w as any).name] = (w as any).description;
      }
    }
    // Build lineDeviceTypes map
    const lineDeviceTypes: Record<number, string | null> = {};
    lines.forEach((_l, idx) => {
      lineDeviceTypes[idx] = getDeviceTypeForLine(idx);
    });
    return {
      lineServices: lsMap,
      serviceDefs: allServices.map(s => ({ id: s.id, name: s.name })),
      resolvedServiceNames: resolvedNames,
      warrantyDescriptions,
      lineDeviceTypes,
    };
  }, [lineServices, lineServiceGifts, allServices, warranties, lines, getDeviceTypeForLine]);

  const clearAutosaveTimer = useCallback(() => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  // Navigation guard
  const { showDialog: showNavGuard, confirmLeave: confirmNavLeave, cancelLeave: cancelNavLeave } = useNavigationGuard(isDirty);
  const [gdprOpen, setGdprOpen] = useState(false);
  const [openModelPopover, setOpenModelPopover] = useState<number | null>(null);
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailRecipients, setEmailRecipients] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  // OTP Signature state
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [signatureMode, setSignatureMode] = useState<"pad" | "otp" | "remote">("pad");

  // Remote sign link state
  const [showSignLinkDialog, setShowSignLinkDialog] = useState(false);
  const [signLinkEmail, setSignLinkEmail] = useState("");
  const [sendingSignLink, setSendingSignLink] = useState(false);

  // Client search
  const [clientSearch, setClientSearch] = useState("");
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Create Lead dialog
  const [showLeadDialog, setShowLeadDialog] = useState(false);
  const [leadForm, setLeadForm] = useState({
    company_name: "", email: "", phone: "", address: "", city: "", province: "", postal_code: "",
    vat_number: "", fiscal_code: "", pec: "", sdi: "", referente: "",
  });
  const [creatingLead, setCreatingLead] = useState(false);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowClientDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Load clients with locations
  useEffect(() => {
    if (!currentCompanyId) return;
    const loadClients = async () => {
      let query = supabase
        .from("clients")
        .select("id, company_name, legal_address, installation_address, phone, phone2, email, pec, fiscal_code, vat_number, sdi, status, agent_id, client_locations(id, location_name, location_type, address, city, province, postal_code, phone, phone2, contact_name, contact_email, contact_phone, is_primary, is_billing_address, is_shipping_address), client_contacts(id, first_name, last_name, email, phone, mobile, is_primary, role)")
        .eq("company_id", currentCompanyId);
      
      if (isCommerciale && employee?.id) {
        query = query.eq("agent_id", employee.id);
      }
      
      const { data } = await query.order("company_name");
      if (data) setClients(data as any[]);
    };
    loadClients();
  }, [currentCompanyId, isCommerciale, employee?.id]);

  // Load existing commission
  useEffect(() => {
    if (!id) return;
    supabase
      .from("sales_commissions")
      .select("*, sales_commission_lines(*)")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        if (data) {
          const { sales_commission_lines, sedi_operative: dbSedi, ...rest } = data as any;
          setForm(rest as any);
          if (dbSedi && Array.isArray(dbSedi)) setSediOperative(dbSedi);
          if (sales_commission_lines && (sales_commission_lines as any[]).length > 0) {
            setLines((sales_commission_lines as any[]).sort((a: any, b: any) => a.line_number - b.line_number));
          }
          setCommissionId(data.id);
          // Load line services
          supabase.from("commission_line_services")
            .select("*")
            .eq("commission_id", data.id)
            .then(({ data: svcData }) => {
              if (svcData && svcData.length > 0) {
                const map: Record<number, Set<string>> = {};
                const giftMap: Record<number, Set<string>> = {};
                svcData.forEach((s: any) => {
                  if (!map[s.line_index]) map[s.line_index] = new Set();
                  if (!giftMap[s.line_index]) giftMap[s.line_index] = new Set();
                  if (s.included) map[s.line_index].add(s.service_id);
                  if (s.is_gift) giftMap[s.line_index].add(s.service_id);
                });
                setLineServices(map);
                setLineServiceGifts(giftMap);
              }
            });
        }
        // Allow autosave after initial load
        setTimeout(() => { isLoadingRef.current = false; }, 1000);
      });
  }, [id]);

  // Auto-set agent_id for commerciale users
  useEffect(() => {
    if (isCommerciale && employee?.id && !form.agent_id) {
      updateField("agent_id", employee.id);
    }
  }, [isCommerciale, employee?.id]);

  // Mark loading complete for new commissions (no id)
  useEffect(() => {
    if (!id) {
      setTimeout(() => { isLoadingRef.current = false; }, 500);
    }
  }, [id]);

  // ─── Pre-populate from quote ───
  const hasLoadedFromQuoteRef = useRef(false);
  useEffect(() => {
    if (!fromQuoteId || !quoteType || id || hasLoadedFromQuoteRef.current) return;
    hasLoadedFromQuoteRef.current = true;

    const loadFromQuote = async () => {
      try {
        if (quoteType === "vendita") {
          // Load sales quote + items
          const [{ data: quote }, { data: items }] = await Promise.all([
            supabase.from("sales_quotes").select("*").eq("id", fromQuoteId).single(),
            supabase.from("sales_quote_items").select("*").eq("quote_id", fromQuoteId).order("created_at"),
          ]);
          if (!quote) { toast({ title: "Preventivo non trovato", variant: "destructive" }); return; }

          setForm(prev => ({
            ...prev,
            commission_type: "vendita",
            ragione_sociale: (quote as any).client_name || "",
            client_id: (quote as any).client_id || undefined,
            email: (quote as any).client_email || "",
            telefono: (quote as any).client_phone || "",
            source_quote_id: fromQuoteId,
            note_installazione: (quote as any).notes || buildDefaultNoteVendita(),
          }));

          if (items && items.length > 0) {
            const newLines: CommissionLine[] = items.map((item: any, idx: number) => ({
              ...emptyLine(),
              line_number: idx + 1,
              tipo: "vendita",
              description: `${item.brand || ""} ${item.model || ""}`.trim() + (item.description ? ` - ${item.description}` : ""),
              importo_rata: item.final_price || item.list_price || 0,
              quantita: item.quantity || 1,
              totale: (item.final_price || item.list_price || 0) * (item.quantity || 1),
              garanzia: item.warranty_months ? `${item.warranty_months} mesi` : "",
            }));
            setLines(newLines);
          }

        } else if (quoteType === "noleggio") {
          // Load rental quote + items
          const [{ data: quote }, { data: items }] = await Promise.all([
            supabase.from("rental_quotes").select("*").eq("id", fromQuoteId).single(),
            supabase.from("rental_quote_items").select("*").eq("quote_id", fromQuoteId).order("created_at"),
          ]);
          if (!quote) { toast({ title: "Preventivo non trovato", variant: "destructive" }); return; }

          setForm(prev => ({
            ...prev,
            commission_type: "noleggio",
            ragione_sociale: (quote as any).client_name || "",
            client_id: (quote as any).client_id || undefined,
            email: (quote as any).client_email || "",
            telefono: (quote as any).client_phone || "",
            source_quote_id: fromQuoteId,
            contatore_unico: (quote as any).contatore_unico ?? true,
            copie_bw_incluse: (quote as any).included_copies_bw || 0,
            copie_colore_incluse: (quote as any).included_copies_color || 0,
            eccedenza_bw: (quote as any).eccedenza_bw || 0,
            eccedenza_colore: (quote as any).eccedenza_colore || 0,
            eccedenza_scansioni: (quote as any).eccedenza_scansioni || 0,
            soglia_bw: (quote as any).soglia_bw || 0,
            soglia_colore: (quote as any).soglia_colore || 0,
            omaggi: (quote as any).omaggi || "",
            note_installazione: (quote as any).note_installazione || prev.note_installazione,
          }));

          if (items && items.length > 0) {
            const newLines: CommissionLine[] = items.map((item: any, idx: number) => ({
              ...emptyLine(),
              line_number: idx + 1,
              tipo: item.tipo || "noleggio",
              description: `${item.brand || ""} ${item.model || ""}`.trim() + (item.description ? ` - ${item.description}` : ""),
              importo_rata: item.monthly_fee || 0,
              quantita: item.quantity || 1,
              totale: (item.monthly_fee || 0) * (item.quantity || 1),
              nr_rate: item.nr_rate || 36,
              frequenza_fatturazione: item.frequenza_fatturazione || "M",
              copie_bw_incluse: item.included_copies_bw || 0,
              copie_colore_incluse: item.included_copies_color || 0,
              eccedenza_bw: item.eccedenza_bw || 0,
              eccedenza_colore: item.eccedenza_colore || 0,
              eccedenza_scansioni: item.eccedenza_scansioni || 0,
              soglia_bw: item.soglia_bw || 0,
              soglia_colore: item.soglia_colore || 0,
              omaggi: item.omaggi || "",
              conguaglio_copie_bw: item.conguaglio_copie_bw || "mensile",
              conguaglio_copie_colore: item.conguaglio_copie_colore || "mensile",
              conguaglio_eccedenze: item.conguaglio_eccedenze || "mensile",
            }));
            setLines(newLines);
          } else {
            // Fallback: use the global quote fields for a single line
            const q = quote as any;
            setLines([{
              ...emptyLine(),
              line_number: 1,
              tipo: "noleggio",
              description: `${q.brand || ""} ${q.model || ""}`.trim(),
              importo_rata: q.monthly_fee || 0,
              quantita: 1,
              totale: q.monthly_fee || 0,
              nr_rate: q.duration_months || 36,
              copie_bw_incluse: q.included_copies_bw || 0,
              copie_colore_incluse: q.included_copies_color || 0,
              eccedenza_bw: q.eccedenza_bw || 0,
              eccedenza_colore: q.eccedenza_colore || 0,
              eccedenza_scansioni: q.eccedenza_scansioni || 0,
              soglia_bw: q.soglia_bw || 0,
              soglia_colore: q.soglia_colore || 0,
              omaggi: q.omaggi || "",
            }]);
          }
        }

        // If client_id is set, try to select that client for address pre-population
        toast({ title: "Dati importati dal preventivo" });
      } catch (e: any) {
        console.error("Error loading quote data:", e);
        toast({ title: "Errore nel caricamento del preventivo", variant: "destructive" });
      }
    };

    loadFromQuote();
  }, [fromQuoteId, quoteType, id]);
  // Update note_installazione when carnet presets load or commission loads (only if note is still an old default)
  const hasAppliedNewNoteRef = useRef(false);
  useEffect(() => {
    if (hasAppliedNewNoteRef.current) return;
    const isVenditaMode = form.commission_type === 'vendita';
    
    if (isVenditaMode) {
      // For vendita: update if empty or old default
      const current = form.note_installazione || "";
      const isOldVenditaDefault = current.startsWith(OLD_DEFAULT_VENDITA_START);
      if (!current.trim() || isOldVenditaDefault) {
        hasAppliedNewNoteRef.current = true;
        setForm(prev => ({ ...prev, note_installazione: buildDefaultNoteVendita() }));
      }
    } else {
      // For noleggio: update with carnet presets
      if (carnetPresets.length === 0) return;
      setForm(prev => {
        const current = prev.note_installazione || "";
        const isFallbackDefault = current === buildDefaultNote([]);
        const isOldDefault = current.startsWith(OLD_DEFAULT_NOTE_START);
        if (isFallbackDefault || isOldDefault || !current.trim()) {
          hasAppliedNewNoteRef.current = true;
          return { ...prev, note_installazione: buildDefaultNote(carnetPresets) };
        }
        return prev;
      });
    }
  }, [carnetPresets, form.note_installazione, form.commission_type]);


  const updateField = useCallback((key: string, value: any) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  }, []);

  // Autosave solo in creazione iniziale: dopo il primo salvataggio usiamo solo save manuale
  // per evitare race condition tra autosave e update espliciti.
  useEffect(() => {
    if (commissionId) return;
    if (!isDirty || isLoadingRef.current || saving) return;
    if (!form.ragione_sociale?.trim()) return;
    if (!currentCompanyId) return;

    clearAutosaveTimer();
    autosaveTimerRef.current = setTimeout(async () => {
      try {
        setSaving(true);
        const commissionFields = sanitizeCommissionPayload(form as any);
        const savableLines = lines.filter(l => l.description);

        const user = (await supabase.auth.getUser()).data.user;
        const { data, error } = await supabase.from("sales_commissions").insert({
          ...commissionFields,
          company_id: currentCompanyId,
          created_by: user?.id,
          status: (commissionFields.status || 'bozza') as any,
        } as any).select().single();

        if (error) throw error;

        if (data) {
          setCommissionId(data.id);
          window.history.replaceState(null, '', `/commissioni/${data.id}`);

          if (savableLines.length > 0) {
            const { error: insertLinesErr } = await supabase.from("sales_commission_lines").insert(
              savableLines.map(({ selected_product_name, id: _id, commission_id: _cid, ...l }) => ({ ...l, commission_id: data.id }))
            );
            if (insertLinesErr) throw insertLinesErr;
          }
        }

        setIsDirty(false);
      } catch (e: any) {
        console.error("[autosave] Exception:", e?.message || e);
      } finally {
        setSaving(false);
      }
    }, 2000);

    return clearAutosaveTimer;
  }, [isDirty, form, lines, commissionId, currentCompanyId, saving, clearAutosaveTimer]);

  // Filtered clients
  const filteredClients = useMemo(() => {
    if (!clientSearch.trim()) return clients;
    const q = clientSearch.toLowerCase();
    return clients.filter(c => {
      const nameMatch = c.company_name?.toLowerCase().includes(q);
      const vatMatch = c.vat_number?.toLowerCase().includes(q);
      const addressMatch = c.legal_address?.toLowerCase().includes(q) || c.installation_address?.toLowerCase().includes(q);
      const locationMatch = c.client_locations?.some((l: any) =>
        l.address?.toLowerCase().includes(q) || l.city?.toLowerCase().includes(q) || l.location_name?.toLowerCase().includes(q)
      );
      return nameMatch || vatMatch || addressMatch || locationMatch;
    });
  }, [clients, clientSearch]);

  /**
   * Applies address parsing fallback: if the structured fields (postal_code, city, province) 
   * are empty but the address string contains them, extract them via regex.
   */
  const resolveAddress = (loc: any, fallbackAddress?: string) => {
    const address = loc?.address || fallbackAddress || "";
    const cap = loc?.postal_code || "";
    const city = loc?.city || "";
    const province = loc?.province || "";

    // If structured fields already present, use them directly
    if (cap && city) {
      return { via: address, nr: "", cap, citta: city, provincia: province };
    }

    // Parse from the address string as fallback
    const parsed = parseAddressComponents(address);
    return {
      via: parsed.via || address,
      nr: parsed.nr || "",
      cap: cap || parsed.cap,
      citta: city || parsed.citta,
      provincia: province || parsed.provincia,
    };
  };

  const handleClientSelect = (client: any, locationId?: string) => {
    setSelectedClient(client);
    setShowClientDropdown(false);
    setClientSearch("");

    const locations = client.client_locations || [];
    const contacts = client.client_contacts || [];

    // Sede legale
    const legalLoc = locations.find((l: any) => l.location_type?.toUpperCase() === 'AMMINISTRATIVA')
      || locations.find((l: any) => l.is_billing_address)
      || locations.find((l: any) => l.is_primary)
      || locations[0];

    // Sede operativa
    const operativaLoc = locationId
      ? locations.find((l: any) => l.id === locationId)
      : locations.find((l: any) => l.location_type?.toUpperCase() === 'SEDE DIVERSA')
        || locations.find((l: any) => l.location_type?.toUpperCase()?.includes('OPERATIV'))
        || (locations.length > 1 ? locations.find((l: any) => l.location_type?.toUpperCase() !== 'AMMINISTRATIVA') : null)
        || legalLoc;

    // Primary contact
    const primaryContact = contacts.find((c: any) => c.is_primary) || contacts[0];

    // Resolve addresses with parsing fallback
    const legal = resolveAddress(legalLoc, client.legal_address);
    const operativa = resolveAddress(operativaLoc, client.installation_address);

    // Build sedi operative from all non-legal locations
    const clientSedi: SedeOperativa[] = locations
      .filter((l: any) => l.id !== legalLoc?.id)
      .map((l: any) => {
        const addr = resolveAddress(l);
        return {
          nome: l.location_name || l.location_type || "Sede Operativa",
          via: addr.via,
          numero: addr.nr,
          cap: addr.cap,
          citta: addr.citta,
          provincia: addr.provincia,
          telefono: l.phone || "",
        };
      })
      .filter((s: SedeOperativa) => s.via || s.citta);

    setForm(prev => ({
      ...prev,
      client_id: client.id,
      ragione_sociale: client.company_name || "",
      sede_legale_via: legal.via,
      sede_legale_nr: legal.nr,
      sede_legale_cap: legal.cap,
      sede_legale_citta: legal.citta,
      sede_legale_prov: legal.provincia,
      telefono: legalLoc?.phone || client.phone || "",
      cellulare: primaryContact?.mobile || client.phone2 || "",
      email: primaryContact?.email || client.email || "",
      pec: client.pec || "",
      codice_fiscale: client.fiscal_code || "",
      codice_univoco: client.sdi || "",
      partita_iva: client.vat_number || "",
      referente: primaryContact ? `${primaryContact.first_name || ""} ${primaryContact.last_name || ""}`.trim() : "",
    }));
    setSediOperative(clientSedi.length > 0 ? clientSedi : []);
    setIsDirty(true);
  };

  const handleClearClient = () => {
    setSelectedClient(null);
    setForm(prev => ({
      ...prev, client_id: undefined, ragione_sociale: "", sede_legale_via: "", sede_legale_nr: "", sede_legale_cap: "", sede_legale_citta: "", sede_legale_prov: "", telefono: "", cellulare: "",
      email: "", pec: "", codice_fiscale: "", codice_univoco: "", partita_iva: "", referente: "",
    }));
    setSediOperative([]);
    setIsDirty(true);
  };

  const handleCreateLead = async () => {
    if (!leadForm.company_name.trim()) {
      toast({ title: "Inserisci la ragione sociale", variant: "destructive" });
      return;
    }
    setCreatingLead(true);
    try {
      const fullAddress = leadForm.address
        ? `${leadForm.address}, ${leadForm.postal_code} ${leadForm.city} (${leadForm.province})`.trim()
        : null;

      const { data, error } = await supabase
        .from("clients")
        .insert({
          company_name: leadForm.company_name,
          email: leadForm.email || null,
          phone: leadForm.phone || null,
          legal_address: fullAddress,
          installation_address: fullAddress,
          vat_number: leadForm.vat_number || null,
          fiscal_code: leadForm.fiscal_code || null,
          pec: leadForm.pec || null,
          sdi: leadForm.sdi || null,
          company_id: currentCompanyId,
          status: "lead" as any,
        })
        .select("id, company_name, legal_address, installation_address, phone, phone2, email, pec, fiscal_code, vat_number, sdi, status, client_locations(id, location_name, location_type, address, city, province, postal_code, phone, phone2, contact_name, contact_email, contact_phone, is_primary, is_billing_address, is_shipping_address), client_contacts(id, first_name, last_name, email, phone, mobile, is_primary, role)")
        .single();

      if (error) throw error;

      setClients(prev => [data, ...prev]);
      handleClientSelect(data);
      setForm(prev => ({
        ...prev,
        referente: leadForm.referente || prev.referente,
        partita_iva: leadForm.vat_number || prev.partita_iva,
        sede_legale_via: leadForm.address || prev.sede_legale_via,
        sede_legale_citta: leadForm.city || prev.sede_legale_citta,
        sede_legale_prov: leadForm.province || prev.sede_legale_prov,
        sede_legale_cap: leadForm.postal_code || prev.sede_legale_cap,
      }));

      setShowLeadDialog(false);
      setLeadForm({ company_name: "", email: "", phone: "", address: "", city: "", province: "", postal_code: "", vat_number: "", fiscal_code: "", pec: "", sdi: "", referente: "" });
      toast({ title: "Lead creato e selezionato" });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setCreatingLead(false);
    }
  };

  // updateField is defined above with useCallback + isDirty tracking

  const updateLine = (index: number, field: string, value: any) => {
    setLines(prev => {
      const updated = [...prev];
      (updated[index] as any)[field] = value;
      // Recalculate totale when importo_rata, quantita, sconto, or frequenza changes
      if (field === "importo_rata" || field === "quantita" || field === "frequenza_fatturazione" || field === "sconto") {
        const line = updated[index];
        if (isVendita) {
          const sconto = field === "sconto" ? (value || 0) : (line.sconto || 0);
          const prezzo = field === "importo_rata" ? value : line.importo_rata;
          const qty = field === "quantita" ? value : line.quantita;
          updated[index].totale = prezzo * qty * (1 - sconto / 100);
        } else {
          const freq = field === "frequenza_fatturazione" ? value : updated[index].frequenza_fatturazione;
          const multiplier = FREQUENCY_MULTIPLIERS[freq] || 1;
          updated[index].totale = updated[index].importo_rata * updated[index].quantita * multiplier;
        }
      }
      return updated;
    });
    setIsDirty(true);
  };

  const addLine = () => {
    if (lines.length >= 10) return;
    setLines(prev => [...prev, { ...emptyLine(), line_number: prev.length + 1, tipo: isVendita ? "vendita" : "noleggio" }]);
    setIsDirty(true);
  };

  const handleProductSelect = (product: Product, index: number) => {
    const desc = [product.brand, product.model].filter(Boolean).join(" ") || product.name;
    const isRental = (lines[index].tipo || "noleggio") === "noleggio";
    const price = isRental
      ? (product.recommended_rental_fee || product.recommended_sale_price || 0)
      : (product.recommended_sale_price || product.recommended_rental_fee || 0);
    
    // Extract selling constraints from technical_specs
    let minQty: number | undefined;
    let multipleQty: number | undefined;
    let sellingUnit: string | undefined;
    const specs = product.technical_specs;
    if (specs) {
      const parsed = typeof specs === 'string' ? (() => { try { return JSON.parse(specs); } catch { return null; } })() : specs;
      if (parsed) {
        minQty = parsed.min_qty || undefined;
        multipleQty = parsed.multiple_qty || undefined;
        sellingUnit = parsed.selling_unit || undefined;
      }
    }
    
    setLines(prev => {
      const updated = [...prev];
      const multiplier = FREQUENCY_MULTIPLIERS[updated[index].frequenza_fatturazione] || 1;
      const qty = minQty && minQty > updated[index].quantita ? minQty : updated[index].quantita;
      updated[index] = {
        ...updated[index],
        description: desc,
        importo_rata: price,
        quantita: qty,
        totale: price * qty * multiplier,
        selected_product_name: desc,
        purchase_price: product.purchase_price || 0,
        min_qty: minQty,
        multiple_qty: multipleQty,
        selling_unit: sellingUnit,
      };
      return updated;
    });
    setIsDirty(true);
  };

  const clearProductSelection = (index: number) => {
    setLines(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], selected_product_name: undefined };
      return updated;
    });
    setIsDirty(true);
  };

  const removeLine = (index: number) => {
    setLines(prev => prev.filter((_, i) => i !== index).map((l, i) => ({ ...l, line_number: i + 1 })));
    setIsDirty(true);
  };

  const handleSignature = async (signatureData: string) => {
    let clientIp = "";
    try {
      const ipRes = await fetch("https://api.ipify.org?format=json");
      const ipData = await ipRes.json();
      clientIp = ipData.ip || "";
    } catch { /* fallback */ }

    const docHash = await generateDocumentHash(form, lines);

    setForm(prev => ({
      ...prev,
      signature_data: signatureData,
      signed_at: new Date().toISOString(),
      signer_name: prev.signer_name || prev.referente || prev.ragione_sociale || "",
      device_info: navigator.userAgent,
      ip_address: clientIp,
      document_hash: docHash,
    }));
    setIsDirty(true);
    toast({ title: "Firma acquisita con successo" });
  };

  const handleSendOtp = async () => {
    if (!otpEmail.trim()) {
      toast({ title: "Inserisci l'email del firmatario", variant: "destructive" });
      return;
    }
    setOtpSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-commission-otp", {
        body: {
          commission_id: id || "new",
          email: otpEmail.trim(),
          ragione_sociale: form.ragione_sociale || "",
          commission_number: form.commission_number || "",
        },
      });
      if (error) throw error;
      if (data?.success === false) throw new Error(data.error);
      setOtpSent(true);
      toast({ title: "Codice OTP inviato!", description: `Controlla la casella ${otpEmail}` });
    } catch (e: any) {
      toast({ title: "Errore invio OTP", description: e.message, variant: "destructive" });
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode.trim() || otpCode.length !== 6) {
      toast({ title: "Inserisci il codice OTP a 6 cifre", variant: "destructive" });
      return;
    }
    setOtpVerifying(true);
    try {
      // First save the commission if new
      let commissionId = id;
      if (!commissionId) {
        const commissionData: SalesCommission = {
          ...form,
          status: "bozza",
          lines: lines.filter(l => l.description),
        };
        const result = await createCommission.mutateAsync(commissionData);
        commissionId = result.id;
      }

      const docHash = await generateDocumentHash(form, lines);

      // Fetch real IP address for legal audit trail
      let clientIp = "";
      try {
        const ipRes = await fetch("https://api.ipify.org?format=json");
        const ipData = await ipRes.json();
        clientIp = ipData.ip || "";
      } catch { /* fallback to empty */ }

      const signerName = form.signer_name || form.referente || form.ragione_sociale || "";
      const deviceInfo = navigator.userAgent;

      const { data, error } = await supabase.functions.invoke("verify-commission-otp", {
        body: {
          commission_id: commissionId,
          email: otpEmail.trim(),
          otp_code: otpCode.trim(),
          ip_address: clientIp,
          device_info: deviceInfo,
          document_hash: docHash,
          signer_name: signerName,
        },
      });
      if (error) throw error;
      if (data?.success === false) throw new Error(data.error);

      const signedAt = data.verified_at || new Date().toISOString();

      setForm(prev => ({
        ...prev,
        otp_verified: true,
        otp_email: otpEmail.trim(),
        document_hash: docHash,
        signed_at: signedAt,
        device_info: deviceInfo,
        ip_address: clientIp,
        signer_name: signerName,
        status: "firmata",
      }));
      toast({ title: "✅ Firma OTP verificata con successo!" });
    } catch (e: any) {
      toast({ title: "Errore verifica OTP", description: e.message, variant: "destructive" });
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleSendSignLink = async () => {
    if (!signLinkEmail.trim()) {
      toast({ title: "Inserisci l'email del destinatario", variant: "destructive" });
      return;
    }
    if (!form.ragione_sociale?.trim()) {
      toast({ title: "Inserisci la ragione sociale prima di procedere", variant: "destructive" });
      return;
    }
    setSendingSignLink(true);
    try {
      // Ensure commission is saved first
      let commId = commissionId;
      if (!commId) {
        const user = (await supabase.auth.getUser()).data.user;
        const { lines: _l, ...commissionFields } = form as any;
        const { data, error } = await supabase.from("sales_commissions").insert({
          ...commissionFields,
          company_id: currentCompanyId,
          created_by: user?.id,
          status: (commissionFields.status || 'bozza') as any,
        } as any).select().single();
        if (error || !data) throw new Error("Errore salvataggio commissione");
        commId = data.id;
        setCommissionId(data.id);
        window.history.replaceState(null, '', `/commissioni/${data.id}`);
        // Save lines
        const savableLines = lines.filter(l => l.description);
        if (savableLines.length > 0) {
          await supabase.from("sales_commission_lines").insert(
            savableLines.map(({ selected_product_name, id: _id, commission_id: _cid, ...l }) => ({ ...l, commission_id: data.id }))
          );
        }
        setIsDirty(false);
      } else {
        // Just save latest changes
        const { lines: _l, ...commissionFields } = form as any;
        await supabase.from("sales_commissions").update(commissionFields as any).eq("id", commId);
        await supabase.from("sales_commission_lines").delete().eq("commission_id", commId);
        const savableLines = lines.filter(l => l.description);
        if (savableLines.length > 0) {
          await supabase.from("sales_commission_lines").insert(
            savableLines.map(({ selected_product_name, id: _id, commission_id: _cid, ...l }) => ({ ...l, commission_id: commId }))
          );
        }
        setIsDirty(false);
      }
      // Generate sign token
      const { data: tokenData, error: tokenError } = await supabase.functions.invoke("generate-commission-sign-token", {
        body: {
          commission_id: commId,
          signer_email: signLinkEmail.trim(),
          company_id: currentCompanyId,
        },
      });
      if (tokenError) throw tokenError;
      if (!tokenData?.success) throw new Error(tokenData?.error || "Errore generazione token");

      const signLink = `https://crmcnsolution.lovable.app/commissione/firma/${tokenData.token}`;

      // Send email
      // Build agent name and summary
      const currentAgent = commercialAgents.find(a => a.id === form.agent_id);
      const agentFullName = currentAgent ? `${currentAgent.first_name} ${currentAgent.last_name}`.trim() : "";
      const commSummary = lines.filter(l => l.description).map(l => l.description).join(", ");

      const { data: emailData, error: emailError } = await supabase.functions.invoke("send-commission-sign-link", {
        body: {
          to_email: signLinkEmail.trim(),
          sign_link: signLink,
          ragione_sociale: form.ragione_sociale || "",
          commission_number: form.commission_number || "",
          agent_name: agentFullName,
          commission_summary: commSummary,
        },
      });
      if (emailError) throw emailError;
      if (!emailData?.success) throw new Error(emailData?.error || "Errore invio email");

      // Log activity
      if (currentCompanyId) {
        supabase.from("commission_activity_log").insert({
          commission_id: commId, company_id: currentCompanyId, action: "email_sent",
          metadata: { to_email: signLinkEmail.trim(), type: "sign_link" },
        }).then(() => {});
      }

      toast({ title: "Link firma inviato!", description: `Email inviata a ${signLinkEmail}` });
      setShowSignLinkDialog(false);
      setSignLinkEmail("");
      setCurrentStep(6);
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSendingSignLink(false);
    }
  };

  const handleSave = async (newStatus?: string) => {
    clearAutosaveTimer();

    // Validazione obbligatoria per commissione firmata
    if (newStatus === 'firmata') {
      const lineErrors: Record<number, string[]> = {};
      lines.forEach((l, idx) => {
        if (!l.description && !l.model_id) return;
        const missing: string[] = [];
        if (!l.description?.trim()) missing.push("description");
        if (!l.importo_rata || l.importo_rata <= 0) missing.push("importo_rata");
        if (isVendita && !l.garanzia?.trim()) missing.push("garanzia");
        if (!l.model_id && !l.manual_device_type?.trim()) missing.push("manual_device_type");
        if (missing.length > 0) lineErrors[idx] = missing;
      });

      const missingGeneral: string[] = [];
      // Termini di pagamento è obbligatorio solo per le commissioni di vendita
      if (isVendita && !form.termini_pagamento?.trim()) missingGeneral.push("termini_pagamento");
      if (form.gdpr_consenso === null || form.gdpr_consenso === undefined) missingGeneral.push("gdpr_consenso");
      if (!form.gdpr_codice_fiscale?.trim()) missingGeneral.push("gdpr_codice_fiscale");

      const hasLineErrors = Object.keys(lineErrors).length > 0;
      const hasGeneralErrors = missingGeneral.length > 0;

      if (hasLineErrors || hasGeneralErrors) {
        setValidationErrors({ lines: lineErrors, general: missingGeneral });
        if (hasLineErrors) {
          const desc = Object.entries(lineErrors).map(([idx, fields]) => {
            const labels = fields.map(f => ({ description: "descrizione", importo_rata: "prezzo", garanzia: "garanzia", manual_device_type: "categoria" }[f] || f));
            return `Riga ${Number(idx) + 1}: ${labels.join(", ")}`;
          }).join(" | ");
          toast({ title: "Compila i campi obbligatori dei beni", description: desc, variant: "destructive" });
        }
        if (hasGeneralErrors) {
          const labels = missingGeneral.map(f => ({ termini_pagamento: "Termini di pagamento", gdpr_consenso: "Consenso GDPR", gdpr_codice_fiscale: "Codice Fiscale GDPR" }[f] || f));
          toast({ title: "Compila i campi obbligatori", description: labels.join(", "), variant: "destructive" });
        }
        return;
      }
      setValidationErrors({ lines: {}, general: [] });
    }

    setSaving(true);
    try {
      const commissionData: SalesCommission = {
        ...sanitizeCommissionPayload(form as any),
        status: newStatus || form.status,
        lines: lines.filter(l => l.description),
        sedi_operative: sediOperative,
      };
      let savedId = commissionId;
      if (commissionId) {
        await updateCommission.mutateAsync({ id: commissionId, ...commissionData });
      } else {
        const result = await createCommission.mutateAsync(commissionData);
        if (result?.id) {
          setCommissionId(result.id);
          savedId = result.id;
        }
      }
      // Save line services
      if (savedId) {
        await supabase.from("commission_line_services").delete().eq("commission_id", savedId);
        const serviceRows: any[] = [];
        Object.entries(lineServices).forEach(([idx, serviceIds]) => {
          serviceIds.forEach(serviceId => {
            serviceRows.push({
              commission_id: savedId,
              service_id: serviceId,
              line_index: parseInt(idx),
              included: true,
              is_gift: lineServiceGifts[parseInt(idx)]?.has(serviceId) || false,
            });
          });
        });
        if (serviceRows.length > 0) {
          await supabase.from("commission_line_services").insert(serviceRows);
        }
      }
      setIsDirty(false);
      setTimeout(() => navigate("/commissioni"), 0);
    } catch (err: any) {
      console.error('[SAVE-ERROR]', err, JSON.stringify(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSelectLocation = (client: any, locId: string) => {
    const loc = client.client_locations?.find((l: any) => l.id === locId);
    if (loc) {
      const resolved = resolveAddress(loc);
      const newSede: SedeOperativa = {
        nome: loc.location_name || loc.location_type || "Sede Operativa",
        via: resolved.via,
        numero: resolved.nr,
        cap: resolved.cap,
        citta: resolved.citta,
        provincia: resolved.provincia,
        telefono: loc.phone || "",
      };
      setSediOperative(prev => {
        const exists = prev.some(s => s.via === newSede.via && s.citta === newSede.citta);
        return exists ? prev : [...prev, newSede];
      });
      if (loc.phone) setForm(prev => ({ ...prev, telefono: loc.phone }));
      setIsDirty(true);
    }
  };

  const firmaStep = isVendita ? 4 : 5;
  const riepilogoStep = maxStep;

  const canGoNext = () => {
    switch (currentStep) {
      case 1: return !!form.ragione_sociale?.trim();
      case 2: return lines.some(l => l.description?.trim());
      default:
        if (currentStep === firmaStep) return !!form.signature_data || !!form.otp_verified;
        return true;
    }
  };

  const getStepValidationMessage = () => {
    switch (currentStep) {
      case 1: return "Seleziona o inserisci un cliente prima di continuare";
      case 2: return "Aggiungi almeno un bene con descrizione";
      default:
        if (currentStep === firmaStep) return "La firma è obbligatoria per procedere";
        return "";
    }
  };

  const goNext = () => {
    if (currentStep >= maxStep) return;
    if (!canGoNext()) {
      toast({ title: getStepValidationMessage(), variant: "destructive" });
      return;
    }
    setCurrentStep(prev => prev + 1);
  };
  const goBack = () => {
    if (currentStep > 1) setCurrentStep(prev => prev - 1);
  };

  const handleSendEmail = async () => {
    if (!emailRecipients.trim()) {
      toast({ title: "Inserisci almeno un destinatario", variant: "destructive" });
      return;
    }
    setSendingEmail(true);
    try {
      const base64 = generateCommissionPdf(form, lines, { returnBase64: true, ...buildPdfServiceOptions() }) as string;
      const emails = emailRecipients.split(",").map(e => e.trim()).filter(Boolean);
      
      const { data, error } = await supabase.functions.invoke("send-commission-email", {
        body: {
          to_emails: emails,
          commission_number: form.commission_number || "",
          ragione_sociale: form.ragione_sociale || "",
          pdf_base64: base64,
        },
      });

      if (error) throw error;
      if (data?.success === false) throw new Error(data.error);

      toast({ title: "Email inviata con successo" });
      setShowEmailDialog(false);
    } catch (e: any) {
      toast({ title: "Errore invio email", description: e.message, variant: "destructive" });
    } finally {
      setSendingEmail(false);
    }
  };

  // ─── RENDER STEPS ─────────────────────────────────────────────

  const renderStep1 = () => (
    <div className="space-y-4">
      {/* Tipo Commissione */}
      <div>
        <Label className="text-sm font-medium mb-2 block">Tipo Commissione</Label>
        <ToggleGroup
          type="single"
          value={form.commission_type || "noleggio"}
          onValueChange={v => {
            if (v) {
              updateField("commission_type", v);
              // Reset note when switching type
              if (v === "vendita") {
                setForm(prev => ({
                  ...prev,
                  commission_type: v,
                  note_installazione: buildDefaultNoteVendita(),
                }));
                // Force all lines to vendita
                setLines(prev => prev.map(l => ({ ...l, tipo: "vendita", nr_rate: 1, frequenza_fatturazione: "M" })));
              } else {
                setForm(prev => ({
                  ...prev,
                  commission_type: v,
                  note_installazione: buildDefaultNote(carnetPresets),
                }));
                setLines(prev => prev.map(l => ({ ...l, tipo: "noleggio" })));
              }
              // Reset step if on a step that doesn't exist in new mode
              setCurrentStep(1);
              setIsDirty(true);
            }
          }}
          className="gap-0"
        >
          <ToggleGroupItem value="noleggio" className="h-9 px-4 text-sm font-semibold rounded-r-none data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
            📄 Noleggio
          </ToggleGroupItem>
          <ToggleGroupItem value="vendita" className="h-9 px-4 text-sm font-semibold rounded-l-none data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
            🛒 Vendita
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <Separator />

      {/* Tipo Soggetto */}
      <div>
        <Label className="text-sm font-medium mb-2 block">Tipo Soggetto</Label>
        <div className="flex flex-wrap gap-2">
          {TIPO_SOGGETTO_OPTIONS.map(opt => (
            <label
              key={opt.value}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-md border cursor-pointer transition-colors text-sm",
                form.tipo_soggetto === opt.value
                  ? "border-primary bg-primary/10 text-primary font-medium"
                  : "border-border hover:border-primary/50"
              )}
            >
              <input type="radio" name="tipo_soggetto" value={opt.value} checked={form.tipo_soggetto === opt.value} onChange={() => updateField("tipo_soggetto", opt.value)} className="sr-only" />
              <div className={cn("w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center", form.tipo_soggetto === opt.value ? "border-primary" : "border-muted-foreground/40")}>
                {form.tipo_soggetto === opt.value && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
              </div>
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* Agent select */}
      <div>
        <Label>Agente Commerciale</Label>
        <Select value={form.agent_id || ""} onValueChange={(v) => updateField("agent_id", v)} disabled={isCommerciale}>
          <SelectTrigger>
            <SelectValue placeholder="Seleziona agente..." />
          </SelectTrigger>
          <SelectContent>
            {commercialAgents.map((emp) => (
              <SelectItem key={emp.id} value={emp.id}>
                {emp.first_name} {emp.last_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Referrer select */}
      <div>
        <Label>Segnalatore</Label>
        <Select value={form.referrer_id || ""} onValueChange={(v) => updateField("referrer_id", v === "none" ? "" : v)}>
          <SelectTrigger>
            <SelectValue placeholder="Nessun segnalatore" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Nessun segnalatore</SelectItem>
            {(referrers || []).map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.first_name} {r.last_name}{r.company_name ? ` (${r.company_name})` : ''} — {r.commission_percent}%
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      {/* Client search */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="flex-1 relative" ref={searchRef}>
            <div className="flex items-center gap-2">
              <Label>Cerca anagrafica esistente</Label>
              <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs gap-1" disabled={isOpenApiLooking || !clientSearch || clientSearch.replace(/\s/g, "").length < 5} onClick={async () => {
                const result = await lookupByVat(clientSearch.replace(/\s/g, ""));
                if (result) {
                  const { sedi_operative: apiSedi, ...formFields } = result;
                  setForm(prev => ({ ...prev, ...formFields }));
                  if (apiSedi && apiSedi.length > 0) {
                    setSediOperative(apiSedi);
                  }
                  setIsDirty(true);
                }
              }} title="Cerca dati azienda da P.IVA (OpenAPI)">
                {isOpenApiLooking ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
                <span>Cerca da P.IVA</span>
              </Button>
            </div>
            {selectedClient ? (
              <div className="flex items-center gap-2 border rounded-md px-3 py-2 bg-muted/30">
                <Building2 className="w-4 h-4 text-primary shrink-0" />
                <span className="font-medium flex-1 truncate">{selectedClient.company_name}</span>
                {selectedClient.status === "lead" && <Badge variant="secondary" className="text-[10px]">Lead</Badge>}
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleClearClient}><X className="w-3 h-3" /></Button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input placeholder="Cerca per nome, P.IVA, indirizzo..." value={clientSearch} onChange={e => { setClientSearch(e.target.value); setShowClientDropdown(true); }} onFocus={() => setShowClientDropdown(true)} className="pl-9" />
                </div>
                {showClientDropdown && (
                  <div className="absolute z-50 left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg">
                    <div className="max-h-[350px] sm:max-h-[450px] overflow-y-auto overscroll-contain">
                      {filteredClients.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">Nessun cliente trovato</div>
                      ) : (
                        filteredClients.map((client: any) => (
                          <div key={client.id} className="border-b last:border-0">
                            <button type="button" onClick={() => handleClientSelect(client)} className="w-full text-left px-3 py-2.5 hover:bg-accent/50 transition-colors">
                              <div className="flex items-center gap-2">
                                <Building2 className="w-4 h-4 text-primary shrink-0" />
                                <span className="font-medium text-sm truncate">{client.company_name}</span>
                                {client.status === "lead" && <Badge variant="secondary" className="text-[10px] ml-auto shrink-0">Lead</Badge>}
                                {client.vat_number && <span className="text-xs text-muted-foreground ml-auto shrink-0">P.IVA: {client.vat_number}</span>}
                              </div>
                              {client.legal_address && <p className="text-xs text-muted-foreground mt-0.5 pl-6 truncate">{client.legal_address}</p>}
                            </button>
                            {client.client_locations?.length > 0 && (
                              <div className="bg-muted/30 px-3 py-1.5 space-y-1">
                                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Sedi ({client.client_locations.length})</p>
                                {client.client_locations.map((loc: any) => (
                                  <button key={loc.id} type="button" onClick={() => handleClientSelect(client, loc.id)} className="w-full text-left flex items-center gap-2 px-2 py-1 rounded hover:bg-accent/50 transition-colors">
                                    <MapPin className="w-3 h-3 text-muted-foreground shrink-0" />
                                    <span className="text-xs truncate">{loc.location_name ? <strong>{loc.location_name}: </strong> : ""}{[loc.address, loc.city, loc.province ? `(${loc.province})` : ""].filter(Boolean).join(", ")}</span>
                                    {loc.is_primary && <Badge variant="outline" className="text-[9px] ml-auto shrink-0">Principale</Badge>}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
          <Button variant="outline" className="shrink-0 w-full sm:w-auto" onClick={() => { setShowLeadDialog(true); setLeadForm(prev => ({ ...prev, company_name: clientSearch })); }}>
            <UserPlus className="w-4 h-4 mr-2" />Crea Lead
          </Button>
        </div>
      </div>

      {/* Location selector */}
      {selectedClient && selectedClient.client_locations?.length > 1 && (
        <div>
          <Label>Seleziona sede operativa</Label>
          <Select onValueChange={(v) => handleSelectLocation(selectedClient, v)}>
            <SelectTrigger><SelectValue placeholder="Seleziona una sede..." /></SelectTrigger>
            <SelectContent>
              {selectedClient.client_locations.map((loc: any) => (
                <SelectItem key={loc.id} value={loc.id}>
                  {loc.location_name || "Sede"} — {[loc.address, loc.city, loc.province ? `(${loc.province})` : ""].filter(Boolean).join(", ")}{loc.is_primary ? " ★" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <Separator />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2"><Label className="text-sm font-semibold">Ragione Sociale</Label><Input value={form.ragione_sociale || ""} onChange={e => updateField("ragione_sociale", e.target.value)} className="mt-1" /></div>
        <div>
          <Label className="text-sm font-semibold">P.IVA</Label>
          <Input maxLength={11} value={form.partita_iva || ""} onChange={e => updateField("partita_iva", e.target.value)} className="mt-1" />
        </div>
        <div><Label className="text-sm font-semibold">Codice Fiscale</Label><Input value={form.codice_fiscale || ""} onChange={e => updateField("codice_fiscale", e.target.value)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">Via (Sede Legale)</Label><Input value={form.sede_legale_via || ""} onChange={e => updateField("sede_legale_via", e.target.value)} className="mt-1" /></div>
        <div className="grid grid-cols-3 gap-2">
          <div><Label className="text-sm font-medium">Nr.</Label><Input value={form.sede_legale_nr || ""} onChange={e => updateField("sede_legale_nr", e.target.value)} className="mt-1" /></div>
          <div><Label className="text-sm font-medium">CAP</Label><Input value={form.sede_legale_cap || ""} onChange={e => updateField("sede_legale_cap", e.target.value)} className="mt-1" /></div>
          <div><Label className="text-sm font-medium">Prov.</Label><Input value={form.sede_legale_prov || ""} onChange={e => updateField("sede_legale_prov", e.target.value)} className="mt-1" /></div>
        </div>
        <div><Label className="text-sm font-semibold">Città</Label><Input value={form.sede_legale_citta || ""} onChange={e => updateField("sede_legale_citta", e.target.value)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">Telefono</Label><Input value={form.telefono || ""} onChange={e => updateField("telefono", e.target.value)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">Cellulare</Label><Input value={form.cellulare || ""} onChange={e => updateField("cellulare", e.target.value)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">Email</Label><Input type="email" value={form.email || ""} onChange={e => updateField("email", e.target.value)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">PEC</Label><Input value={form.pec || ""} onChange={e => updateField("pec", e.target.value)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">Codice Univoco (SDI)</Label><Input value={form.codice_univoco || ""} onChange={e => updateField("codice_univoco", e.target.value)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">Referente</Label><Input value={form.referente || ""} onChange={e => updateField("referente", e.target.value)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">IBAN</Label><Input value={form.iban || ""} onChange={e => updateField("iban", e.target.value)} className="mt-1" /></div>
      </div>

      <Separator className="border-t-2" />
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">Sedi Operative</p>
        <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs gap-1" onClick={() => {
          setSediOperative(prev => [...prev, { nome: "", via: "", numero: "", cap: "", citta: "", provincia: "", telefono: "" }]);
          setIsDirty(true);
        }}>
          <Plus className="w-3 h-3" /> Aggiungi sede
        </Button>
      </div>
      {sediOperative.length === 0 && (
        <p className="text-xs text-muted-foreground italic">Nessuna sede operativa aggiunta. Clicca "Aggiungi sede" o cerca da P.IVA per compilare automaticamente.</p>
      )}
      {sediOperative.map((sede, idx) => (
        <div key={idx} className="border rounded-lg p-3 space-y-3 bg-muted/20 relative">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-primary" />
              Sede {idx + 1}
            </p>
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive" onClick={() => {
              setSediOperative(prev => prev.filter((_, i) => i !== idx));
              setIsDirty(true);
            }}>
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><Label className="text-xs font-semibold">Nome sede</Label><Input placeholder="es. Sede Operativa, Magazzino..." value={sede.nome} onChange={e => {
              setSediOperative(prev => prev.map((s, i) => i === idx ? { ...s, nome: e.target.value } : s));
              setIsDirty(true);
            }} className="h-8 text-sm mt-1" /></div>
            <div><Label className="text-xs font-semibold">Telefono</Label><Input value={sede.telefono || ""} onChange={e => {
              setSediOperative(prev => prev.map((s, i) => i === idx ? { ...s, telefono: e.target.value } : s));
              setIsDirty(true);
            }} className="h-8 text-sm mt-1" /></div>
            <div><Label className="text-xs font-semibold">Via</Label><Input value={sede.via} onChange={e => {
              setSediOperative(prev => prev.map((s, i) => i === idx ? { ...s, via: e.target.value } : s));
              setIsDirty(true);
            }} className="h-8 text-sm mt-1" /></div>
            <div className="grid grid-cols-4 gap-2">
              <div><Label className="text-xs font-semibold">Nr.</Label><Input value={sede.numero} onChange={e => {
                setSediOperative(prev => prev.map((s, i) => i === idx ? { ...s, numero: e.target.value } : s));
                setIsDirty(true);
              }} className="h-8 text-sm mt-1" /></div>
              <div><Label className="text-xs font-semibold">CAP</Label><Input value={sede.cap} onChange={e => {
                setSediOperative(prev => prev.map((s, i) => i === idx ? { ...s, cap: e.target.value } : s));
                setIsDirty(true);
              }} className="h-8 text-sm mt-1" /></div>
              <div><Label className="text-xs font-semibold">Città</Label><Input value={sede.citta} onChange={e => {
                setSediOperative(prev => prev.map((s, i) => i === idx ? { ...s, citta: e.target.value } : s));
                setIsDirty(true);
              }} className="h-8 text-sm mt-1" /></div>
              <div><Label className="text-xs font-semibold">Prov.</Label><Input value={sede.provincia} onChange={e => {
                setSediOperative(prev => prev.map((s, i) => i === idx ? { ...s, provincia: e.target.value } : s));
                setIsDirty(true);
              }} className="h-8 text-sm mt-1" /></div>
            </div>
          </div>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <Checkbox checked={form.presente_camerale || false} onCheckedChange={(checked) => updateField("presente_camerale", !!checked)} />
        <Label>Presente su Registro Camerale</Label>
      </div>
    </div>
  );

  const UnifiedCatalogSearch = ({ index }: { index: number }) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 200);

    const unifiedItems = useMemo(() => {
      const q = debouncedSearch.toLowerCase().trim();
      const modelItems = (machineModels || []).map(m => ({
        id: `model_${m.id}`,
        type: 'model' as const,
        name: m.label,
        brand: m.brand,
        model: m.model,
        image_url: m.image_url,
        device_type: m.device_type,
        originalId: m.id,
        original: m,
      }));
      const productItems = (products || []).filter(p => p.is_active).map(p => {
        const specs = p.technical_specs;
        const parsed = specs ? (typeof specs === 'string' ? (() => { try { return JSON.parse(specs); } catch { return null; } })() : specs) : null;
        return {
          id: `product_${p.id}`,
          type: 'product' as const,
          name: p.name,
          brand: p.brand,
          model: p.model,
          image_url: p.image_url,
          sku: p.sku,
          price: p.recommended_sale_price,
          purchasePrice: p.purchase_price,
          rentalFee: p.recommended_rental_fee,
          minQty: parsed?.min_qty as number | undefined,
          multipleQty: parsed?.multiple_qty as number | undefined,
          sellingUnit: parsed?.selling_unit as string | undefined,
          original: p,
        };
      });
      const all = [...modelItems, ...productItems];
      if (!q) return all.slice(0, 30);
      return all.filter(item =>
        item.name?.toLowerCase().includes(q) ||
        item.brand?.toLowerCase().includes(q) ||
        item.model?.toLowerCase().includes(q) ||
        ('sku' in item && item.sku?.toLowerCase().includes(q))
      ).slice(0, 30);
    }, [machineModels, products, debouncedSearch]);

    const modelResults = unifiedItems.filter(i => i.type === 'model');
    const productResults = unifiedItems.filter(i => i.type === 'product');

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-9 gap-2 text-sm font-medium w-full justify-start border-dashed hover:border-primary/50 hover:bg-primary/5 transition-colors">
            <Search className="w-4 h-4 text-primary" />
            <span className="text-foreground/70">Cerca dal catalogo...</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[420px] p-0" align="start" sideOffset={8}>
          <Command shouldFilter={false}>
            <div className="border-b px-1">
              <CommandInput placeholder="Cerca marca, modello, SKU, prodotto..." value={search} onValueChange={setSearch} className="h-11" />
            </div>
            <CommandList className="max-h-[360px]">
              <CommandEmpty>
                <div className="py-6 text-center">
                  <Package className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm font-medium text-muted-foreground">Nessun risultato trovato</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Prova con un termine diverso</p>
                </div>
              </CommandEmpty>
              {modelResults.length > 0 && (
                <CommandGroup heading={<span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary"><Printer className="w-3.5 h-3.5" />Modelli macchina</span>}>
                  {modelResults.map(item => (
                    <CommandItem
                      key={item.id}
                      onSelect={() => {
                        const m = item.original as typeof machineModels[0];
                        updateLine(index, "model_id", m.id);
                        updateLine(index, "description", m.label);
                        updateLine(index, "selected_product_name", m.label);
                        applyDefaultServicesForLine(index, m.device_type || null);
                        setOpen(false);
                        setSearch("");
                      }}
                      className="flex items-center gap-3 py-2.5 px-3 rounded-lg cursor-pointer"
                    >
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.name} className="w-12 h-12 rounded-lg object-contain bg-muted border shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                          <Printer className="w-5 h-5 text-primary" />
                        </div>
                      )}
                      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                        <span className="font-semibold text-sm text-foreground truncate">{item.name}</span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-medium">Modello</Badge>
                          <span className="text-xs text-muted-foreground font-medium">{item.brand}</span>
                        </div>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {productResults.length > 0 && (
                <CommandGroup heading={<span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-foreground"><Package className="w-3.5 h-3.5" />Prodotti</span>}>
                  {productResults.map(item => {
                    const p = item.original as Product;
                    return (
                      <CommandItem
                        key={item.id}
                        onSelect={() => {
                          handleProductSelect(p, index);
                          setOpen(false);
                          setSearch("");
                        }}
                        className="flex items-center gap-3 py-2.5 px-3 rounded-lg cursor-pointer"
                      >
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.name} className="w-12 h-12 rounded-lg object-contain bg-muted border shrink-0" />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0">
                            <Package className="w-5 h-5 text-accent-foreground" />
                          </div>
                        )}
                        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                          <span className="font-semibold text-sm text-foreground truncate">{p.brand} {p.model || p.name}</span>
                          <div className="flex items-center gap-2 flex-wrap">
                            {p.sku && <span className="text-xs text-muted-foreground font-mono">SKU: {p.sku}</span>}
                            {p.purchase_price > 0 && (
                              <span className="text-xs font-medium text-orange-600 dark:text-orange-400">
                                Acq: €{p.purchase_price.toFixed(2)}
                              </span>
                            )}
                            {(p.recommended_rental_fee || p.recommended_sale_price) && (
                              <span className="text-xs font-semibold text-primary">
                                {p.recommended_rental_fee ? `Vend: €${p.recommended_rental_fee.toFixed(2)}/mese` : `Vend: €${p.recommended_sale_price?.toFixed(2)}`}
                              </span>
                            )}
                          </div>
                          {(item as any).minQty || (item as any).multipleQty || (item as any).sellingUnit ? (
                            <div className="flex items-center gap-1.5 mt-0.5">
                              {(item as any).minQty && <Badge variant="outline" className="text-[9px] px-1 py-0 h-3.5">Min: {(item as any).minQty}</Badge>}
                              {(item as any).multipleQty && <Badge variant="outline" className="text-[9px] px-1 py-0 h-3.5">Mult: {(item as any).multipleQty}</Badge>}
                              {(item as any).sellingUnit && <Badge variant="outline" className="text-[9px] px-1 py-0 h-3.5">{(item as any).sellingUnit}</Badge>}
                            </div>
                          ) : null}
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    );
  };

  const totalCanone = useMemo(() => lines.reduce((sum, l) => sum + (l.totale || 0), 0), [lines]);

  const totaleNoleggio = useMemo(() => lines.filter(l => (l.tipo || "noleggio") === "noleggio").reduce((sum, l) => sum + (l.totale || 0), 0), [lines]);
  const totaleVendita = useMemo(() => lines.filter(l => l.tipo === "vendita").reduce((sum, l) => sum + (l.totale || 0), 0), [lines]);

  const getMonthlyEquivalent = (line: CommissionLine) => {
    const total = line.totale || 0;
    switch (line.frequenza_fatturazione) {
      case "T": return total / 3;
      case "S": return total / 6;
      case "A": return total / 12;
      default: return total;
    }
  };

  const totaleCanoneMensile = useMemo(() =>
    lines.filter(l => (l.tipo || "noleggio") === "noleggio").reduce((sum, l) => sum + getMonthlyEquivalent(l), 0),
  [lines]);

  const renderStep2 = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{isVendita ? "Aggiungi i beni in vendita" : "Aggiungi i beni a noleggio o in vendita"}</p>
        <Button variant="outline" size="sm" onClick={addLine} disabled={lines.length >= 10}>
          <Plus className="w-4 h-4 mr-1" /> Aggiungi riga
        </Button>
      </div>
      {lines.map((line, index) => {
        const currentRateOptions = RATE_OPTIONS[line.frequenza_fatturazione] || RATE_OPTIONS.M;
        
        return (
        <Card key={index} className="overflow-hidden border-2 shadow-sm">
          <div className="flex items-center justify-between px-4 py-2.5 bg-muted/50 border-b-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-primary-foreground bg-primary rounded-full w-6 h-6 flex items-center justify-center">{index + 1}</span>
              {!isVendita && (
                <ToggleGroup
                  type="single"
                  value={line.tipo || "noleggio"}
                  onValueChange={v => { if (v) updateLine(index, "tipo", v); }}
                  className="gap-0"
                >
                  <ToggleGroupItem value="noleggio" className="h-7 px-2.5 text-[11px] font-semibold rounded-r-none data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                    Noleggio
                  </ToggleGroupItem>
                  <ToggleGroupItem value="vendita" className="h-7 px-2.5 text-[11px] font-semibold rounded-l-none data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
                    Vendita
                  </ToggleGroupItem>
                </ToggleGroup>
              )}
              {isVendita && <Badge variant="secondary" className="text-xs">Vendita</Badge>}
            </div>
            <div className="flex items-center gap-2">
              {line.selected_product_name && (
                <Badge variant="secondary" className="gap-1 text-xs max-w-[200px]">
                  <Package className="w-3 h-3 shrink-0" />
                  <span className="truncate">{line.selected_product_name}</span>
                  <button onClick={() => { clearProductSelection(index); updateLine(index, "model_id", undefined); }} className="ml-1 hover:text-destructive shrink-0">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}
              {lines.length > 1 && (
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeLine(index)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
              )}
            </div>
          </div>
          <CardContent className="p-4 space-y-3">
            {/* Unified catalog search - prominent */}
            <div>
              <Label className="text-xs font-semibold mb-1 block">Cerca dal catalogo</Label>
              <UnifiedCatalogSearch index={index} />
            </div>
            {/* Purchase price & selling constraints info */}
            {(line.purchase_price != null && line.purchase_price > 0) || line.min_qty || line.multiple_qty || line.selling_unit ? (
              <div className="flex items-center gap-3 flex-wrap px-3 py-2 rounded-lg bg-muted/50 border border-dashed">
                {line.purchase_price != null && line.purchase_price > 0 && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">Prezzo Acquisto:</span>
                    <span className="text-sm font-bold text-orange-600 dark:text-orange-400">€{line.purchase_price.toFixed(2)}</span>
                  </div>
                )}
                {line.min_qty && (
                  <Badge variant="outline" className="text-xs font-medium">Qtà min: {line.min_qty}</Badge>
                )}
                {line.multiple_qty && (
                  <Badge variant="outline" className="text-xs font-medium">Multipli di: {line.multiple_qty}</Badge>
                )}
                {line.selling_unit && (
                  <Badge variant="outline" className="text-xs font-medium">Unità: {line.selling_unit}</Badge>
                )}
              </div>
            ) : null}
            <div className={!line.model_id ? "grid grid-cols-1 md:grid-cols-2 gap-3" : ""}>
              <div>
                <Label className="text-sm font-semibold">Descrizione</Label>
                <Input value={line.description} onChange={e => { updateLine(index, "description", e.target.value); if (validationErrors.lines[index]) setValidationErrors(prev => ({ ...prev, lines: { ...prev.lines, [index]: prev.lines[index]?.filter(f => f !== "description") } })); }} placeholder="Es. Kyocera TASKalfa 3554ci" className={cn("mt-1", hasLineError(index, "description") && errCls)} />
              </div>
              {!line.model_id && (
                <div>
                  <Label className="text-sm font-semibold">Categoria *</Label>
                  <Select value={line.manual_device_type || ""} onValueChange={v => {
                    updateLine(index, "manual_device_type", v === "_none" ? "" : v);
                    if (v && v !== "_none") {
                      applyDefaultServicesForLine(index, v);
                      if (validationErrors.lines[index]) setValidationErrors(prev => ({ ...prev, lines: { ...prev.lines, [index]: prev.lines[index]?.filter(f => f !== "manual_device_type") } }));
                    }
                  }}>
                    <SelectTrigger className={cn("mt-1", hasLineError(index, "manual_device_type") && errCls)}>
                      <SelectValue placeholder="Seleziona categoria..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">Nessuna categoria</SelectItem>
                      {DEVICE_TYPES.filter(dt => dt.value !== "all").map(dt => (
                        <SelectItem key={dt.value} value={dt.value}>{dt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            {/* Campi numerici - layout diverso per vendita vs noleggio */}
            {isVendita ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <Label className="text-sm font-semibold">Prezzo Unitario €</Label>
                    <Input {...numericInputProps(line.importo_rata, v => { updateLine(index, "importo_rata", v); if (validationErrors.lines[index]) setValidationErrors(prev => ({ ...prev, lines: { ...prev.lines, [index]: prev.lines[index]?.filter(f => f !== "importo_rata") } })); }, "0.01", `line_importo_${index}`)} className={cn("mt-1", hasLineError(index, "importo_rata") && errCls)} />
                  </div>
                  <div>
                    <Label className="text-sm font-semibold">Qtà</Label>
                    <Input {...numericInputProps(line.quantita, v => updateLine(index, "quantita", v), undefined, `line_qty_${index}`)} className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm font-semibold">Sconto %</Label>
                    <Input {...numericInputProps(line.sconto || 0, v => updateLine(index, "sconto", v), "0.01", `line_sconto_${index}`)} className="mt-1" placeholder="0" />
                  </div>
                  <div>
                    <Label className="text-sm font-semibold">Totale €</Label>
                    <Input type="text" value={line.totale ? line.totale.toFixed(2) : ""} readOnly className="mt-1 bg-muted font-semibold" />
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-semibold">Garanzia</Label>
                  {(() => {
                    const deviceType = getDeviceTypeForLine(index);
                    const modelId = line.model_id;
                    const applicableWarranties = warranties.filter((w: any) => {
                      const hasModelFilter = w.applicable_model_ids?.length > 0;
                      const hasBrandFilter = w.applicable_brands?.length > 0;
                      const hasDeviceFilter = w.applicable_device_types?.length > 0;
                      if (!hasModelFilter && !hasBrandFilter && !hasDeviceFilter) return true;
                      if (hasModelFilter && modelId && w.applicable_model_ids.includes(modelId)) return true;
                      if (hasBrandFilter) {
                        const model = machineModels.find((m: any) => m.id === modelId);
                        if (model && w.applicable_brands.includes(model.brand)) return true;
                      }
                      if (hasDeviceFilter && deviceType && w.applicable_device_types.includes(deviceType)) return true;
                      if (!hasModelFilter && !hasBrandFilter && hasDeviceFilter && !deviceType) return true;
                      return false;
                    });
                    return (
                      <Select value={line.garanzia || ""} onValueChange={v => { updateLine(index, "garanzia", v === "_none" ? "" : v); if (validationErrors.lines[index]) setValidationErrors(prev => ({ ...prev, lines: { ...prev.lines, [index]: prev.lines[index]?.filter(f => f !== "garanzia") } })); }}>
                        <SelectTrigger className={cn("mt-1", hasLineError(index, "garanzia") && errCls)}>
                          <SelectValue placeholder="Seleziona garanzia..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">Nessuna garanzia</SelectItem>
                          {applicableWarranties.map((w: any) => (
                            <SelectItem key={w.id} value={`${w.name} (${w.duration_months} mesi)${w.cost > 0 ? ` - €${Number(w.cost).toFixed(2)}` : ""}`}>
                              {w.name} — {w.duration_months} mesi {w.cost > 0 ? `(€${Number(w.cost).toFixed(2)})` : "(inclusa)"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    );
                  })()}
                </div>
                <div>
                  <Label className="text-sm font-semibold">Note per questo bene</Label>
                  <Textarea rows={2} value={line.notes || ""} onChange={e => updateLine(index, "notes", e.target.value)} placeholder="Note specifiche per questo bene..." className="text-sm leading-relaxed mt-1" />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div>
                    <Label className="text-sm font-semibold">{(line.tipo || "noleggio") === "noleggio" ? "Canone Mensile €" : "Prezzo Unit. €"}</Label>
                    <Input {...numericInputProps(line.importo_rata, v => { updateLine(index, "importo_rata", v); if (validationErrors.lines[index]) setValidationErrors(prev => ({ ...prev, lines: { ...prev.lines, [index]: prev.lines[index]?.filter(f => f !== "importo_rata") } })); }, "0.01", `line_importo_${index}`)} className={cn("mt-1", hasLineError(index, "importo_rata") && errCls)} />
                  </div>
                  <div>
                    <Label className="text-sm font-semibold">Qtà</Label>
                    <Input {...numericInputProps(line.quantita, v => updateLine(index, "quantita", v), undefined, `line_qty_${index}`)} className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm font-semibold">Totale €</Label>
                    <Input type="text" value={line.totale ? line.totale.toFixed(2) : ""} readOnly className="mt-1 bg-muted font-semibold" />
                  </div>
                  {(line.tipo || "noleggio") === "noleggio" && (
                    <>
                      <div>
                        <Label className="text-sm font-semibold mb-1 block">Frequenza Fatt.</Label>
                        <ToggleGroup type="single" value={line.frequenza_fatturazione} onValueChange={v => { 
                          if (v) {
                            updateLine(index, "frequenza_fatturazione", v);
                            const newOptions = RATE_OPTIONS[v] || RATE_OPTIONS.M;
                            if (!newOptions.includes(line.nr_rate)) {
                              updateLine(index, "nr_rate", newOptions[0]);
                            }
                          }
                        }} className="justify-start mt-1">
                          {[
                            { value: "M", label: "M", title: "Mensile" },
                            { value: "T", label: "T", title: "Trimestrale" },
                            { value: "S", label: "S", title: "Semestrale" },
                            { value: "A", label: "A", title: "Annuale" },
                          ].map(f => (
                            <ToggleGroupItem key={f.value} value={f.value} className="h-8 w-8 text-[11px] font-semibold data-[state=on]:bg-primary data-[state=on]:text-primary-foreground" title={f.title}>{f.label}</ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                      </div>
                      <div>
                        <Label className="text-sm font-semibold">N° Rate</Label>
                        <Select value={String(line.nr_rate)} onValueChange={v => updateLine(index, "nr_rate", parseInt(v))}>
                          <SelectTrigger className="mt-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {currentRateOptions.map(n => {
                              const years = n / (12 / (FREQUENCY_MULTIPLIERS[line.frequenza_fatturazione] || 1));
                              return (
                                <SelectItem key={n} value={String(n)}>
                                  {n} rate ({years} {years === 1 ? 'anno' : 'anni'})
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                        <span className="text-[10px] text-muted-foreground mt-0.5 block">
                          = {line.nr_rate / (12 / (FREQUENCY_MULTIPLIERS[line.frequenza_fatturazione] || 1))} {line.nr_rate / (12 / (FREQUENCY_MULTIPLIERS[line.frequenza_fatturazione] || 1)) === 1 ? 'anno' : 'anni'}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                {/* Garanzia per noleggio */}
                {!isVendita && (
                  <div className="mt-3">
                    <Label className="text-sm font-semibold">Garanzia</Label>
                    {(() => {
                      const deviceType = getDeviceTypeForLine(index);
                      const modelId = line.model_id;
                      const applicableWarranties = warranties.filter((w: any) => {
                        const hasModelFilter = w.applicable_model_ids?.length > 0;
                        const hasBrandFilter = w.applicable_brands?.length > 0;
                        const hasDeviceFilter = w.applicable_device_types?.length > 0;
                        if (!hasModelFilter && !hasBrandFilter && !hasDeviceFilter) return true;
                        if (hasModelFilter && modelId && w.applicable_model_ids.includes(modelId)) return true;
                        if (hasBrandFilter) {
                          const model = machineModels.find((m: any) => m.id === modelId);
                          if (model && w.applicable_brands.includes(model.brand)) return true;
                        }
                        if (hasDeviceFilter && deviceType && w.applicable_device_types.includes(deviceType)) return true;
                        if (!hasModelFilter && !hasBrandFilter && hasDeviceFilter && !deviceType) return true;
                        return false;
                      });
                      return (
                        <Select value={line.garanzia || ""} onValueChange={v => { updateLine(index, "garanzia", v === "_none" ? "" : v); if (validationErrors.lines[index]) setValidationErrors(prev => ({ ...prev, lines: { ...prev.lines, [index]: prev.lines[index]?.filter(f => f !== "garanzia") } })); }}>
                          <SelectTrigger className={cn("mt-1", hasLineError(index, "garanzia") && errCls)}>
                            <SelectValue placeholder="Seleziona garanzia..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="_none">Nessuna garanzia</SelectItem>
                            {applicableWarranties.map((w: any) => (
                              <SelectItem key={w.id} value={`${w.name} (${w.duration_months} mesi)${w.cost > 0 ? ` - €${Number(w.cost).toFixed(2)}` : ""}`}>
                                {w.name} — {w.duration_months} mesi {w.cost > 0 ? `(€${Number(w.cost).toFixed(2)})` : "(inclusa)"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      );
                    })()}
                  </div>
                )}
                {/* Riscatto Finale per noleggio */}
                {!isVendita && (line.tipo || "noleggio") === "noleggio" && (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={line.riscatto_finale || false}
                        onCheckedChange={(checked) => {
                          updateLine(index, "riscatto_finale", !!checked);
                          if (!checked) updateLine(index, "importo_riscatto", 0);
                        }}
                      />
                      <Label className="text-sm font-semibold cursor-pointer">Riscatto Finale</Label>
                    </div>
                    {line.riscatto_finale && (
                      <div className="pl-6">
                        <Label className="text-xs text-muted-foreground">Importo Riscatto (+ IVA) €</Label>
                        <Input
                          {...numericInputProps(line.importo_riscatto || 0, v => updateLine(index, "importo_riscatto", v), "0.01", `line_riscatto_${index}`)}
                          className="mt-1 w-40"
                        />
                      </div>
                    )}
                  </div>
                )}
                {/* Notes per bene */}
                <div className="mt-3">
                  <Label className="text-xs font-medium">Note per questo bene</Label>
                  <Textarea rows={2} value={line.notes || ""} onChange={e => updateLine(index, "notes", e.target.value)} placeholder="Note specifiche per questo bene..." className="text-xs leading-relaxed mt-1" />
                </div>
              </>
            )}
            {/* ─── Servizi Inclusi per questo bene ─── */}
            {(() => {
              const availableServices = getServicesForLine(index);
              if (availableServices.length === 0) return null;
              return (
                <div className="border-t-2 pt-3 mt-2">
                  <Label className="text-sm font-bold text-foreground uppercase tracking-wider mb-2 block">Servizi Inclusi</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availableServices.map(svc => {
                      const included = isServiceIncluded(index, svc.id);
                      return (
                        <div key={svc.id} className="flex items-center gap-2 text-sm rounded-md border p-2 hover:bg-muted/50 transition-colors">
                          <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                            <Checkbox
                              checked={included}
                              onCheckedChange={() => toggleLineService(index, svc.id)}
                            />
                            <span className="text-sm font-medium break-words whitespace-normal">{svc.name}</span>
                          </label>
                          {included && (
                            <label className="flex items-center gap-1 cursor-pointer shrink-0 ml-auto">
                              <Checkbox
                                checked={isServiceGift(index, svc.id)}
                                onCheckedChange={() => toggleServiceGift(index, svc.id)}
                                className="h-3.5 w-3.5"
                              />
                              <span className="text-[10px] text-muted-foreground whitespace-nowrap">Omaggio</span>
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      )})}


      {/* Pulsante aggiungi in fondo */}
      <Button variant="outline" size="sm" onClick={addLine} disabled={lines.length >= 10} className="w-full border-dashed">
        <Plus className="w-4 h-4 mr-1" /> Aggiungi bene
      </Button>

      {/* Flag Contatore Unico - only for noleggio */}
      {!isVendita && (
        <div className="flex items-center gap-3 border rounded-lg p-3 bg-muted/30">
          <Checkbox
            checked={form.contatore_unico !== false}
            onCheckedChange={(checked) => updateField("contatore_unico", !!checked)}
          />
          <div>
            <Label className="font-medium text-sm">Contatore unico</Label>
            <p className="text-xs text-muted-foreground">Se attivo, la sezione Copie è unica per tutti i beni. Se disattivo, ogni bene a noleggio ha la propria configurazione copie.</p>
          </div>
        </div>
      )}

      {/* Riepilogo migliorato */}
      <div className="border-2 rounded-xl p-5 bg-muted/30 space-y-3 shadow-sm">
        <div className="flex items-center gap-3 mb-3">
          <Package className="w-5 h-5 text-primary" />
          <span className="text-sm font-bold text-foreground">{lines.length} {lines.length === 1 ? 'bene' : 'beni'} inseriti</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {!isVendita && totaleNoleggio > 0 && (
            <div className="bg-background rounded-md p-3 border">
              <p className="text-sm font-semibold text-muted-foreground">Totale Noleggio</p>
              <p className="text-lg font-bold">€ {totaleNoleggio.toFixed(2)}</p>
              {totaleCanoneMensile !== totaleNoleggio && (
                <p className="text-xs text-muted-foreground mt-0.5">≈ € {totaleCanoneMensile.toFixed(2)}/mese</p>
              )}
            </div>
          )}
          {totaleVendita > 0 && (
            <div className="bg-background rounded-md p-3 border">
              <p className="text-sm font-semibold text-muted-foreground">Totale Vendita</p>
              <p className="text-lg font-bold">€ {totaleVendita.toFixed(2)}</p>
            </div>
          )}
          <div className="bg-background rounded-md p-3 border">
            <p className="text-sm font-semibold text-muted-foreground">Totale Complessivo</p>
            <p className="text-lg font-bold">€ {totalCanone.toFixed(2)}</p>
          </div>
        </div>
      </div>
    </div>
  );

  const CONGUAGLIO_OPTIONS = [
    { value: "mensile", label: "Mensile" },
    { value: "trimestrale", label: "Trimestrale" },
    { value: "semestrale", label: "Semestrale" },
    { value: "annuale", label: "Annuale" },
    { value: "biennale", label: "Biennale" },
    { value: "quinquennale", label: "Quinquennale" },
  ];

  // Numeric input with local raw string state — allows typing "0", "0,", "0,01" freely
  const [activeNumericField, setActiveNumericField] = useState<string | null>(null);
  const [rawNumericValue, setRawNumericValue] = useState("");

  const numericInputProps = (value: number | undefined, onChange: (v: number) => void, step?: string, fieldKey?: string) => {
    const key = fieldKey || String(onChange);
    const isActive = activeNumericField === key;
    return {
      type: "text" as const,
      inputMode: (step ? "decimal" : "numeric") as React.HTMLAttributes<HTMLInputElement>["inputMode"],
      value: isActive ? rawNumericValue : (value != null && value !== 0 ? String(value).replace(".", ",") : value === 0 ? "0" : ""),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        const v = e.target.value;
        // Allow any valid partial numeric input: digits, comma, dot
        if (v === "" || /^[0-9]*[,.]?[0-9]*$/.test(v)) {
          setRawNumericValue(v);
          const normalized = v.replace(",", ".");
          if (normalized === "" || normalized === ".") {
            onChange(0);
            return;
          }
          const parsed = step ? parseFloat(normalized) : parseInt(normalized, 10);
          if (!isNaN(parsed)) onChange(parsed);
        }
      },
      onFocus: (e: React.FocusEvent<HTMLInputElement>) => {
        setActiveNumericField(key);
        const display = value != null && value !== 0 ? String(value).replace(".", ",") : value === 0 ? "0" : "";
        setRawNumericValue(display);
        setTimeout(() => e.target.select(), 0);
      },
      onBlur: () => {
        setActiveNumericField(null);
        const normalized = rawNumericValue.replace(",", ".");
        if (normalized === "" || normalized === ".") { onChange(0); return; }
        const parsed = step ? parseFloat(normalized) : parseInt(normalized);
        if (!isNaN(parsed)) onChange(parsed);
      },
    };
  };

  const noleggioLines = useMemo(() => lines.filter(l => (l.tipo || "noleggio") === "noleggio" && l.description?.trim()), [lines]);

  const getConguaglioMultiplier = (freq: string) => {
    return CONGUAGLIO_COPY_OPTIONS.find(o => o.value === freq)?.multiplier || 1;
  };

  const renderCopieFields = (
    getValue: (field: string) => any,
    setValue: (field: string, value: any) => void,
    keyPrefix: string,
    showConguaglio: boolean = true
  ) => {
    const copieBw = getValue("copie_bw_incluse") || 0;
    const copieColore = getValue("copie_colore_incluse") || 0;
    const congBw = getValue("conguaglio_copie_bw") || "mensile";
    const congColore = getValue("conguaglio_copie_colore") || "mensile";
    const congEcc = getValue("conguaglio_eccedenze") || "mensile";
    const multBw = getConguaglioMultiplier(congBw);
    const multColore = getConguaglioMultiplier(congColore);
    
    return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div className="border rounded-lg p-3 bg-muted/30 space-y-2">
          <Label className="text-sm font-bold uppercase tracking-wider text-foreground">B/N Incluse Mese</Label>
          <Input {...numericInputProps(copieBw, v => setValue("copie_bw_incluse", v), undefined, `${keyPrefix}_copie_bw`)} />
          {showConguaglio && (
            <>
              <Label className="text-xs font-semibold text-muted-foreground">Conguaglio B/N</Label>
              <Select value={congBw} onValueChange={v => setValue("conguaglio_copie_bw", v)}>
                <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONGUAGLIO_COPY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {copieBw > 0 && multBw > 1 && (
                <p className="text-xs text-primary font-medium">
                  = {(copieBw * multBw).toLocaleString("it-IT")} copie {CONGUAGLIO_COPY_OPTIONS.find(o => o.value === congBw)?.label?.toLowerCase() || ""}i
                </p>
              )}
            </>
          )}
        </div>
        <div className="border rounded-lg p-3 bg-muted/30 space-y-2">
          <Label className="text-sm font-bold uppercase tracking-wider text-foreground">Colore Incluse Mese</Label>
          <Input {...numericInputProps(copieColore, v => setValue("copie_colore_incluse", v), undefined, `${keyPrefix}_copie_colore`)} />
          {showConguaglio && (
            <>
              <Label className="text-xs font-semibold text-muted-foreground">Conguaglio Colore</Label>
              <Select value={congColore} onValueChange={v => setValue("conguaglio_copie_colore", v)}>
                <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONGUAGLIO_COPY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {copieColore > 0 && multColore > 1 && (
                <p className="text-xs text-primary font-medium">
                  = {(copieColore * multColore).toLocaleString("it-IT")} copie {CONGUAGLIO_COPY_OPTIONS.find(o => o.value === congColore)?.label?.toLowerCase() || ""}i
                </p>
              )}
            </>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div><Label className="text-sm font-semibold">Eccedenza B/N €</Label><Input {...numericInputProps(getValue("eccedenza_bw"), v => setValue("eccedenza_bw", v), "0.0001", `${keyPrefix}_ecc_bw`)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">Eccedenza Colore €</Label><Input {...numericInputProps(getValue("eccedenza_colore"), v => setValue("eccedenza_colore", v), "0.0001", `${keyPrefix}_ecc_colore`)} className="mt-1" /></div>
        <div><Label className="text-sm font-semibold">Ecc. Scansioni €</Label><Input {...numericInputProps(getValue("eccedenza_scansioni"), v => setValue("eccedenza_scansioni", v), "0.0001", `${keyPrefix}_ecc_scan`)} className="mt-1" /></div>
      </div>
      {showConguaglio && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
           <div>
            <Label className="text-sm font-semibold">Conguaglio Eccedenze</Label>
            <Select value={congEcc} onValueChange={v => setValue("conguaglio_eccedenze", v)}>
              <SelectTrigger className="h-8 mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CONGUAGLIO_COPY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label className="text-sm font-semibold">Soglia Assol. B/N</Label><Input {...numericInputProps(getValue("soglia_bw"), v => setValue("soglia_bw", v), undefined, `${keyPrefix}_soglia_bw`)} className="mt-1" /></div>
          <div><Label className="text-sm font-semibold">Soglia Assol. Colore</Label><Input {...numericInputProps(getValue("soglia_colore"), v => setValue("soglia_colore", v), undefined, `${keyPrefix}_soglia_colore`)} className="mt-1" /></div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-sm font-semibold">Omaggi</Label><Input value={getValue("omaggi") || ""} onChange={e => setValue("omaggi", e.target.value)} placeholder="Es. 1 toner" className="mt-1" /></div>
      </div>
      <div>
        <Label className="text-sm font-semibold">Note del Commerciale</Label>
        <Textarea rows={3} value={getValue("notes") || ""} onChange={e => setValue("notes", e.target.value)} placeholder="Note visibili al cliente e stampate nel PDF..." className="text-sm leading-relaxed mt-1" />
      </div>
    </>
  );};

  const renderStep3 = () => (
    <div className="space-y-4">
      {form.contatore_unico !== false ? (
        <>
          {renderCopieFields(
            (field) => (form as any)[field],
            (field, value) => updateField(field, value),
            "global",
            true
          )}
        </>
      ) : (
        <>
          {(() => {
            const printingLines = noleggioLines.filter((line) => {
              const idx = lines.indexOf(line);
              const dt = getDeviceTypeForLine(idx);
              return dt === "printing";
            });
            if (printingLines.length === 0) {
              return <p className="text-sm text-muted-foreground text-center py-4">Nessun bene stampante/multifunzione inserito. Le copie si applicano solo a dispositivi di stampa.</p>;
            }
            return printingLines.map((line) => {
              const lineIndex = lines.indexOf(line);
              return (
                <Card key={lineIndex} className="overflow-hidden">
                  <CardHeader className="py-2 px-4 bg-muted/40 border-b">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Printer className="w-4 h-4 text-primary" />
                      {line.description || `Bene ${lineIndex + 1}`}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    {renderCopieFields(
                      (field) => (line as any)[field],
                      (field, value) => updateLine(lineIndex, field, value),
                      `line_${lineIndex}`,
                      true
                    )}
                  </CardContent>
                </Card>
              );
            });
          })()}
        </>
      )}
    </div>
  );

  const renderStep4 = () => (
    <div className="space-y-6">
      {/* Note Installazione / Condizioni Vendita */}
      <div>
        <Label className="text-sm font-medium mb-2 block">{isVendita ? "Condizioni di Vendita" : "Note Installazione e Condizioni"}</Label>
        <Textarea rows={10} value={form.note_installazione || ""} onChange={e => updateField("note_installazione", e.target.value)} className="text-sm leading-relaxed" />
      </div>

      {/* Vendita-specific fields */}
      {isVendita && (
        <>
          <Separator />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium mb-2 block">Termini di Pagamento</Label>
              {(() => {
                const standardKeys = ["a_vista","30gg","60gg","90gg","30_60gg","30_60_90gg","personalizzato"];
                const isCustom = form.termini_pagamento === "personalizzato" || (!!form.termini_pagamento && !["a_vista","30gg","60gg","90gg","30_60gg","30_60_90gg"].includes(form.termini_pagamento));
                const selectValue = isCustom ? "personalizzato" : (form.termini_pagamento || "");
                return (
                  <>
                    <Select 
                      value={selectValue} 
                      onValueChange={v => {
                        if (v === "personalizzato") {
                          updateField("termini_pagamento", "personalizzato");
                        } else {
                          updateField("termini_pagamento", v);
                        }
                        setValidationErrors(prev => ({ ...prev, general: prev.general.filter(f => f !== "termini_pagamento") }));
                      }}
                    >
                      <SelectTrigger className={cn(hasGeneralError("termini_pagamento") && errCls)}>
                        <SelectValue placeholder="Seleziona termini di pagamento..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="a_vista">A vista</SelectItem>
                        <SelectItem value="30gg">30 giorni</SelectItem>
                        <SelectItem value="60gg">60 giorni</SelectItem>
                        <SelectItem value="90gg">90 giorni</SelectItem>
                        <SelectItem value="30_60gg">30/60 giorni</SelectItem>
                        <SelectItem value="30_60_90gg">30/60/90 giorni</SelectItem>
                        <SelectItem value="personalizzato">Personalizzato</SelectItem>
                      </SelectContent>
                    </Select>
                    {isCustom && (
                      <Input
                        className="mt-2"
                        placeholder="Es: 50% alla conferma, saldo alla consegna..."
                        value={form.termini_pagamento === "personalizzato" ? "" : (form.termini_pagamento || "")}
                        onChange={e => updateField("termini_pagamento", e.target.value || "personalizzato")}
                      />
                    )}
                  </>
                );
              })()}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium mb-2 block">Acconto / Caparra €</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.acconto || ""}
                onChange={e => updateField("acconto", parseFloat(e.target.value) || 0)}
                placeholder="0.00"
              />
            </div>
          </div>
          <div>
            <Label className="text-sm font-medium mb-2 block">Condizioni di Consegna</Label>
            <Textarea
              rows={3}
              value={form.condizioni_consegna || ""}
              onChange={e => updateField("condizioni_consegna", e.target.value)}
              placeholder="Es. Consegna e installazione entro 10 giorni lavorativi presso sede operativa..."
              className="text-sm leading-relaxed"
            />
          </div>
        </>
      )}

      <Separator />


      {/* GDPR */}
      <div className="space-y-4">
        <h3 className="text-base font-bold">Consenso GDPR</h3>
        <Collapsible open={gdprOpen} onOpenChange={setGdprOpen}>
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm" className="w-full justify-between">
              <span className="text-sm">Informativa completa sul trattamento dei dati personali</span>
              <ChevronDown className={cn("w-4 h-4 transition-transform", gdprOpen && "rotate-180")} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ScrollArea className="h-[300px] mt-3 border rounded-lg p-4">
              <pre className="text-xs whitespace-pre-wrap font-sans leading-relaxed text-muted-foreground">{GDPR_FULL_TEXT}</pre>
            </ScrollArea>
          </CollapsibleContent>
        </Collapsible>

        <Separator />

        <div className="space-y-3">
          <p className="text-sm font-semibold">Il/La sottoscritto/a, presa visione dell'informativa di cui sopra, esprime il proprio consenso al trattamento dei dati personali:</p>
          <RadioGroup value={form.gdpr_consenso === true ? "si" : form.gdpr_consenso === false ? "no" : ""} onValueChange={v => { updateField("gdpr_consenso", v === "si" ? true : v === "no" ? false : null); setValidationErrors(prev => ({ ...prev, general: prev.general.filter(f => f !== "gdpr_consenso") })); }} className={cn("flex gap-6 p-2 rounded", hasGeneralError("gdpr_consenso") && errCls)}>
            <div className="flex items-center gap-2"><RadioGroupItem value="si" id="gdpr-si" /><Label htmlFor="gdpr-si" className="font-semibold text-sm cursor-pointer">ACCONSENTE</Label></div>
            <div className="flex items-center gap-2"><RadioGroupItem value="no" id="gdpr-no" /><Label htmlFor="gdpr-no" className="font-semibold text-sm cursor-pointer">NON ACCONSENTE</Label></div>
          </RadioGroup>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><Label className="text-sm font-semibold">Codice Fiscale (per GDPR)</Label><Input value={form.gdpr_codice_fiscale || ""} onChange={e => { updateField("gdpr_codice_fiscale", e.target.value); setValidationErrors(prev => ({ ...prev, general: prev.general.filter(f => f !== "gdpr_codice_fiscale") })); }} className={cn("mt-1", hasGeneralError("gdpr_codice_fiscale") && errCls)} /></div>
        </div>
      </div>
    </div>
  );

  const renderStep5 = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label className="text-sm font-semibold">Luogo e Data</Label>
          <Input value={form.luogo_firma || ""} onChange={e => updateField("luogo_firma", e.target.value)} placeholder={`Es. Napoli, ${new Date().toLocaleDateString("it-IT")}`} className="mt-1" />
        </div>
        <div>
          <Label className="text-sm font-semibold">Firma del/della dichiarante</Label>
          <Input value={form.signer_name || form.referente || form.ragione_sociale || ""} onChange={e => updateField("signer_name", e.target.value)} placeholder="Nome e cognome del firmatario" className="mt-1" />
        </div>
      </div>

      <Separator />

      {/* Signature mode toggle */}
      {!form.signature_data && !form.otp_verified && (
        <div className="space-y-3">
          <Label className="text-sm font-medium">Modalità di firma</Label>
          <ToggleGroup type="single" value={signatureMode} onValueChange={(v) => v && setSignatureMode(v as "pad" | "remote")} className="justify-start flex-wrap">
            <ToggleGroupItem value="pad" className="gap-1.5"><PenTool className="w-4 h-4" />Grafometrica</ToggleGroupItem>
            <ToggleGroupItem value="remote" className="gap-1.5"><Send className="w-4 h-4" />Firma Remota</ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}

      {/* OTP Verified */}
      {form.otp_verified && (
        <div className="space-y-3">
          <div className="border-2 border-emerald-500 rounded-lg p-6 bg-emerald-50/50 dark:bg-emerald-950/20 text-center space-y-2">
            <div className="text-3xl">✅</div>
            <h3 className="font-bold text-emerald-700 dark:text-emerald-400">Firma OTP Verificata</h3>
            <p className="text-sm text-muted-foreground">
              Firmato da: <strong>{form.signer_name}</strong> — Email: <strong>{form.otp_email}</strong>
            </p>
            <p className="text-sm text-muted-foreground">
              Data/Ora: {form.signed_at ? new Date(form.signed_at).toLocaleString("it-IT") : "—"}
            </p>
            {form.document_hash && (
              <p className="text-xs font-mono text-muted-foreground break-all">
                Hash SHA-256: {form.document_hash}
              </p>
            )}
          </div>
          <div className="text-center">
            <Button variant="outline" size="sm" onClick={() => {
              setForm(prev => ({ ...prev, otp_verified: false, otp_email: undefined, document_hash: undefined, signed_at: undefined }));
              setOtpSent(false);
              setOtpCode("");
            }}>Rifirma</Button>
          </div>
        </div>
      )}

      {/* Graphometric signature */}
      {!form.otp_verified && signatureMode === "pad" && (
        <>
          {form.signature_data ? (
            <div className="space-y-3">
              <div className="border rounded-lg p-4 bg-muted/30">
                <img src={form.signature_data} alt="Firma" className="max-h-[150px] mx-auto" />
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Firmato da: {form.signer_name} — {form.signed_at ? new Date(form.signed_at).toLocaleString("it-IT") : ""}
                {form.luogo_firma && ` — ${form.luogo_firma}`}
              </p>
              <div className="text-center">
                <Button variant="outline" size="sm" onClick={() => updateField("signature_data", null)}>Rifirma</Button>
              </div>
            </div>
          ) : (
            <SignaturePad onSave={handleSignature} />
          )}
        </>
      )}


      {/* Remote Signature */}
      {!form.otp_verified && signatureMode === "remote" && !form.signature_data && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Send className="w-4 h-4 text-primary" />
              Firma Remota via Link Email
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Invia al cliente un link email. Il cliente aprirà il link, accetterà i termini, visualizzerà la commissione e firmerà inserendo un codice OTP ricevuto via email. La commissione passerà automaticamente a "firmata".
            </p>
            <Button
              onClick={() => { setSignLinkEmail(form.email || ""); setShowSignLinkDialog(true); }}
              disabled={!form.ragione_sociale?.trim()}
              className="w-full"
            >
              <Mail className="w-4 h-4 mr-2" />
              Invia Link Firma via Email
            </Button>
            {!form.ragione_sociale?.trim() && <p className="text-xs text-muted-foreground text-center">Inserisci la ragione sociale per abilitare l'invio.</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );

  // Commission attachments
  const { data: attachments, isLoading: attachmentsLoading } = useCommissionAttachments(id || null);
  const generateToken = useGenerateUploadToken();
  const deleteAttachment = useDeleteCommissionAttachment();
  const [generatingLink, setGeneratingLink] = useState(false);
  const [sendingUploadEmail, setSendingUploadEmail] = useState(false);
  const [showUploadEmailDialog, setShowUploadEmailDialog] = useState(false);
  const [uploadEmailRecipient, setUploadEmailRecipient] = useState("");
  const [agentUploading, setAgentUploading] = useState(false);
  const [agentUploadCategory, setAgentUploadCategory] = useState<string>(ATTACHMENT_CATEGORIES[0].value);
  const queryClient = useQueryClient();

  const handleGenerateUploadLink = async () => {
    if (!id) {
      toast({ title: "Salva prima la commissione", variant: "destructive" });
      return;
    }
    setGeneratingLink(true);
    try {
      const result = await generateToken.mutateAsync(id);
      const link = `${window.location.origin}/commissione/documenti/${result.token}`;
      await navigator.clipboard.writeText(link);
      // Log activity
      if (currentCompanyId) {
        supabase.from("commission_activity_log").insert({
          commission_id: id, company_id: currentCompanyId, action: "link_generated",
          metadata: { link },
        }).then(() => {});
      }
      toast({ title: "Link copiato negli appunti!", description: "Puoi inviarlo al cliente via email o messaggio." });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleSendUploadLinkEmail = async () => {
    if (!id || !uploadEmailRecipient.trim()) return;
    setSendingUploadEmail(true);
    try {
      // Generate token first
      const result = await generateToken.mutateAsync(id);
      const link = `${window.location.origin}/commissione/documenti/${result.token}`;
      
      const { data, error } = await supabase.functions.invoke("send-commission-upload-link", {
        body: {
          commission_id: id,
          to_email: uploadEmailRecipient.trim(),
          upload_link: link,
          ragione_sociale: form.ragione_sociale || "",
          commission_number: form.commission_number || "",
        },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Errore invio email");
      
      toast({ title: "Email inviata!", description: `Link documenti inviato a ${uploadEmailRecipient}` });
      // Log activity
      if (currentCompanyId) {
        supabase.from("commission_activity_log").insert({
          commission_id: id, company_id: currentCompanyId, action: "email_sent",
          metadata: { to_email: uploadEmailRecipient.trim(), type: "upload_link" },
        }).then(() => {});
      }
      setShowUploadEmailDialog(false);
      setUploadEmailRecipient("");
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSendingUploadEmail(false);
    }
  };

  const handleAgentUpload = useCallback(async (file: File) => {
    if (!id) { toast({ title: "Salva prima la commissione", variant: "destructive" }); return; }
    setAgentUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const storagePath = `${id}/${agentUploadCategory}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("commission-attachments").upload(storagePath, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from("commission-attachments").getPublicUrl(storagePath);
      const { error: insertError } = await supabase.from("commission_attachments").insert({
        commission_id: id, category: agentUploadCategory, file_name: file.name,
        file_url: urlData.publicUrl, file_type: file.type, file_size: file.size,
      });
      if (insertError) throw insertError;
      queryClient.invalidateQueries({ queryKey: ["commission-attachments", id] });
      toast({ title: "Documento caricato" });
    } catch (e: any) {
      toast({ title: "Errore upload", description: e.message, variant: "destructive" });
    } finally {
      setAgentUploading(false);
    }
  }, [id, agentUploadCategory, queryClient]);

  const renderStep6 = () => {
    const filledLines = lines.filter(l => l.description);
    return (
      <div className="space-y-4">
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="font-semibold text-sm">Cliente</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <p><span className="text-muted-foreground">Ragione Sociale:</span> {form.ragione_sociale}</p>
            <p><span className="text-muted-foreground">P.IVA:</span> {form.partita_iva}</p>
            <p><span className="text-muted-foreground">Sede Legale:</span> {[form.sede_legale_via, form.sede_legale_nr, form.sede_legale_cap, form.sede_legale_citta, form.sede_legale_prov].filter(Boolean).join(", ")}</p>
            <p><span className="text-muted-foreground">Referente:</span> {form.referente}</p>
            <p><span className="text-muted-foreground">Tel:</span> {form.telefono}</p>
            <p><span className="text-muted-foreground">Email:</span> {form.email}</p>
          </div>
        </div>

        {filledLines.length > 0 && (
          <div className="rounded-lg border p-4 space-y-2">
            <h3 className="font-semibold text-sm">Beni ({filledLines.length})</h3>
            {filledLines.map((l, i) => (
              <div key={i} className="text-sm border-b last:border-0 pb-2 gap-0.5">
                <div className="flex flex-col sm:flex-row sm:justify-between">
                  <span className="truncate">{l.description} x{l.quantita}</span>
                  <span className="font-medium text-muted-foreground sm:text-foreground shrink-0">
                    € {l.totale.toFixed(2)}
                    {isVendita && l.sconto ? ` (sconto ${l.sconto}%)` : ""}
                    {!isVendita && ` — ${l.nr_rate} rate ${({ M: "mensili", T: "trimestrali", S: "semestrali", A: "annuali" } as any)[l.frequenza_fatturazione]}`}
                  </span>
                </div>
                {l.garanzia && <p className="text-xs text-muted-foreground mt-0.5">🛡️ Garanzia: {l.garanzia}</p>}
                {l.riscatto_finale && (l.importo_riscatto || 0) > 0 && <p className="text-xs text-muted-foreground mt-0.5">💰 Riscatto Finale: €{Number(l.importo_riscatto).toFixed(2)} + IVA</p>}
                {l.notes && <p className="text-xs text-muted-foreground mt-0.5">📝 {l.notes}</p>}
                {/* Servizi inclusi per questo bene */}
                {(() => {
                  const lineIdx = lines.indexOf(l);
                  const svcIds = lineServices[lineIdx];
                  if (!svcIds || svcIds.size === 0) return null;
                  const svcNames = Array.from(svcIds)
                    .map(sid => {
                      const svc = allServices.find(s => s.id === sid);
                      if (!svc) return null;
                      const isGift = lineServiceGifts[lineIdx]?.has(sid);
                      return { name: svc.name, isGift };
                    })
                    .filter(Boolean) as { name: string; isGift: boolean }[];
                  if (svcNames.length === 0) return null;
                  return (
                    <div className="mt-1 space-y-0.5">
                      {svcNames.map((s, si) => (
                        <p key={si} className="text-xs text-primary flex items-start gap-1">
                          <span className="text-green-600 shrink-0">✓</span>
                          <span>{s.name}{s.isGift && <span className="ml-1 text-[10px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-1 rounded font-medium">OMAGGIO</span>}</span>
                        </p>
                      ))}
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>
        )}

        {/* Economic summary for vendita */}
        {isVendita && filledLines.length > 0 && (() => {
          const imponibile = filledLines.reduce((sum, l) => sum + l.totale, 0);
          const iva = imponibile * 0.22;
          const totale = imponibile + iva;
          const acconto = form.acconto || 0;
          return (
            <div className="rounded-lg border-2 border-primary/20 p-4 space-y-2 bg-primary/5">
              <h3 className="font-semibold text-sm">Riepilogo Economico</h3>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                <p><span className="text-muted-foreground">Imponibile:</span></p>
                <p className="text-right font-medium">€ {imponibile.toFixed(2)}</p>
                <p><span className="text-muted-foreground">IVA 22%:</span></p>
                <p className="text-right font-medium">€ {iva.toFixed(2)}</p>
                <Separator className="col-span-2" />
                <p className="font-semibold">Totale Documento:</p>
                <p className="text-right font-bold text-primary text-base">€ {totale.toFixed(2)}</p>
                {acconto > 0 && (
                  <>
                    <p><span className="text-muted-foreground">Acconto/Caparra:</span></p>
                    <p className="text-right font-medium">€ {acconto.toFixed(2)}</p>
                    <p><span className="text-muted-foreground">Saldo:</span></p>
                    <p className="text-right font-medium">€ {(totale - acconto).toFixed(2)}</p>
                  </>
                )}
              </div>
            </div>
          );
        })()}

        {/* Termini pagamento - for vendita */}
        {isVendita && (form.termini_pagamento || form.condizioni_consegna || form.acconto) && (
          <div className="rounded-lg border p-4 space-y-1 text-sm">
            <h3 className="font-semibold text-sm">Dettagli Vendita</h3>
            {form.termini_pagamento && <p><span className="text-muted-foreground">Termini Pagamento:</span> {({ a_vista: "A vista", "30gg": "30 giorni", "60gg": "60 giorni", "90gg": "90 giorni", "30_60gg": "30/60 giorni", "30_60_90gg": "30/60/90 giorni", personalizzato: "Personalizzato" } as any)[form.termini_pagamento] || form.termini_pagamento}</p>}
            {form.condizioni_consegna && <p><span className="text-muted-foreground">Condizioni Consegna:</span> {form.condizioni_consegna}</p>}
            
          </div>
        )}

        {/* Copie section - only for noleggio */}
        {!isVendita && (
          <div className="rounded-lg border p-4 space-y-1 text-sm">
            <h3 className="font-semibold text-sm">Copie {form.contatore_unico !== false ? "(Contatore unico)" : "(Per bene)"}</h3>
            {form.contatore_unico !== false ? (
              <>
                <p><span className="text-muted-foreground">B/N Incluse:</span> {form.copie_bw_incluse} — <span className="text-muted-foreground">Colore:</span> {form.copie_colore_incluse}</p>
                <p><span className="text-muted-foreground">Eccedenza B/N:</span> € {form.eccedenza_bw} — <span className="text-muted-foreground">Colore:</span> € {form.eccedenza_colore}</p>
              </>
            ) : (
              noleggioLines.filter((l) => {
                const idx = lines.indexOf(l);
                const dt = getDeviceTypeForLine(idx);
                return dt === "printing";
              }).map((l, i) => (
                <div key={i} className="border-b last:border-0 pb-1 pt-1">
                  <p className="font-medium text-xs">{l.description}</p>
                  <p><span className="text-muted-foreground">B/N:</span> {l.copie_bw_incluse || 0} — <span className="text-muted-foreground">Colore:</span> {l.copie_colore_incluse || 0} — <span className="text-muted-foreground">Ecc. B/N:</span> € {l.eccedenza_bw || 0} — <span className="text-muted-foreground">Ecc. Colore:</span> € {l.eccedenza_colore || 0}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Termini pagamento - for noleggio (kept for backward compat) */}

        <div className="rounded-lg border p-4 space-y-1 text-sm">
          <h3 className="font-semibold text-sm">GDPR & Firma</h3>
          <p><span className="text-muted-foreground">Consenso:</span> {form.gdpr_consenso === true ? "✅ Acconsente" : form.gdpr_consenso === false ? "❌ Non acconsente" : "⏳ Non espresso"}</p>
          <p><span className="text-muted-foreground">Firma:</span> {form.otp_verified ? "✅ Firma OTP verificata" : form.signature_data ? "✅ Firmato" : "⏳ Non firmato"}</p>
          {form.otp_verified && <p><span className="text-muted-foreground">Email OTP:</span> {form.otp_email}</p>}
          {form.document_hash && <p className="font-mono text-xs break-all"><span className="text-muted-foreground">Hash:</span> {form.document_hash}</p>}
          {form.luogo_firma && <p><span className="text-muted-foreground">Luogo:</span> {form.luogo_firma}</p>}
          {form.signed_at && <p><span className="text-muted-foreground">Data/Ora:</span> {new Date(form.signed_at).toLocaleString("it-IT")}</p>}
        </div>

        {/* Documenti Cliente Section */}
        <div className="rounded-lg border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Paperclip className="w-4 h-4" />
              Documenti Cliente
            </h3>
            {commissionId && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleGenerateUploadLink} disabled={generatingLink}>
                  {generatingLink ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Link className="w-3 h-3 mr-1" />}
                  Copia link
                </Button>
                <Button variant="outline" size="sm" onClick={() => { setUploadEmailRecipient(form.email || ""); setShowUploadEmailDialog(true); }}>
                  <Mail className="w-3 h-3 mr-1" />
                  Invia via email
                </Button>
              </div>
            )}
          </div>
          
           {!commissionId && (
            <p className="text-xs text-muted-foreground">Compila i dati per abilitare il caricamento documenti.</p>
          )}

          {/* Agent direct upload */}
          {commissionId && (
            <div className="flex items-center gap-2 border rounded-md p-2 bg-muted/30">
              <Select value={agentUploadCategory} onValueChange={setAgentUploadCategory}>
                <SelectTrigger className="w-[180px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ATTACHMENT_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <label className="cursor-pointer flex-1">
                <input
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf"
                  capture="environment"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleAgentUpload(f); e.target.value = ""; }}
                  disabled={agentUploading}
                />
                <Button variant="outline" size="sm" className="w-full pointer-events-none" disabled={agentUploading}>
                  {agentUploading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Upload className="w-3 h-3 mr-1" />}
                  {agentUploading ? "Caricamento..." : "Carica / Scatta foto"}
                </Button>
              </label>
            </div>
          )}

          {attachments && attachments.length > 0 ? (
            <div className="space-y-2">
              {attachments.map((att) => {
                const catLabel = ATTACHMENT_CATEGORIES.find(c => c.value === att.category)?.label || att.category;
                return (
                  <div key={att.id} className="flex items-center justify-between text-sm border rounded-md p-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                      <div>
                        <p className="font-medium">{catLabel}</p>
                        <p className="text-xs text-muted-foreground">{att.file_name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                        <a href={att.file_url} target="_blank" rel="noopener noreferrer">
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive"
                        onClick={() => deleteAttachment.mutate({ id: att.id, fileUrl: att.file_url, commissionId: id! })}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : id ? (
            <p className="text-xs text-muted-foreground">Nessun documento caricato.</p>
          ) : null}
        </div>

        {/* Activity Timeline */}
        {id && (
          <div className="rounded-lg border p-4">
            <CommissionActivityTimeline commissionId={id} />
          </div>
        )}

        {/* Concludi Commissione */}
        <div className="flex justify-center pt-4">
          <Button 
            size="lg" 
            onClick={() => handleSave('firmata')}
            disabled={saving}
            className="gap-2"
          >
            <Check className="w-4 h-4" />
            Concludi commissione
          </Button>
        </div>
      </div>
    );
  };

  const stepContent: Record<number, () => JSX.Element> = isVendita ? {
    1: renderStep1,
    2: renderStep2,
    3: renderStep4, // Note & GDPR (skip Copie)
    4: renderStep5, // Firma
    5: renderStep6, // Riepilogo
  } : {
    1: renderStep1,
    2: renderStep2,
    3: renderStep3,
    4: renderStep4,
    5: renderStep5,
    6: renderStep6,
  };

  return (
    <>
    <UnsavedChangesDialog
      open={showNavGuard}
      onStay={cancelNavLeave}
      onLeave={confirmNavLeave}
      onSaveDraft={async () => {
        await handleSave();
        confirmNavLeave();
      }}
    />
    <div className="space-y-4 max-w-4xl mx-auto pb-8 overflow-x-hidden">
      {/* Header */}
      <div className="bg-primary text-primary-foreground rounded-xl p-5 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight">CN SOLUTION S.R.L.</h1>
            <p className="text-sm opacity-80 mt-1">Viale della Resistenza 227 — 80145 Napoli (NA) — P.IVA 10553711218</p>
          </div>
          <div className="text-right">
            <p className="text-base font-bold">COMMISSIONE {isVendita ? "VENDITA" : ""}</p>
            {form.commission_number && <p className="text-sm opacity-80 mt-0.5">{form.commission_number}</p>}
            {saving && <p className="text-sm opacity-70 flex items-center justify-end gap-1 mt-1"><Loader2 className="w-3.5 h-3.5 animate-spin" />Salvataggio...</p>}
            {!saving && !isDirty && commissionId && <p className="text-sm opacity-70 mt-1">✓ Salvato</p>}
          </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {WIZARD_STEPS.map((step, i) => {
          const Icon = step.icon;
          const isActive = currentStep === step.id;
          const isDone = currentStep > step.id;
          return (
            <button
              key={step.id}
              onClick={() => setCurrentStep(step.id)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap shrink-0 border",
                isActive && "bg-primary text-primary-foreground shadow-md border-primary",
                isDone && !isActive && "bg-primary/10 text-primary border-primary/20 hover:bg-primary/15",
                !isActive && !isDone && "text-muted-foreground hover:bg-muted border-transparent hover:border-border"
              )}
            >
              <div className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
                isActive && "bg-primary-foreground/20",
                isDone && !isActive && "bg-primary/20",
                !isActive && !isDone && "bg-muted"
              )}>
                {isDone ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
              </div>
              <span className="hidden sm:inline">{step.title}</span>
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <Card className="border-2 shadow-md">
        <CardHeader className="pb-4 border-b-2">
          <CardTitle className="text-xl font-bold flex items-center gap-2.5">
            {(() => { const Icon = WIZARD_STEPS[currentStep - 1].icon; return <Icon className="w-5 h-5 text-primary" />; })()}
            {currentStep}. {WIZARD_STEPS[currentStep - 1].title}
          </CardTitle>
          <p className="text-sm text-muted-foreground mt-1">{WIZARD_STEPS[currentStep - 1].description}</p>
        </CardHeader>
        <CardContent>
          {stepContent[currentStep]()}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="sticky bottom-0 z-30 bg-background border-t p-3 -mx-4 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] xl:pb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {currentStep > 1 ? (
            <Button variant="outline" size="sm" onClick={goBack}><ArrowLeft className="w-4 h-4 mr-1" />Indietro</Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => navigate("/commissioni")}><ArrowLeft className="w-4 h-4 mr-1" />Esci</Button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => handleSave()} disabled={saving}>
            <Save className="w-4 h-4 mr-1" />Bozza
          </Button>
          {currentStep === riepilogoStep && (
            <>
              <Button variant="outline" size="sm" onClick={() => generateCommissionPdf(form, lines, buildPdfServiceOptions())}>
                <FileDown className="w-4 h-4 mr-1" />PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => {
                setEmailRecipients([form.email, "amministrazione@cnsolution.it"].filter(Boolean).join(", "));
                setShowEmailDialog(true);
              }}>
                <Mail className="w-4 h-4 mr-1" />Email
              </Button>
              {(form.signature_data || form.otp_verified) && (
                <Button size="sm" onClick={() => handleSave("firmata")} disabled={saving}>
                  <Send className="w-4 h-4 mr-1" />Conferma
                </Button>
              )}
            </>
          )}
          {currentStep < maxStep && (
            <Button size="sm" onClick={goNext} disabled={!canGoNext()}>
              Avanti<ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      </div>

      {/* Create Lead Dialog */}
      <Dialog open={showLeadDialog} onOpenChange={setShowLeadDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserPlus className="w-5 h-5" />Crea Nuova Anagrafica Lead</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
            <div className="md:col-span-2"><Label>Ragione Sociale *</Label><Input value={leadForm.company_name} onChange={e => setLeadForm(prev => ({ ...prev, company_name: e.target.value }))} placeholder="Nome azienda" /></div>
            <div><Label>Referente</Label><Input value={leadForm.referente} onChange={e => setLeadForm(prev => ({ ...prev, referente: e.target.value }))} /></div>
            <div><Label>Telefono</Label><Input value={leadForm.phone} onChange={e => setLeadForm(prev => ({ ...prev, phone: e.target.value }))} /></div>
            <div><Label>Email</Label><Input type="email" value={leadForm.email} onChange={e => setLeadForm(prev => ({ ...prev, email: e.target.value }))} /></div>
            <div><Label>PEC</Label><Input value={leadForm.pec} onChange={e => setLeadForm(prev => ({ ...prev, pec: e.target.value }))} /></div>
            <div><Label>P.IVA</Label><Input maxLength={11} value={leadForm.vat_number} onChange={e => setLeadForm(prev => ({ ...prev, vat_number: e.target.value }))} /></div>
            <div><Label>Codice Fiscale</Label><Input value={leadForm.fiscal_code} onChange={e => setLeadForm(prev => ({ ...prev, fiscal_code: e.target.value }))} /></div>
            <div><Label>Codice SDI</Label><Input value={leadForm.sdi} onChange={e => setLeadForm(prev => ({ ...prev, sdi: e.target.value }))} /></div>
            <div className="md:col-span-2"><Separator /></div>
            <div className="md:col-span-2"><Label>Indirizzo</Label><Input value={leadForm.address} onChange={e => setLeadForm(prev => ({ ...prev, address: e.target.value }))} placeholder="Via e numero civico" /></div>
            <div><Label>Città</Label><Input value={leadForm.city} onChange={e => setLeadForm(prev => ({ ...prev, city: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Prov.</Label><Input value={leadForm.province} onChange={e => setLeadForm(prev => ({ ...prev, province: e.target.value }))} maxLength={2} /></div>
              <div><Label>CAP</Label><Input value={leadForm.postal_code} onChange={e => setLeadForm(prev => ({ ...prev, postal_code: e.target.value }))} maxLength={5} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLeadDialog(false)}>Annulla</Button>
            <Button onClick={handleCreateLead} disabled={creatingLead || !leadForm.company_name.trim()}>
              <Check className="w-4 h-4 mr-2" />{creatingLead ? "Creazione..." : "Crea e Seleziona"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Email Dialog */}
      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Mail className="w-5 h-5" />Invia Commissione via Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Destinatari (separati da virgola)</Label>
              <Textarea rows={3} value={emailRecipients} onChange={e => setEmailRecipients(e.target.value)} placeholder="email1@esempio.it, email2@esempio.it" />
            </div>
            <p className="text-xs text-muted-foreground">Il PDF della commissione verrà allegato all'email.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEmailDialog(false)}>Annulla</Button>
            <Button onClick={handleSendEmail} disabled={sendingEmail}>
              {sendingEmail ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              {sendingEmail ? "Invio..." : "Invia"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upload Link Email Dialog */}
      <Dialog open={showUploadEmailDialog} onOpenChange={setShowUploadEmailDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Paperclip className="w-5 h-5" />Invia Link Documenti</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Email del cliente</Label>
              <Input type="email" value={uploadEmailRecipient} onChange={e => setUploadEmailRecipient(e.target.value)} placeholder="cliente@esempio.it" />
            </div>
            <p className="text-xs text-muted-foreground">Il cliente riceverà un'email con un link per caricare Carta d'Identità, Codice Fiscale, Visura Camerale e altri documenti.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUploadEmailDialog(false)}>Annulla</Button>
            <Button onClick={handleSendUploadLinkEmail} disabled={sendingUploadEmail || !uploadEmailRecipient.trim()}>
              {sendingUploadEmail ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              {sendingUploadEmail ? "Invio..." : "Invia"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sign Link Email Dialog */}
      <Dialog open={showSignLinkDialog} onOpenChange={setShowSignLinkDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Send className="w-5 h-5" />Invia Link Firma Remota</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Email del firmatario</Label>
              <Input type="email" value={signLinkEmail} onChange={e => setSignLinkEmail(e.target.value)} placeholder="cliente@esempio.it" />
            </div>
            <p className="text-xs text-muted-foreground">
              Il cliente riceverà un'email con un link per visualizzare la commissione, accettare i termini e firmare con codice OTP. La commissione passerà automaticamente a "firmata".
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSignLinkDialog(false)}>Annulla</Button>
            <Button onClick={handleSendSignLink} disabled={sendingSignLink || !signLinkEmail.trim()}>
              {sendingSignLink ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              {sendingSignLink ? "Invio..." : "Invia Link Firma"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </>
  );
}
