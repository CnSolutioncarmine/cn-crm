import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useNavigationGuard } from "@/hooks/useNavigationGuard";
import { UnsavedChangesDialog } from "@/components/ui/UnsavedChangesDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuthContext } from "@/contexts/AuthContext";
import { useProducts, type Product } from "@/hooks/useProducts";
import { useDebounce } from "@/hooks/use-debounce";
import { useEmployees } from "@/hooks/useEmployees";
import { useSalesReferrers } from "@/hooks/useSalesReferrers";
import { useQuery } from "@tanstack/react-query";
import { parseAddressComponents } from "@/lib/parseAddressComponents";
import { generatePreventivoPdf, printPreventivoPdf, type PreventivoData } from "@/lib/preventivoPdfGenerator";
import { useQuoteIncludedServices, useRentalQuoteServices, useSaveRentalQuoteServices, filterServicesByDeviceType, isServiceDefaultForDeviceType, type QuoteIncludedService } from "@/hooks/useQuoteIncludedServices";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import ModelSpecsDisplay from "@/components/preventivi/ModelSpecsDisplay";
import { SignaturePad } from "@/components/signature/SignaturePad";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Save, ArrowLeft, Plus, Trash2, Search, MapPin, Building2, UserPlus, X, Check,
  ChevronDown, ChevronRight, User, Package, Printer, FileText, PenTool, ClipboardList,
  Loader2, FileDown, Mail, Send
} from "lucide-react";

// ─── CONSTANTS ─────────────────────────────────────────────

const DEFAULT_NOTE_INSTALLAZIONE = `Il servizio comprende: consegna, installazione, configurazione di rete e driver su tutti i PC indicati dal cliente, istruzione al personale sull'utilizzo del dispositivo. L'installazione verrà effettuata entro 10 giorni lavorativi dalla data di accettazione del presente preventivo, salvo diverse esigenze concordate. È richiesta la disponibilità di un punto rete e una presa elettrica in prossimità del punto di installazione.`;

const GDPR_FULL_TEXT = `INFORMATIVA RIGUARDO AL TRATTAMENTO DEI DATI PERSONALI
(ART. 13 REG. UE 2016/679)

Gentile Cliente,
ai fini previsti dal Regolamento UE 2016/679 sopra richiamato (di seguito "G.D.P.R. 2016/679"), recante le nuove disposizioni a tutela della "privacy" e relativo alla protezione e al trattamento dei dati personali, si informa che il trattamento dei dati personali da Lei già forniti ed acquisiti e che da Lei saranno forniti in futuro in qualità di "interessato", saranno oggetto di trattamento nel rispetto della normativa prevista dal citato Regolamento e degli obblighi di riservatezza, correttezza, liceità e trasparenza.

a) Titolare del trattamento
Il titolare del trattamento è CN Solution con sede in Via della resistenza 227 – 80144 Napoli – P.Iva: 10553711218 in nome del suo legale rappresentante Carmine Zincone, C.F. ZNCCMN98B18F839P;

b) Finalità del trattamento
I dati personali forniti sono necessari ai fini:
• gestione attività inerenti all'evento oggetto del presente "Modulo Anagrafica"
• amministrazione dei contratti, ordini, spedizioni, fatture
• gestione del contenzioso
• indagini statistiche, compimento di ricerche di mercato;

c) Modalità di trattamento e conservazione
Il trattamento dei dati da Lei forniti è svolto sia in forma automatizzata sia in forma manuale nel rispetto di quanto previsto dall'art. 32 del G.D.P.R. 2016/679.

d) Ambito di comunicazione e diffusione
I dati raccolti non saranno mai diffusi senza il Suo esplicito consenso.

e) Diritti dell'interessato
All'interessato è riconosciuto il diritto di Accesso, Rettifica, Cancellazione, Limitazione, Portabilità, Opposizione e Revoca del consenso.

f) Esercizio dei diritti
L'esercizio dei diritti può essere esercitato mediante comunicazione scritta a cnsolution@pec.it o raccomandata a Viale della resistenza 227 - Napoli 80144.`;

const WIZARD_STEPS = [
  { id: 1, title: "Cliente", icon: User, description: "Dati anagrafici e sede" },
  { id: 2, title: "Beni", icon: Package, description: "Noleggio / Vendita" },
  { id: 3, title: "Copie", icon: Printer, description: "Copie e conguaglio" },
  { id: 4, title: "Condizioni", icon: FileText, description: "Durata e servizi" },
  { id: 5, title: "Note", icon: FileText, description: "Note e installazione" },
  { id: 6, title: "Riepilogo", icon: ClipboardList, description: "Verifica e salva" },
];

const RATE_OPTIONS: Record<string, number[]> = {
  M: [12, 24, 36, 48, 60, 72],
  T: [4, 8, 12, 16, 20, 24],
  S: [2, 4, 6, 8, 10, 12],
  A: [1, 2, 3, 4, 5, 6],
};

const FREQUENCY_MULTIPLIERS: Record<string, number> = { M: 1, T: 3, S: 6, A: 12 };

const CONGUAGLIO_COPY_OPTIONS = [
  { value: "mensile", label: "Mensile", multiplier: 1 },
  { value: "bimestrale", label: "Bimestrale", multiplier: 2 },
  { value: "trimestrale", label: "Trimestrale", multiplier: 3 },
  { value: "semestrale", label: "Semestrale", multiplier: 6 },
  { value: "annuale", label: "Annuale", multiplier: 12 },
  { value: "quinquennale", label: "Quinquennale", multiplier: 60 },
];

const SLA_OPTIONS = [
  { value: "8h", label: "8 ore" },
  { value: "24h", label: "24 ore" },
  { value: "48h", label: "48 ore" },
];

interface QuoteLine {
  description: string;
  importo_rata: number;
  quantita: number;
  totale: number;
  nr_rate: number;
  frequenza_fatturazione: string;
  tipo: string;
  product_category: string;
  model_id?: string;
  selected_product_name?: string;
  image_url?: string;
  model_description?: string;
  quote_specs_summary?: string;
  // Copie per-bene
  copie_bw_incluse: number;
  copie_colore_incluse: number;
  eccedenza_bw: number;
  eccedenza_colore: number;
  eccedenza_scansioni: number;
  soglia_bw: number;
  soglia_colore: number;
  omaggi: string;
  conguaglio_copie_bw: string;
  conguaglio_copie_colore: string;
  conguaglio_eccedenze: string;
  garanzia?: string;
  riscatto_finale?: boolean;
  importo_riscatto?: number;
}

const emptyLine = (): QuoteLine => ({
  description: "",
  importo_rata: 0,
  quantita: 1,
  totale: 0,
  nr_rate: 12,
  frequenza_fatturazione: "M",
  tipo: "noleggio",
  product_category: "stampante",
  copie_bw_incluse: 0,
  copie_colore_incluse: 0,
  eccedenza_bw: 0,
  eccedenza_colore: 0,
  eccedenza_scansioni: 0,
  soglia_bw: 0,
  soglia_colore: 0,
  omaggi: "",
  conguaglio_copie_bw: "mensile",
  conguaglio_copie_colore: "mensile",
  conguaglio_eccedenze: "mensile",
});

interface QuoteForm {
  client_id?: string;
  agent_id?: string;
  referrer_id?: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  client_address: string;
  partita_iva: string;
  codice_fiscale: string;
  pec: string;
  sdi: string;
  referente: string;
  cellulare: string;
  sede_legale_via: string;
  sede_legale_nr: string;
  sede_legale_cap: string;
  sede_legale_citta: string;
  sede_legale_prov: string;
  // Sede operativa
  sede_operativa_via: string;
  sede_operativa_nr: string;
  sede_operativa_cap: string;
  sede_operativa_citta: string;
  sede_operativa_prov: string;
  iban: string;
  // Fee mode
  canone_cumulativo: boolean;
  // Copie globali
  contatore_unico: boolean;
  copie_bw_incluse: number;
  copie_colore_incluse: number;
  eccedenza_bw: number;
  eccedenza_colore: number;
  eccedenza_scansioni: number;
  soglia_bw: number;
  soglia_colore: number;
  omaggi: string;
  conguaglio_copie_bw: string;
  conguaglio_copie_colore: string;
  conguaglio_eccedenze: string;
  // Condizioni
  duration_months: number;
  sla: string;
  early_termination_penalty: number;
  valid_days: number;
  notes: string;
  note_installazione: string;
  documenti_necessari: string;
  // GDPR
  gdpr_consenso: boolean | null;
  gdpr_codice_fiscale: string;
  // Firma
  signature_data?: string | null;
  signer_name: string;
  signed_at?: string;
  luogo_firma: string;
  device_info?: string;
  ip_address?: string;
  otp_verified?: boolean;
  status: string;
}

const defaultForm = (): QuoteForm => ({
  client_name: "",
  client_email: "",
  client_phone: "",
  client_address: "",
  partita_iva: "",
  codice_fiscale: "",
  pec: "",
  sdi: "",
  referente: "",
  cellulare: "",
  sede_legale_via: "",
  sede_legale_nr: "",
  sede_legale_cap: "",
  sede_legale_citta: "",
  sede_legale_prov: "",
  sede_operativa_via: "",
  sede_operativa_nr: "",
  sede_operativa_cap: "",
  sede_operativa_citta: "",
  sede_operativa_prov: "",
  iban: "",
  canone_cumulativo: true,
  contatore_unico: true,
  copie_bw_incluse: 0,
  copie_colore_incluse: 0,
  eccedenza_bw: 0,
  eccedenza_colore: 0,
  eccedenza_scansioni: 0,
  soglia_bw: 0,
  soglia_colore: 0,
  omaggi: "",
  conguaglio_copie_bw: "mensile",
  conguaglio_copie_colore: "mensile",
  conguaglio_eccedenze: "mensile",
  duration_months: 36,
  sla: "48h",
  early_termination_penalty: 0,
  valid_days: 30,
  notes: "",
  note_installazione: "",
  documenti_necessari: "- Documento d'identità & Codice fiscale dell'amministratore\n- IBAN Aziendale\n- Dati anagrafici azienda",
  gdpr_consenso: null,
  gdpr_codice_fiscale: "",
  signer_name: "",
  luogo_firma: `Napoli, ${new Date().toLocaleDateString("it-IT")}`,
  status: "bozza",
});

export default function PreventivoNoleggioForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const currentCompanyId = currentCompany?.id;
  const isCommerciale = employee?.company_role === 'commerciale';
  const { data: allEmployees } = useEmployees();
  const commercialAgents = useMemo(() =>
    (allEmployees || []).filter(e => e.company_role === 'commerciale' && e.status === 'attivo'),
    [allEmployees]
  );
  const { data: products } = useProducts();
  const { data: referrers } = useSalesReferrers();

  const { data: machineModels = [] } = useQuery({
    queryKey: ["machine-models-simple", currentCompanyId],
    queryFn: async () => {
      const { data } = await supabase.from("machine_models")
        .select("id, brand, model, image_url, quote_description, quote_specs_summary, device_type")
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
  const [form, setForm] = useState<QuoteForm>(defaultForm());
  const [lines, setLines] = useState<QuoteLine[]>([emptyLine()]);
  const [clients, setClients] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [quoteId, setQuoteId] = useState<string | undefined>(id);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLoadingRef = useRef(true);
  const persistInFlightRef = useRef(false);
  const [validationErrors, setValidationErrors] = useState<{ lines: Record<number, string[]>; general: string[] }>({ lines: {}, general: [] });
  const hasLineError = (lineIndex: number, field: string) => validationErrors.lines[lineIndex]?.includes(field);
  const errCls = "ring-2 ring-yellow-400 bg-yellow-50 dark:bg-yellow-900/20";

  // OTP Signature state
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);

  // Dynamic services — per line: lineIndex → serviceId → included
  const { data: availableServices } = useQuoteIncludedServices("noleggio");
  const { data: savedQuoteServices } = useRentalQuoteServices(quoteId || null);
  const saveQuoteServices = useSaveRentalQuoteServices();
  const [lineServices, setLineServices] = useState<Record<number, Record<string, boolean>>>({});
  const [lineServiceGifts, setLineServiceGifts] = useState<Record<number, Set<string>>>({});

  // Initialize per-line service selections from saved data or defaults
  useEffect(() => {
    if (!availableServices) return;
    if (savedQuoteServices && savedQuoteServices.length > 0) {
      const map: Record<number, Record<string, boolean>> = {};
      savedQuoteServices.forEach(s => {
        if (!map[s.line_index]) map[s.line_index] = {};
        map[s.line_index][s.service_id] = s.included;
      });
      setLineServices(map);
    } else {
      // Initialize defaults for each existing line
      const map: Record<number, Record<string, boolean>> = {};
      lines.forEach((_, idx) => {
        const defaults: Record<string, boolean> = {};
        const model = machineModels.find(m => m.id === lines[idx]?.model_id);
        const deviceType = model?.device_type;
        availableServices.forEach(svc => { defaults[svc.id] = isServiceDefaultForDeviceType(svc, deviceType); });
        map[idx] = defaults;
      });
      setLineServices(map);
    }
  }, [availableServices, savedQuoteServices]);

  // Helper to get service value for a line
  const getLineServiceValue = (lineIndex: number, serviceId: string, fallbackDefault?: boolean) => {
    if (lineServices[lineIndex]?.[serviceId] !== undefined) return lineServices[lineIndex][serviceId];
    if (fallbackDefault !== undefined) return fallbackDefault;
    const model = machineModels.find(m => m.id === lines[lineIndex]?.model_id);
    const svc = availableServices?.find(s => s.id === serviceId);
    return svc ? isServiceDefaultForDeviceType(svc, model?.device_type) : false;
  };

  // Helper to set service value for a line
  const setLineServiceValue = (lineIndex: number, serviceId: string, value: boolean) => {
    setLineServices(prev => ({
      ...prev,
      [lineIndex]: { ...prev[lineIndex], [serviceId]: value },
    }));
    setIsDirty(true);
  };

  // Helper to get filtered services for a line based on model's device_type
  const getServicesForLine = (lineIndex: number) => {
    if (!availableServices) return [];
    const model = machineModels.find(m => m.id === lines[lineIndex]?.model_id);
    return filterServicesByDeviceType(availableServices, model?.device_type);
  };

  // Build flat array for saving
  const buildServicePayload = () => {
    if (!availableServices) return [];
    const payload: { service_id: string; included: boolean; line_index: number }[] = [];
    lines.forEach((_, idx) => {
      const lineAvailable = getServicesForLine(idx);
      lineAvailable.forEach(svc => {
        payload.push({
          service_id: svc.id,
          included: getLineServiceValue(idx, svc.id),
          line_index: idx,
        });
      });
    });
    return payload;
  };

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

  const getDeviceTypeForLine = useCallback((lineIndex: number) => {
    const line = lines[lineIndex];
    if (line?.model_id) {
      const model = machineModels.find(m => m.id === line.model_id);
      return model?.device_type || null;
    }
    return null;
  }, [lines, machineModels]);

  const handleSendOtp = async () => {
    if (!otpEmail.trim()) { toast.error("Inserisci l'email del firmatario"); return; }
    setOtpSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-commission-otp", {
        body: { commission_id: quoteId || "new", email: otpEmail.trim(), ragione_sociale: form.client_name || "", commission_number: "" },
      });
      if (error) throw error;
      if (data?.success === false) throw new Error(data.error);
      setOtpSent(true);
      toast.success(`Codice OTP inviato a ${otpEmail}`);
    } catch (e: any) {
      toast.error(e.message || "Errore invio OTP");
    } finally { setOtpSending(false); }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode.trim() || otpCode.length !== 6) { toast.error("Inserisci il codice OTP a 6 cifre"); return; }
    setOtpVerifying(true);
    try {
      let savedId = quoteId;
      if (!savedId) { await handleSave(); savedId = quoteId; }
      if (!savedId) throw new Error("Salvataggio non riuscito");
      let clientIp = "";
      try { const res = await fetch("https://api.ipify.org?format=json"); const j = await res.json(); clientIp = j.ip; } catch {}
      const deviceInfo = navigator.userAgent;
      const { data, error } = await supabase.functions.invoke("verify-commission-otp", {
        body: { commission_id: savedId, email: otpEmail.trim(), otp_code: otpCode.trim(), ip_address: clientIp, device_info: deviceInfo },
      });
      if (error) throw error;
      if (data?.success === false) throw new Error(data.error || "Codice OTP non valido");
      const signedAt = new Date().toISOString();
      setForm(prev => ({ ...prev, otp_verified: true, signed_at: signedAt, signer_name: prev.signer_name || prev.referente || prev.client_name, status: "firmata" as any }));
      toast.success("Firma OTP verificata con successo!");
    } catch (e: any) {
      toast.error(e.message || "Errore verifica OTP");
    } finally { setOtpVerifying(false); }
  };

  const { showDialog: showNavGuard, confirmLeave: confirmNavLeave, cancelLeave: cancelNavLeave } = useNavigationGuard(isDirty);
  const [signatureMode, setSignatureMode] = useState<"pad" | "remote">("pad");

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

  // Numeric input state
  const [activeNumericField, setActiveNumericField] = useState<string | null>(null);
  const [rawNumericValue, setRawNumericValue] = useState("");

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowClientDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Load clients
  useEffect(() => {
    if (!currentCompanyId) return;
    const isCommerciale = employee?.company_role === 'commerciale';
    const loadClients = async () => {
      let query = supabase
        .from("clients")
        .select("id, company_name, legal_address, installation_address, phone, phone2, email, pec, fiscal_code, vat_number, sdi, status, agent_id, client_locations(id, location_name, location_type, address, city, province, postal_code, phone, phone2, contact_name, contact_email, contact_phone, is_primary, is_billing_address, is_shipping_address), client_contacts(id, first_name, last_name, email, phone, mobile, is_primary, role)")
        .eq("company_id", currentCompanyId);
      if (isCommerciale && employee?.id) query = query.eq("agent_id", employee.id);
      const { data } = await query.order("company_name");
      if (data) setClients(data as any[]);
    };
    loadClients();
  }, [currentCompanyId, employee?.company_role, employee?.id]);

  // Load existing quote
  useEffect(() => {
    if (!id) {
      // Pre-fill agent for commerciale users
      if (isCommerciale && employee?.id) {
        setForm(prev => ({ ...prev, agent_id: employee.id }));
      }
      setTimeout(() => { isLoadingRef.current = false; }, 500);
      return;
    }
    const loadQuote = async () => {
      const { data: quote } = await supabase.from("rental_quotes").select("*").eq("id", id).single();
      if (!quote) { setTimeout(() => { isLoadingRef.current = false; }, 500); return; }
      
      setForm({
        client_id: quote.client_id || undefined,
        client_name: quote.client_name || "",
        client_email: quote.client_email || "",
        client_phone: quote.client_phone || "",
        client_address: quote.client_address || "",
        partita_iva: "",
        codice_fiscale: "",
        pec: "",
        sdi: "",
        referente: "",
        cellulare: "",
        sede_legale_via: quote.client_address || "",
        sede_legale_nr: "",
        sede_legale_cap: "",
        sede_legale_citta: "",
        sede_legale_prov: "",
        sede_operativa_via: (quote as any).sede_operativa_via || "",
        sede_operativa_nr: (quote as any).sede_operativa_nr || "",
        sede_operativa_cap: (quote as any).sede_operativa_cap || "",
        sede_operativa_citta: (quote as any).sede_operativa_citta || "",
        sede_operativa_prov: (quote as any).sede_operativa_prov || "",
        iban: (quote as any).iban || "",
        canone_cumulativo: (quote as any).canone_cumulativo !== false,
        contatore_unico: quote.contatore_unico !== false,
        copie_bw_incluse: quote.included_copies_bw || 0,
        copie_colore_incluse: quote.included_copies_color || 0,
        eccedenza_bw: Number(quote.eccedenza_bw) || 0,
        eccedenza_colore: Number(quote.eccedenza_colore) || 0,
        eccedenza_scansioni: Number(quote.eccedenza_scansioni) || 0,
        soglia_bw: quote.soglia_bw || 0,
        soglia_colore: quote.soglia_colore || 0,
        omaggi: quote.omaggi || "",
        conguaglio_copie_bw: quote.conguaglio_copie_bw || "mensile",
        conguaglio_copie_colore: quote.conguaglio_copie_colore || "mensile",
        conguaglio_eccedenze: quote.conguaglio_eccedenze || "mensile",
        duration_months: quote.duration_months || 36,
        sla: quote.sla || "48h",
        early_termination_penalty: quote.early_termination_penalty || 0,
        valid_days: quote.valid_days || 30,
        notes: quote.notes || "",
        note_installazione: (quote as any).note_installazione || "",
        documenti_necessari: (quote as any).documenti_necessari || "- Documento d'identità & Codice fiscale dell'amministratore\n- IBAN Aziendale\n- Dati anagrafici azienda",
        gdpr_consenso: (quote as any).gdpr_consenso ?? null,
        gdpr_codice_fiscale: (quote as any).gdpr_codice_fiscale || "",
        signer_name: (quote as any).signer_name || "",
        luogo_firma: (quote as any).luogo_firma || `Napoli, ${new Date().toLocaleDateString("it-IT")}`,
        signature_data: (quote as any).signature_data || null,
        signed_at: (quote as any).signed_at || undefined,
        agent_id: (quote as any).agent_id || "",
        status: quote.status || "bozza",
      });

      // Load items
      const { data: items } = await supabase.from("rental_quote_items").select("*").eq("quote_id", id).order("created_at");
      if (items && items.length > 0) {
        setLines(items.map((item: any) => ({
          description: `${item.brand || ""} ${item.model || ""}`.trim(),
          importo_rata: Number(item.monthly_fee) || 0,
          quantita: item.quantity || 1,
          totale: Number(item.monthly_fee) * (item.quantity || 1),
          nr_rate: item.nr_rate || 12,
          frequenza_fatturazione: item.frequenza_fatturazione || "M",
          tipo: item.tipo || "noleggio",
          product_category: item.product_category || "stampante",
          model_id: item.model_id || undefined,
          selected_product_name: undefined,
          copie_bw_incluse: item.included_copies_bw || 0,
          copie_colore_incluse: item.included_copies_color || 0,
          eccedenza_bw: Number(item.eccedenza_bw) || 0,
          eccedenza_colore: Number(item.eccedenza_colore) || 0,
          eccedenza_scansioni: Number(item.eccedenza_scansioni) || 0,
          soglia_bw: item.soglia_bw || 0,
          soglia_colore: item.soglia_colore || 0,
          omaggi: item.omaggi || "",
          conguaglio_copie_bw: item.conguaglio_copie_bw || "mensile",
          conguaglio_copie_colore: item.conguaglio_copie_colore || "mensile",
          conguaglio_eccedenze: item.conguaglio_eccedenze || "mensile",
        })));
      }

      // If client_id, try to load client info
      if (quote.client_id) {
        const { data: client } = await supabase.from("clients")
          .select("id, company_name, vat_number, fiscal_code, pec, sdi, phone, phone2, email, legal_address, client_contacts(id, first_name, last_name, email, phone, mobile, is_primary)")
          .eq("id", quote.client_id).single();
        if (client) {
          setSelectedClient(client);
          const contact = client.client_contacts?.find((c: any) => c.is_primary) || client.client_contacts?.[0];
          setForm(prev => ({
            ...prev,
            partita_iva: client.vat_number || prev.partita_iva,
            codice_fiscale: client.fiscal_code || prev.codice_fiscale,
            pec: client.pec || prev.pec,
            sdi: client.sdi || prev.sdi,
            cellulare: contact?.mobile || client.phone2 || prev.cellulare,
            referente: contact ? `${contact.first_name || ""} ${contact.last_name || ""}`.trim() : prev.referente,
          }));
        }
      }

      setTimeout(() => { isLoadingRef.current = false; }, 1000);
    };
    loadQuote();
  }, [id]);

  // Track dirty
  const updateField = useCallback((key: string, value: any) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  }, []);

  // Autosave
  useEffect(() => {
    if (!isDirty || isLoadingRef.current || saving || persistInFlightRef.current) return;
    if (!form.client_name?.trim()) return;
    if (!currentCompanyId) return;

    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(async () => {
      if (persistInFlightRef.current) return;
      persistInFlightRef.current = true;

      try {
        setSaving(true);
        const mainLine = lines[0];
        const quotePayload: any = {
          client_id: form.client_id || null,
          client_name: form.client_name,
          client_email: form.client_email || null,
          client_phone: form.client_phone || null,
          client_address: [form.sede_legale_via, form.sede_legale_cap, form.sede_legale_citta, form.sede_legale_prov].filter(Boolean).join(", ") || null,
          brand: mainLine?.description?.split(" ")[0] || "",
          model: mainLine?.description || "",
          machine_type: "mfp",
          machine_condition: "nuovo",
          duration_months: form.duration_months,
          monthly_fee: lines.reduce((s, l) => s + (l.totale || 0), 0),
          copy_cost_bw: form.eccedenza_bw,
          copy_cost_color: form.eccedenza_colore,
          included_copies_bw: form.copie_bw_incluse,
          included_copies_color: form.copie_colore_incluse,
          contatore_unico: form.contatore_unico,
          eccedenza_bw: form.eccedenza_bw,
          eccedenza_colore: form.eccedenza_colore,
          eccedenza_scansioni: form.eccedenza_scansioni,
          conguaglio_copie_bw: form.conguaglio_copie_bw,
          conguaglio_copie_colore: form.conguaglio_copie_colore,
          conguaglio_eccedenze: form.conguaglio_eccedenze,
          soglia_bw: form.soglia_bw,
          soglia_colore: form.soglia_colore,
          omaggi: form.omaggi || null,
          sla: form.sla,
          early_termination_penalty: form.early_termination_penalty,
          valid_days: form.valid_days,
          notes: form.notes || null,
          note_installazione: form.note_installazione || null,
          sede_operativa_via: form.sede_operativa_via || null,
          sede_operativa_nr: form.sede_operativa_nr || null,
          sede_operativa_cap: form.sede_operativa_cap || null,
          sede_operativa_citta: form.sede_operativa_citta || null,
          sede_operativa_prov: form.sede_operativa_prov || null,
          iban: form.iban || null,
          agent_id: form.agent_id || null,
          documenti_necessari: form.documenti_necessari || null,
          canone_cumulativo: form.canone_cumulativo,
          status: form.status || "bozza",
        };

        if (quoteId) {
          const { error: updateQuoteError } = await supabase.from("rental_quotes").update(quotePayload).eq("id", quoteId);
          if (updateQuoteError) throw updateQuoteError;

          const { error: deleteItemsError } = await supabase.from("rental_quote_items").delete().eq("quote_id", quoteId);
          if (deleteItemsError) throw deleteItemsError;

          const savableLines = lines.filter(l => l.description);
          if (savableLines.length > 0) {
            const { error: insertItemsError } = await supabase.from("rental_quote_items").insert(
              savableLines.map((l) => ({
                quote_id: quoteId,
                product_category: (l.product_category || "stampante") as any,
                model: l.description,
                model_id: l.model_id || null,
                quantity: l.quantita,
                monthly_fee: l.importo_rata,
                nr_rate: l.nr_rate,
                frequenza_fatturazione: l.frequenza_fatturazione,
                tipo: l.tipo,
                included_copies_bw: l.copie_bw_incluse,
                included_copies_color: l.copie_colore_incluse,
                eccedenza_bw: l.eccedenza_bw,
                eccedenza_colore: l.eccedenza_colore,
                eccedenza_scansioni: l.eccedenza_scansioni,
                soglia_bw: l.soglia_bw,
                soglia_colore: l.soglia_colore,
                omaggi: l.omaggi,
                conguaglio_copie_bw: l.conguaglio_copie_bw,
                conguaglio_copie_colore: l.conguaglio_copie_colore,
                conguaglio_eccedenze: l.conguaglio_eccedenze,
              }))
            );
            if (insertItemsError) throw insertItemsError;
          }
        } else {
          // Guard against duplicate INSERTs (race condition with autosave)
          const { data, error } = await supabase.from("rental_quotes").insert({
            ...quotePayload,
            company_id: currentCompanyId,
            quote_number: `PRV-TEMP-${Date.now()}`,
          }).select().maybeSingle();

          if (error) {
            // If duplicate key error, try to recover the existing record
            if (error.code === '23505') {
              const { data: existing } = await supabase.from("rental_quotes")
                .select("id")
                .eq("company_id", currentCompanyId)
                .eq("client_name", form.client_name)
                .order("created_at", { ascending: false })
                .limit(1)
                .maybeSingle();
              if (existing) {
                setQuoteId(existing.id);
                window.history.replaceState(null, '', `/preventivi/noleggio/${existing.id}`);
              } else {
                throw error;
              }
            } else {
              throw error;
            }
          } else if (data) {
            setQuoteId(data.id);
            window.history.replaceState(null, '', `/preventivi/noleggio/${data.id}`);
            const savableLines = lines.filter(l => l.description);
            if (savableLines.length > 0) {
              const { error: insertItemsError } = await supabase.from("rental_quote_items").insert(
                savableLines.map((l) => ({
                  quote_id: data.id,
                  product_category: (l.product_category || "stampante") as any,
                  model: l.description,
                  model_id: l.model_id || null,
                  quantity: l.quantita,
                  monthly_fee: l.importo_rata,
                  nr_rate: l.nr_rate,
                  frequenza_fatturazione: l.frequenza_fatturazione,
                  tipo: l.tipo,
                }))
              );
              if (insertItemsError) throw insertItemsError;
            }
          }
        }

        // Save services
        const effectiveQuoteId = quoteId;
        if (effectiveQuoteId) {
          saveQuoteServices.mutate({ quoteId: effectiveQuoteId, services: buildServicePayload() });
        }

        setIsDirty(false);
      } catch (error) {
        console.error("Autosave preventivo noleggio fallito:", error);
      } finally {
        persistInFlightRef.current = false;
        setSaving(false);
      }
    }, 2000);

    return () => { if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current); };
  }, [isDirty, form, lines, quoteId, currentCompanyId, saving]);

  // ─── Client Logic ─────────────────────────────────────────

  const filteredClients = useMemo(() => {
    if (!clientSearch.trim()) return clients.slice(0, 20);
    const q = clientSearch.toLowerCase();
    return clients.filter(c => {
      return c.company_name?.toLowerCase().includes(q) ||
        c.vat_number?.toLowerCase().includes(q) ||
        c.legal_address?.toLowerCase().includes(q);
    }).slice(0, 15);
  }, [clients, clientSearch]);

  const resolveAddress = (loc: any, fallbackAddress?: string) => {
    const address = loc?.address || fallbackAddress || "";
    const cap = loc?.postal_code || "";
    const city = loc?.city || "";
    const province = loc?.province || "";
    if (cap && city) return { via: address, nr: "", cap, citta: city, provincia: province };
    const parsed = parseAddressComponents(address);
    return { via: parsed.via || address, nr: parsed.nr || "", cap: cap || parsed.cap, citta: city || parsed.citta, provincia: province || parsed.provincia };
  };

  const handleClientSelect = (client: any) => {
    setSelectedClient(client);
    setShowClientDropdown(false);
    setClientSearch("");
    const locations = client.client_locations || [];
    const contacts = client.client_contacts || [];
    const legalLoc = locations.find((l: any) => l.location_type?.toUpperCase() === 'AMMINISTRATIVA')
      || locations.find((l: any) => l.is_billing_address) || locations.find((l: any) => l.is_primary) || locations[0];
    const operativaLoc = locations.find((l: any) => l.location_type?.toUpperCase() === 'OPERATIVA')
      || locations.find((l: any) => l.is_shipping_address);
    const primaryContact = contacts.find((c: any) => c.is_primary) || contacts[0];
    const legal = resolveAddress(legalLoc, client.legal_address);
    const operativa = operativaLoc ? resolveAddress(operativaLoc) : { via: "", nr: "", cap: "", citta: "", provincia: "" };

    setForm(prev => ({
      ...prev,
      client_id: client.id,
      client_name: client.company_name || "",
      client_email: primaryContact?.email || client.email || "",
      client_phone: legalLoc?.phone || client.phone || "",
      cellulare: primaryContact?.mobile || client.phone2 || "",
      partita_iva: client.vat_number || "",
      codice_fiscale: client.fiscal_code || "",
      pec: client.pec || "",
      sdi: client.sdi || "",
      referente: primaryContact ? `${primaryContact.first_name || ""} ${primaryContact.last_name || ""}`.trim() : "",
      sede_legale_via: legal.via,
      sede_legale_nr: legal.nr,
      sede_legale_cap: legal.cap,
      sede_legale_citta: legal.citta,
      sede_legale_prov: legal.provincia,
      sede_operativa_via: operativa.via,
      sede_operativa_nr: operativa.nr,
      sede_operativa_cap: operativa.cap,
      sede_operativa_citta: operativa.citta,
      sede_operativa_prov: operativa.provincia,
    }));
    setIsDirty(true);
  };

  const handleClearClient = () => {
    setSelectedClient(null);
    setForm(prev => ({
      ...prev, client_id: undefined, client_name: "", client_email: "", client_phone: "", cellulare: "",
      partita_iva: "", codice_fiscale: "", pec: "", sdi: "", referente: "",
      sede_legale_via: "", sede_legale_nr: "", sede_legale_cap: "", sede_legale_citta: "", sede_legale_prov: "",
      sede_operativa_via: "", sede_operativa_nr: "", sede_operativa_cap: "", sede_operativa_citta: "", sede_operativa_prov: "",
      iban: "",
    }));
    setIsDirty(true);
  };

  const handleCreateLead = async () => {
    if (!leadForm.company_name.trim()) return;
    setCreatingLead(true);
    try {
      const fullAddress = leadForm.address ? `${leadForm.address}, ${leadForm.postal_code} ${leadForm.city} (${leadForm.province})`.trim() : null;
      const { data, error } = await supabase.from("clients").insert({
        company_name: leadForm.company_name, email: leadForm.email || null, phone: leadForm.phone || null,
        legal_address: fullAddress, installation_address: fullAddress, vat_number: leadForm.vat_number || null,
        fiscal_code: leadForm.fiscal_code || null, pec: leadForm.pec || null, sdi: leadForm.sdi || null,
        company_id: currentCompanyId, status: "lead" as any,
      }).select("id, company_name, legal_address, installation_address, phone, phone2, email, pec, fiscal_code, vat_number, sdi, status, client_locations(id, location_name, location_type, address, city, province, postal_code, phone, phone2, contact_name, contact_email, contact_phone, is_primary, is_billing_address, is_shipping_address), client_contacts(id, first_name, last_name, email, phone, mobile, is_primary, role)").single();
      if (error) throw error;
      setClients(prev => [data, ...prev]);
      handleClientSelect(data);
      setForm(prev => ({
        ...prev,
        referente: leadForm.referente || prev.referente,
        sede_legale_via: leadForm.address || prev.sede_legale_via,
        sede_legale_citta: leadForm.city || prev.sede_legale_citta,
        sede_legale_prov: leadForm.province || prev.sede_legale_prov,
        sede_legale_cap: leadForm.postal_code || prev.sede_legale_cap,
      }));
      setShowLeadDialog(false);
      setLeadForm({ company_name: "", email: "", phone: "", address: "", city: "", province: "", postal_code: "", vat_number: "", fiscal_code: "", pec: "", sdi: "", referente: "" });
      toast.success("Lead creato e selezionato");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCreatingLead(false);
    }
  };

  // ─── Lines Logic ─────────────────────────────────────────

  const updateLine = (index: number, field: string, value: any) => {
    setLines(prev => {
      const updated = [...prev];
      (updated[index] as any)[field] = value;
      if (field === "importo_rata" || field === "quantita" || field === "frequenza_fatturazione") {
        const freq = field === "frequenza_fatturazione" ? value : updated[index].frequenza_fatturazione;
        const multiplier = FREQUENCY_MULTIPLIERS[freq] || 1;
        updated[index].totale = updated[index].importo_rata * updated[index].quantita * multiplier;
      }
      return updated;
    });
    setIsDirty(true);
  };

  const addLine = () => {
    if (lines.length >= 10) return;
    setLines(prev => [...prev, emptyLine()]);
    setIsDirty(true);
  };

  const removeLine = (index: number) => {
    setLines(prev => prev.filter((_, i) => i !== index));
  };

  const handleProductSelect = (product: Product, index: number) => {
    const desc = [product.brand, product.model].filter(Boolean).join(" ") || product.name;
    const isRental = (lines[index].tipo || "noleggio") === "noleggio";
    const price = isRental ? (product.recommended_rental_fee || product.recommended_sale_price || 0) : (product.recommended_sale_price || product.recommended_rental_fee || 0);
    setLines(prev => {
      const updated = [...prev];
      const multiplier = FREQUENCY_MULTIPLIERS[updated[index].frequenza_fatturazione] || 1;
      updated[index] = { ...updated[index], description: desc, importo_rata: price, totale: price * updated[index].quantita * multiplier, selected_product_name: desc, image_url: product.image_url || undefined };
      return updated;
    });
  };

  const clearProductSelection = (index: number) => {
    setLines(prev => { const u = [...prev]; u[index] = { ...u[index], selected_product_name: undefined }; return u; });
  };

  // ─── Numeric Input ─────────────────────────────────────────

  const numericInputProps = (value: number | undefined, onChange: (v: number) => void, step?: string, fieldKey?: string) => {
    const key = fieldKey || String(Math.random());
    const isActive = activeNumericField === key;
    return {
      type: "text" as const,
      inputMode: (step ? "decimal" : "numeric") as React.HTMLAttributes<HTMLInputElement>["inputMode"],
      value: isActive ? rawNumericValue : (value != null && value !== 0 ? String(value).replace(".", ",") : value === 0 ? "0" : ""),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        const v = e.target.value;
        if (v === "" || /^[0-9]*[,.]?[0-9]*$/.test(v)) setRawNumericValue(v);
      },
      onFocus: (e: React.FocusEvent<HTMLInputElement>) => {
        setActiveNumericField(key);
        setRawNumericValue(value != null && value !== 0 ? String(value).replace(".", ",") : value === 0 ? "0" : "");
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

  // ─── Computations ─────────────────────────────────────────

  const totalCanone = useMemo(() => lines.reduce((sum, l) => sum + (l.totale || 0), 0), [lines]);
  const totaleNoleggio = useMemo(() => lines.filter(l => (l.tipo || "noleggio") === "noleggio").reduce((sum, l) => sum + (l.totale || 0), 0), [lines]);
  const totaleVendita = useMemo(() => lines.filter(l => l.tipo === "vendita").reduce((sum, l) => sum + (l.totale || 0), 0), [lines]);
  const noleggioLines = useMemo(() => lines.filter(l => (l.tipo || "noleggio") === "noleggio" && l.description?.trim()), [lines]);

  const getMonthlyEquivalent = (line: QuoteLine) => {
    const total = line.totale || 0;
    switch (line.frequenza_fatturazione) { case "T": return total / 3; case "S": return total / 6; case "A": return total / 12; default: return total; }
  };
  const totaleCanoneMensile = useMemo(() => lines.filter(l => (l.tipo || "noleggio") === "noleggio").reduce((sum, l) => sum + getMonthlyEquivalent(l), 0), [lines]);

  const getConguaglioMultiplier = (freq: string) => CONGUAGLIO_COPY_OPTIONS.find(o => o.value === freq)?.multiplier || 1;

  // ─── Signature ─────────────────────────────────────────

  const handleSignature = async (signatureData: string) => {
    let clientIp = "";
    try { const res = await fetch("https://api.ipify.org?format=json"); clientIp = (await res.json()).ip || ""; } catch { }
    setForm(prev => ({
      ...prev,
      signature_data: signatureData,
      signed_at: new Date().toISOString(),
      signer_name: prev.signer_name || prev.referente || prev.client_name || "",
      device_info: navigator.userAgent,
      ip_address: clientIp,
    }));
    setIsDirty(true);
    toast.success("Firma acquisita con successo");
  };

  // ─── Navigation ─────────────────────────────────────────

  const canGoNext = () => {
    switch (currentStep) {
      case 1: return !!form.client_name?.trim();
      case 2: return lines.some(l => l.description?.trim());
      default: return true;
    }
  };

  const goNext = () => {
    if (currentStep >= 6) return;
    if (!canGoNext()) {
      const msgs: Record<number, string> = { 1: "Seleziona o inserisci un cliente", 2: "Aggiungi almeno un bene" };
      toast.error(msgs[currentStep] || "Completa il passaggio corrente");
      return;
    }
    setCurrentStep(prev => prev + 1);
  };
  const goBack = () => { if (currentStep > 1) setCurrentStep(prev => prev - 1); };

  // ─── Save & PDF ─────────────────────────────────────────

  const handleSave = async (newStatus?: string) => {
    if (persistInFlightRef.current) {
      toast.info("Salvataggio già in corso...");
      return;
    }
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

    persistInFlightRef.current = true;
    setSaving(true);

    try {
      const mainLine = lines[0];
      const quotePayload: any = {
        client_id: form.client_id || null,
        client_name: form.client_name,
        client_email: form.client_email || null,
        client_phone: form.client_phone || null,
        client_address: [form.sede_legale_via, form.sede_legale_cap, form.sede_legale_citta, form.sede_legale_prov].filter(Boolean).join(", ") || null,
        brand: mainLine?.description?.split(" ")[0] || "",
        model: mainLine?.description || "",
        machine_type: "mfp",
        machine_condition: "nuovo",
        duration_months: form.duration_months,
        monthly_fee: lines.reduce((s, l) => s + (l.totale || 0), 0),
        copy_cost_bw: form.eccedenza_bw,
        copy_cost_color: form.eccedenza_colore,
        included_copies_bw: form.copie_bw_incluse,
        included_copies_color: form.copie_colore_incluse,
        contatore_unico: form.contatore_unico,
        eccedenza_bw: form.eccedenza_bw,
        eccedenza_colore: form.eccedenza_colore,
        eccedenza_scansioni: form.eccedenza_scansioni,
        conguaglio_copie_bw: form.conguaglio_copie_bw,
        conguaglio_copie_colore: form.conguaglio_copie_colore,
        conguaglio_eccedenze: form.conguaglio_eccedenze,
        soglia_bw: form.soglia_bw,
        soglia_colore: form.soglia_colore,
        omaggi: form.omaggi || null,
        sla: form.sla,
        early_termination_penalty: form.early_termination_penalty,
        valid_days: form.valid_days,
        notes: form.notes || null,
        note_installazione: form.note_installazione || null,
        sede_operativa_via: form.sede_operativa_via || null,
        sede_operativa_nr: form.sede_operativa_nr || null,
        sede_operativa_cap: form.sede_operativa_cap || null,
        sede_operativa_citta: form.sede_operativa_citta || null,
        sede_operativa_prov: form.sede_operativa_prov || null,
        iban: form.iban || null,
        agent_id: form.agent_id || null,
        documenti_necessari: form.documenti_necessari || null,
        canone_cumulativo: form.canone_cumulativo,
        status: (newStatus || form.status || "bozza") as any,
      };

      const lineItems = lines
        .filter(l => l.description)
        .map((l) => ({
          product_category: (l.product_category || "stampante") as any,
          model: l.description,
          model_id: l.model_id || null,
          quantity: l.quantita,
          monthly_fee: l.importo_rata,
          nr_rate: l.nr_rate,
          frequenza_fatturazione: l.frequenza_fatturazione,
          tipo: l.tipo,
          included_copies_bw: l.copie_bw_incluse,
          included_copies_color: l.copie_colore_incluse,
          eccedenza_bw: l.eccedenza_bw,
          eccedenza_colore: l.eccedenza_colore,
          eccedenza_scansioni: l.eccedenza_scansioni,
          soglia_bw: l.soglia_bw,
          soglia_colore: l.soglia_colore,
          omaggi: l.omaggi,
          conguaglio_copie_bw: l.conguaglio_copie_bw,
          conguaglio_copie_colore: l.conguaglio_copie_colore,
          conguaglio_eccedenze: l.conguaglio_eccedenze,
        }));

      if (quoteId) {
        const { error: updateQuoteError } = await supabase.from("rental_quotes").update(quotePayload).eq("id", quoteId);
        if (updateQuoteError) throw updateQuoteError;

        const { error: deleteItemsError } = await supabase.from("rental_quote_items").delete().eq("quote_id", quoteId);
        if (deleteItemsError) throw deleteItemsError;

        if (lineItems.length > 0) {
          const { error: insertItemsError } = await supabase.from("rental_quote_items").insert(lineItems.map(l => ({ ...l, quote_id: quoteId })));
          if (insertItemsError) throw insertItemsError;
        }
      } else {
        const { data, error } = await supabase.from("rental_quotes").insert({
          ...quotePayload,
          company_id: currentCompanyId,
          quote_number: `PRV-TEMP-${Date.now()}`,
        }).select().maybeSingle();

        let savedId: string | null = null;

        if (error) {
          // If duplicate key error, recover existing record
          if (error.code === '23505') {
            const { data: existing } = await supabase.from("rental_quotes")
              .select("id")
              .eq("company_id", currentCompanyId)
              .eq("client_name", form.client_name)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();
            if (existing) {
              savedId = existing.id;
              // Update instead of insert
              await supabase.from("rental_quotes").update(quotePayload).eq("id", savedId);
            } else {
              throw error;
            }
          } else {
            throw error;
          }
        } else if (data) {
          savedId = data.id;
        }

        if (!savedId) throw new Error("Salvataggio non completato");
        setQuoteId(savedId);

        if (lineItems.length > 0) {
          // Clean up any existing items first
          await supabase.from("rental_quote_items").delete().eq("quote_id", savedId);
          const { error: insertItemsError } = await supabase.from("rental_quote_items").insert(lineItems.map(l => ({ ...l, quote_id: savedId })));
          if (insertItemsError) throw insertItemsError;
        }
      }

      // Save services
      const effectiveId = quoteId || undefined;
      if (effectiveId) {
        await saveQuoteServices.mutateAsync({ quoteId: effectiveId, services: buildServicePayload() });
      }

      setIsDirty(false);
      toast.success("Preventivo salvato");
      navigate("/preventivi/noleggio");
    } catch (e: any) {
      toast.error("Errore salvataggio: " + (e.message || ""));
    } finally {
      persistInFlightRef.current = false;
      setSaving(false);
    }
  };

  const buildPreventivoData = (): PreventivoData => ({
    mode: 'noleggio',
    ragione_sociale: form.client_name,
    partita_iva: form.partita_iva,
    codice_fiscale: form.codice_fiscale,
    sede_legale: [form.sede_legale_via, form.sede_legale_nr, form.sede_legale_cap, form.sede_legale_citta, form.sede_legale_prov].filter(Boolean).join(', '),
    telefono: form.client_phone,
    cellulare: form.cellulare,
    email: form.client_email,
    pec: form.pec,
    codice_univoco: form.sdi,
    referente: form.referente,
    iban: form.iban,
    sede_operativa: [form.sede_operativa_via, form.sede_operativa_nr, form.sede_operativa_cap, form.sede_operativa_citta, form.sede_operativa_prov].filter(Boolean).join(', ') || undefined,
    lines: lines.map((l, idx) => ({
      ...l,
      services: getServicesForLine(idx).map(svc => ({
        name: svc.name,
        included: getLineServiceValue(idx, svc.id),
        icon_type: svc.icon_type,
      })),
    })),
    canone_cumulativo: form.canone_cumulativo,
    contatore_unico: form.contatore_unico,
    copie_bw_incluse: form.copie_bw_incluse,
    copie_colore_incluse: form.copie_colore_incluse,
    eccedenza_bw: form.eccedenza_bw,
    eccedenza_colore: form.eccedenza_colore,
    eccedenza_scansioni: form.eccedenza_scansioni,
    duration_months: form.duration_months,
    sla: form.sla,
    assistance_included: (form as any).assistance_included,
    toner_included: (form as any).toner_included,
    installation_included: (form as any).installation_included,
    early_termination_penalty: form.early_termination_penalty,
    valid_days: form.valid_days,
    agent_name: (() => {
      const agent = commercialAgents.find(a => a.id === form.agent_id);
      return agent ? `${agent.first_name} ${agent.last_name}` : undefined;
    })(),
    agent_email: (() => {
      const agent = commercialAgents.find(a => a.id === form.agent_id);
      return agent?.work_email || agent?.personal_email || undefined;
    })(),
    agent_phone: (() => {
      const agent = commercialAgents.find(a => a.id === form.agent_id);
      return agent?.mobile || agent?.phone || undefined;
    })(),
    notes: form.notes,
    note_installazione: form.note_installazione,
    documenti_necessari: form.documenti_necessari,
    gdpr_consenso: form.gdpr_consenso,
    gdpr_codice_fiscale: form.gdpr_codice_fiscale,
    signature_data: form.signature_data,
    signer_name: form.signer_name,
    signed_at: form.signed_at,
    luogo_firma: form.luogo_firma,
    device_info: form.device_info,
    ip_address: form.ip_address,
    otp_verified: form.otp_verified,
    status: form.status,
    created_at: new Date().toISOString(),
    company_logo_url: currentCompany?.logo_url,
  });

  const handleGeneratePDF = async () => {
    await generatePreventivoPdf(buildPreventivoData());
    toast.success("PDF generato");
  };

  const handlePrint = async () => {
    await printPreventivoPdf(buildPreventivoData());
  };

  // ─── Product Search ─────────────────────────────────────────

  const ProductSearchField = ({ index }: { index: number }) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 200);
    const filtered = useMemo(() => {
      if (!products) return [];
      if (!debouncedSearch.trim()) return products.filter(p => p.is_active).slice(0, 20);
      const q = debouncedSearch.toLowerCase();
      return products.filter(p => p.is_active && (p.name?.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q) || p.model?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q))).slice(0, 20);
    }, [products, debouncedSearch]);

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1 text-xs text-muted-foreground font-normal w-full justify-start">
            <Search className="w-3.5 h-3.5" />Cerca dal catalogo...
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[340px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Marca, modello, SKU..." value={search} onValueChange={setSearch} />
            <CommandList>
              <CommandEmpty>Nessun prodotto trovato</CommandEmpty>
              <CommandGroup>
                {filtered.map(p => (
                  <CommandItem key={p.id} onSelect={() => { handleProductSelect(p, index); setOpen(false); setSearch(""); }} className="flex items-start gap-2.5 py-2">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} className="w-10 h-10 rounded object-contain bg-muted shrink-0 mt-0.5" />
                    ) : (
                      <div className="w-10 h-10 rounded bg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <Package className="w-4 h-4 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-medium text-sm truncate">{p.brand} {p.model || p.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {p.sku && `SKU: ${p.sku} · `}
                        {p.recommended_rental_fee ? `Canone: €${p.recommended_rental_fee.toFixed(2)}` : p.recommended_sale_price ? `Prezzo: €${p.recommended_sale_price.toFixed(2)}` : ''}
                      </span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    );
  };

  // ─── RENDER: Copie Fields ─────────────────────────────────

  const renderCopieFields = (
    getValue: (field: string) => any,
    setValue: (field: string, value: any) => void,
    keyPrefix: string,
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
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">B/N Incluse Mese</Label>
            <Input {...numericInputProps(copieBw, v => setValue("copie_bw_incluse", v), undefined, `${keyPrefix}_copie_bw`)} />
            <Label className="text-xs text-muted-foreground">Conguaglio B/N</Label>
            <Select value={congBw} onValueChange={v => setValue("conguaglio_copie_bw", v)}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>{CONGUAGLIO_COPY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
            {multBw > 1 && <p className="text-[10px] text-muted-foreground">Soglia periodo: {copieBw * multBw} copie/{congBw}</p>}
          </div>
          <div className="border rounded-lg p-3 bg-muted/30 space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Colore Incluse Mese</Label>
            <Input {...numericInputProps(copieColore, v => setValue("copie_colore_incluse", v), undefined, `${keyPrefix}_copie_colore`)} />
            <Label className="text-xs text-muted-foreground">Conguaglio Colore</Label>
            <Select value={congColore} onValueChange={v => setValue("conguaglio_copie_colore", v)}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>{CONGUAGLIO_COPY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
            {multColore > 1 && <p className="text-[10px] text-muted-foreground">Soglia periodo: {copieColore * multColore} copie/{congColore}</p>}
          </div>
        </div>

        <Separator />
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Eccedenze</Label>
        <div className="grid grid-cols-3 gap-3">
          <div><Label className="text-xs">Ecc. B/N €</Label><Input {...numericInputProps(getValue("eccedenza_bw") || 0, v => setValue("eccedenza_bw", v), "0.001", `${keyPrefix}_ecc_bw`)} /></div>
          <div><Label className="text-xs">Ecc. Colore €</Label><Input {...numericInputProps(getValue("eccedenza_colore") || 0, v => setValue("eccedenza_colore", v), "0.001", `${keyPrefix}_ecc_col`)} /></div>
          <div><Label className="text-xs">Ecc. Scansioni €</Label><Input {...numericInputProps(getValue("eccedenza_scansioni") || 0, v => setValue("eccedenza_scansioni", v), "0.001", `${keyPrefix}_ecc_scan`)} /></div>
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Conguaglio Eccedenze</Label>
          <Select value={congEcc} onValueChange={v => setValue("conguaglio_eccedenze", v)}>
            <SelectTrigger className="h-8 mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>{CONGUAGLIO_COPY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <Separator />
        <div className="grid grid-cols-2 gap-3">
          <div><Label className="text-xs">Soglia Assoluta B/N</Label><Input {...numericInputProps(getValue("soglia_bw") || 0, v => setValue("soglia_bw", v), undefined, `${keyPrefix}_soglia_bw`)} /></div>
          <div><Label className="text-xs">Soglia Assoluta Colore</Label><Input {...numericInputProps(getValue("soglia_colore") || 0, v => setValue("soglia_colore", v), undefined, `${keyPrefix}_soglia_col`)} /></div>
        </div>
        <div><Label className="text-xs">Omaggi</Label><Input value={getValue("omaggi") || ""} onChange={e => setValue("omaggi", e.target.value)} placeholder="Es. 500 copie B/N omaggio" /></div>
      </>
    );
  };

  // ─── RENDER STEPS ─────────────────────────────────────────

  const renderStep1 = () => (
    <div className="space-y-4">
      {/* Client search */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="flex-1 relative" ref={searchRef}>
            <Label>Cerca anagrafica esistente</Label>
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
                  <div className="absolute z-50 left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg overflow-hidden">
                    <ScrollArea className="max-h-[250px] sm:max-h-[350px]">
                      {filteredClients.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">Nessun cliente trovato</div>
                      ) : (
                        filteredClients.map((client: any) => (
                          <button key={client.id} type="button" onClick={() => handleClientSelect(client)} className="w-full text-left px-3 py-2.5 hover:bg-accent/50 transition-colors border-b last:border-0">
                            <div className="flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-primary shrink-0" />
                              <span className="font-medium text-sm truncate">{client.company_name}</span>
                              {client.vat_number && <span className="text-xs text-muted-foreground ml-auto shrink-0">P.IVA: {client.vat_number}</span>}
                            </div>
                            {client.legal_address && <p className="text-xs text-muted-foreground mt-0.5 pl-6 truncate">{client.legal_address}</p>}
                          </button>
                        ))
                      )}
                    </ScrollArea>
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

      <Separator />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2"><Label>Ragione Sociale *</Label><Input value={form.client_name} onChange={e => updateField("client_name", e.target.value)} placeholder="Nome azienda o cliente" /></div>
        <div><Label>Email</Label><Input type="email" value={form.client_email} onChange={e => updateField("client_email", e.target.value)} placeholder="email@esempio.it" /></div>
        <div><Label>Cellulare</Label><Input value={form.cellulare} onChange={e => updateField("cellulare", e.target.value)} placeholder="+39 333 1234567" /></div>
      </div>

      <Separator />

      {/* Agente Commerciale & Segnalatore */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label>Agente Commerciale</Label>
          <Select value={form.agent_id || ""} onValueChange={(v) => updateField("agent_id", v)}>
            <SelectTrigger><SelectValue placeholder="Seleziona agente..." /></SelectTrigger>
            <SelectContent>
              {commercialAgents.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Segnalatore</Label>
          <Select value={form.referrer_id || ""} onValueChange={(v) => updateField("referrer_id", v === "none" ? "" : v)}>
            <SelectTrigger><SelectValue placeholder="Nessun segnalatore" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Nessun segnalatore</SelectItem>
              {(referrers || []).map((r: any) => (
                <SelectItem key={r.id} value={r.id}>{r.first_name} {r.last_name}{r.company_name ? ` (${r.company_name})` : ''} — {r.commission_percent}%</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Aggiungi i beni a noleggio o in vendita</p>
        <Button variant="outline" size="sm" onClick={addLine} disabled={lines.length >= 10}>
          <Plus className="w-4 h-4 mr-1" /> Aggiungi riga
        </Button>
      </div>
      {lines.map((line, index) => {
        const currentRateOptions = RATE_OPTIONS[line.frequenza_fatturazione] || RATE_OPTIONS.M;
        const selectedModel = machineModels.find(m => m.id === line.model_id);
        return (
           <Card key={index} className="overflow-hidden border-2 shadow-sm">
            <div className="flex items-center justify-between px-4 py-2.5 bg-muted/50 border-b-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-primary-foreground bg-primary rounded-full w-6 h-6 flex items-center justify-center">{index + 1}</span>
                <ToggleGroup type="single" value={line.tipo || "noleggio"} onValueChange={v => { if (v) updateLine(index, "tipo", v); }} className="gap-0">
                  <ToggleGroupItem value="noleggio" className="h-7 px-2.5 text-[11px] font-semibold rounded-r-none data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Noleggio</ToggleGroupItem>
                  <ToggleGroupItem value="vendita" className="h-7 px-2.5 text-[11px] font-semibold rounded-l-none data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">Vendita</ToggleGroupItem>
                </ToggleGroup>
                <select
                  value={line.product_category || "stampante"}
                  onChange={e => updateLine(index, "product_category", e.target.value)}
                  className="h-7 px-2 text-[11px] font-medium rounded-md border border-input bg-background text-foreground"
                >
                  <option value="stampante">Stampante</option>
                  <option value="computer">Computer</option>
                  <option value="networking">Networking</option>
                  <option value="software">Software</option>
                  <option value="telefonia">Telefonia</option>
                  <option value="arredamento">Arredamento</option>
                  <option value="altro">Altro</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                {line.selected_product_name ? (
                  <Badge variant="secondary" className="gap-1 text-xs">
                    <Package className="w-3 h-3" />{line.selected_product_name}
                    <button onClick={() => clearProductSelection(index)} className="ml-1 hover:text-destructive"><X className="w-3 h-3" /></button>
                  </Badge>
                ) : (
                  <ProductSearchField index={index} />
                )}
                {lines.length > 1 && (
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeLine(index)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                )}
              </div>
            </div>
            <CardContent className="p-4 space-y-3">
              {(line.tipo || "noleggio") === "noleggio" && (
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <Label className="text-xs font-medium">Modello (dal catalogo)</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-between mt-1 h-9 font-normal">
                          {selectedModel ? selectedModel.label : "Seleziona modello..."}
                          <ChevronDown className="w-4 h-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[320px] p-0" align="start">
                        <Command>
                          <CommandInput placeholder="Cerca marca, modello..." />
                          <CommandList>
                            <CommandEmpty>Nessun modello trovato</CommandEmpty>
                            <CommandGroup>
                              {machineModels.map(m => (
                                <CommandItem key={m.id} onSelect={() => { updateLine(index, "model_id", m.id); updateLine(index, "description", m.label); updateLine(index, "image_url", m.image_url || undefined); updateLine(index, "model_description", m.quote_description || undefined); updateLine(index, "quote_specs_summary", m.quote_specs_summary || undefined); const catMap: Record<string, string> = { printing: "stampante", computing: "computer", networking: "server_networking", software: "software" }; updateLine(index, "product_category", catMap[m.device_type || ""] || "stampante"); }}>
                                  <Check className={cn("mr-2 h-4 w-4", line.model_id === m.id ? "opacity-100" : "opacity-0")} />{m.label}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                  {line.model_id && (
                    <Button variant="ghost" size="sm" className="h-9 text-xs text-muted-foreground" onClick={() => updateLine(index, "model_id", undefined)}>Inserisci manuale</Button>
                  )}
                </div>
              )}
              <div>
                <Label className="text-sm font-semibold">Descrizione</Label>
                <Input value={line.description} onChange={e => { updateLine(index, "description", e.target.value); if (validationErrors.lines[index]) setValidationErrors(prev => ({ ...prev, lines: { ...prev.lines, [index]: prev.lines[index]?.filter(f => f !== "description") } })); }} placeholder="Es. Kyocera TASKalfa 3554ci" className={cn("mt-1", hasLineError(index, "description") && errCls)} />
              </div>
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
                          if (!newOptions.includes(line.nr_rate)) updateLine(index, "nr_rate", newOptions[0]);
                        }
                      }} className="justify-start mt-1">
                        {[{ value: "M", label: "M", title: "Mensile" }, { value: "T", label: "T", title: "Trimestrale" }, { value: "S", label: "S", title: "Semestrale" }, { value: "A", label: "A", title: "Annuale" }].map(f => (
                          <ToggleGroupItem key={f.value} value={f.value} className="h-8 w-8 text-[11px] font-semibold data-[state=on]:bg-primary data-[state=on]:text-primary-foreground" title={f.title}>{f.label}</ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </div>
                    <div>
                      <Label className="text-sm font-semibold">N° Rate</Label>
                      <Select value={String(line.nr_rate)} onValueChange={v => updateLine(index, "nr_rate", parseInt(v))}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {currentRateOptions.map(n => {
                            const years = n / (12 / (FREQUENCY_MULTIPLIERS[line.frequenza_fatturazione] || 1));
                            return <SelectItem key={n} value={String(n)}>{n} rate ({years} {years === 1 ? 'anno' : 'anni'})</SelectItem>;
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>

              {/* Garanzia */}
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
                    <Select value={line.garanzia || ""} onValueChange={v => updateLine(index, "garanzia", v === "_none" ? "" : v)}>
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

              {/* Riscatto finale (solo noleggio) */}
              {(line.tipo || "noleggio") === "noleggio" && (
                <div className="border-t pt-3 mt-2 space-y-2">
                  <div className="flex items-center gap-3">
                    <Checkbox checked={!!line.riscatto_finale} onCheckedChange={(checked) => { updateLine(index, "riscatto_finale", !!checked); if (!checked) updateLine(index, "importo_riscatto", 0); }} />
                    <Label className="text-sm font-semibold cursor-pointer">Riscatto Finale</Label>
                  </div>
                  {line.riscatto_finale && (
                    <div className="pl-7">
                      <Label className="text-xs text-muted-foreground">Importo Riscatto €</Label>
                      <Input {...numericInputProps(line.importo_riscatto || 0, v => updateLine(index, "importo_riscatto", v), "0.01", `riscatto_${index}`)} className="mt-1 max-w-[200px]" />
                    </div>
                  )}
                </div>
              )}

              {/* Servizi Inclusi per questo bene */}
              {(() => {
                const lineAvailableServices = getServicesForLine(index);
                if (!lineAvailableServices.length) return null;
                return (
                  <div className="border-t-2 pt-3 mt-2">
                    <Label className="text-sm font-bold text-foreground uppercase tracking-wider mb-2 block">Servizi Inclusi</Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {lineAvailableServices.map(svc => {
                        const included = getLineServiceValue(index, svc.id);
                        return (
                          <div key={svc.id} className="flex items-center gap-2 text-sm rounded-md border p-2 hover:bg-muted/50 transition-colors">
                            <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                              <Checkbox
                                checked={included}
                                onCheckedChange={() => setLineServiceValue(index, svc.id, !included)}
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

              {/* Scheda Tecnica */}
              <ModelSpecsDisplay modelId={line.model_id} />
            </CardContent>
          </Card>
        );
      })}

      <Button variant="outline" size="sm" onClick={addLine} disabled={lines.length >= 10} className="w-full border-dashed">
        <Plus className="w-4 h-4 mr-1" /> Aggiungi bene
      </Button>

      {/* Canone cumulativo / per bene */}
      <div className="flex items-center gap-3 border rounded-lg p-3 bg-muted/30">
        <Checkbox checked={form.canone_cumulativo} onCheckedChange={(checked) => updateField("canone_cumulativo", !!checked)} />
        <div>
          <Label className="font-medium text-sm">Canone cumulativo</Label>
          <p className="text-xs text-muted-foreground">Se attivo, il preventivo mostrerà un unico canone totale. Se disattivato, ogni bene avrà il proprio canone separato (opzione per il cliente).</p>
        </div>
      </div>

      {/* Flag Contatore Unico */}
      <div className="flex items-center gap-3 border rounded-lg p-3 bg-muted/30">
        <Checkbox checked={form.contatore_unico} onCheckedChange={(checked) => updateField("contatore_unico", !!checked)} />
        <div>
          <Label className="font-medium text-sm">Contatore unico</Label>
          <p className="text-xs text-muted-foreground">Se attivo, la sezione Copie è unica per tutti i beni.</p>
        </div>
      </div>

      {/* Riepilogo */}
      <div className="border rounded-lg p-4 bg-muted/30 space-y-2">
        <div className="flex items-center gap-3 mb-3">
          <Package className="w-5 h-5 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">{lines.length} {lines.length === 1 ? 'bene' : 'beni'} inseriti</span>
          {!form.canone_cumulativo && <Badge variant="outline" className="text-[10px]">Canone per bene</Badge>}
        </div>

        {/* Se canone NON cumulativo, mostra dettaglio per bene */}
        {!form.canone_cumulativo && noleggioLines.length > 1 && (
          <div className="space-y-1.5 mb-3">
            {noleggioLines.map((line, i) => (
              <div key={i} className="flex items-center justify-between text-sm bg-background rounded-md px-3 py-2 border">
                <span className="truncate text-muted-foreground">{line.description || `Bene ${i + 1}`}</span>
                <span className="font-semibold shrink-0 ml-2">€ {(line.totale || 0).toFixed(2)}/mese</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {totaleNoleggio > 0 && (
            <div className="bg-background rounded-md p-3 border">
              <p className="text-xs text-muted-foreground">{form.canone_cumulativo ? "Canone Cumulativo" : "Totale Noleggio"}</p>
              <p className="text-lg font-bold">€ {totaleNoleggio.toFixed(2)}</p>
              {totaleCanoneMensile !== totaleNoleggio && <p className="text-xs text-muted-foreground mt-0.5">≈ € {totaleCanoneMensile.toFixed(2)}/mese</p>}
            </div>
          )}
          {totaleVendita > 0 && (
            <div className="bg-background rounded-md p-3 border">
              <p className="text-xs text-muted-foreground">Totale Vendita</p>
              <p className="text-lg font-bold">€ {totaleVendita.toFixed(2)}</p>
            </div>
          )}
          <div className="bg-background rounded-md p-3 border">
            <p className="text-xs text-muted-foreground">Totale Complessivo</p>
            <p className="text-lg font-bold">€ {totalCanone.toFixed(2)}</p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-4">
      {form.contatore_unico ? (
        renderCopieFields(
          (field) => (form as any)[field],
          (field, value) => updateField(field, value),
          "global"
        )
      ) : (
        <>
          {noleggioLines.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nessun bene a noleggio inserito. Torna allo Step 2.</p>
          ) : (
            noleggioLines.map((line) => {
              const lineIndex = lines.indexOf(line);
              return (
                <Card key={lineIndex} className="overflow-hidden border-2 shadow-sm">
                  <CardHeader className="py-2.5 px-4 bg-muted/50 border-b-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Printer className="w-4 h-4 text-primary" />{line.description || `Bene ${lineIndex + 1}`}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    {renderCopieFields(
                      (field) => (line as any)[field],
                      (field, value) => updateLine(lineIndex, field, value),
                      `line_${lineIndex}`
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </>
      )}
    </div>
  );

  const renderStep4 = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label>Durata contratto (mesi)</Label>
          <Select value={String(form.duration_months)} onValueChange={v => updateField("duration_months", parseInt(v))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {[12, 24, 36, 48, 60, 72].map(n => <SelectItem key={n} value={String(n)}>{n} mesi ({n / 12} {n / 12 === 1 ? 'anno' : 'anni'})</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>SLA</Label>
          <Select value={form.sla} onValueChange={v => updateField("sla", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{SLA_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>Validità offerta (giorni)</Label>
          <Input {...numericInputProps(form.valid_days, v => updateField("valid_days", v), undefined, "valid_days")} />
        </div>
        <div>
          <Label>Penale recesso anticipato €</Label>
          <Input {...numericInputProps(form.early_termination_penalty, v => updateField("early_termination_penalty", v), "0.01", "penalty")} />
        </div>
      </div>

      <Separator />

      {/* Servizi Inclusi are now per-line in Step 2 */}

    </div>
  );

  // Email dialog state
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailRecipients, setEmailRecipients] = useState("");

  const handleSendEmail = () => {
    const emails = emailRecipients.split(",").map(e => e.trim()).filter(Boolean);
    if (emails.length === 0) { toast.error("Inserisci almeno un destinatario"); return; }
    // TODO: integrate with actual email sending
    toast.success(`Email inviata a ${emails.length} destinatari`);
    setShowEmailDialog(false);
    setEmailRecipients("");
  };

  const handleConvertToCommission = () => {
    if (!quoteId) { toast.error("Salva prima il preventivo"); return; }
    navigate(`/commissioni/nuova?from_quote=${quoteId}&quote_type=noleggio`);
  };

  const handleConvertToContract = () => {
    if (!quoteId) { toast.error("Salva prima il preventivo"); return; }
    navigate(`/contratti/nuovo?from_quote=${quoteId}`);
  };

  const renderStep5_GDPR = () => (
    <div className="space-y-4">
      <div>
        <Label className="font-semibold">Note Installazione</Label>
        <p className="text-xs text-muted-foreground mb-1">Opzionale — compilare solo se necessario</p>
        <Textarea rows={5} value={form.note_installazione} onChange={e => updateField("note_installazione", e.target.value)} placeholder="Es. Il servizio comprende: consegna, installazione, configurazione di rete..." className="mt-1" />
      </div>
      <div>
        <Label>Note Preventivo</Label>
        <Textarea rows={4} value={form.notes} onChange={e => updateField("notes", e.target.value)} placeholder="Note aggiuntive per il preventivo..." />
      </div>
      <Separator />
      <div>
        <Label className="font-semibold">Documenti necessari per istruire la pratica</Label>
        <p className="text-xs text-muted-foreground mb-1">Questo testo verrà incluso nel PDF</p>
        <Textarea rows={4} value={form.documenti_necessari} onChange={e => updateField("documenti_necessari", e.target.value)} />
      </div>
    </div>
  );

  const renderStep6_Firma = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label className="text-sm font-semibold">Luogo e Data</Label>
          <Input value={form.luogo_firma || ""} onChange={e => updateField("luogo_firma", e.target.value)} placeholder={`Es. Napoli, ${new Date().toLocaleDateString("it-IT")}`} className="mt-1" />
        </div>
        <div>
          <Label className="text-sm font-semibold">Firma del/della dichiarante</Label>
          <Input value={form.signer_name || form.referente || form.client_name || ""} onChange={e => updateField("signer_name", e.target.value)} placeholder="Nome e cognome del firmatario" className="mt-1" />
        </div>
      </div>

      <Separator />

      {/* OTP Verified */}
      {form.otp_verified && (
        <div className="space-y-3">
          <div className="border-2 border-emerald-500 rounded-lg p-6 bg-emerald-50/50 dark:bg-emerald-950/20 text-center space-y-2">
            <div className="text-3xl">✅</div>
            <h3 className="font-bold text-emerald-700 dark:text-emerald-400">Firma OTP Verificata</h3>
            <p className="text-sm text-muted-foreground">
              Firmato da: <strong>{form.signer_name}</strong>
            </p>
            <p className="text-sm text-muted-foreground">
              Data/Ora: {form.signed_at ? new Date(form.signed_at).toLocaleString("it-IT") : "—"}
            </p>
          </div>
          <div className="text-center">
            <Button variant="outline" size="sm" onClick={() => {
              setForm(prev => ({ ...prev, otp_verified: false, signed_at: undefined }));
              setOtpSent(false);
              setOtpCode("");
            }}>Rifirma</Button>
          </div>
        </div>
      )}

      {!form.signature_data && !form.otp_verified && (
        <div className="space-y-3">
          <Label className="text-sm font-medium">Modalità di firma</Label>
          <ToggleGroup type="single" value={signatureMode} onValueChange={(v) => v && setSignatureMode(v as "pad" | "remote")} className="justify-start flex-wrap">
            <ToggleGroupItem value="pad" className="gap-1.5"><PenTool className="w-4 h-4" />Grafometrica</ToggleGroupItem>
            <ToggleGroupItem value="remote" className="gap-1.5"><Send className="w-4 h-4" />Firma Remota</ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}

      {!form.otp_verified && signatureMode === "pad" && (
        <>
          {form.signature_data ? (
            <div className="space-y-3">
              <div className="border rounded-lg p-4 bg-muted/30">
                <img src={form.signature_data} alt="Firma" className="max-h-[150px] mx-auto" />
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Firmato da: {form.signer_name} — {form.signed_at ? new Date(form.signed_at).toLocaleString("it-IT") : ""}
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

      {!form.otp_verified && signatureMode === "remote" && !form.signature_data && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2"><Send className="w-4 h-4 text-primary" />Firma Remota via Link Email</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Invia al cliente un codice OTP via email per la firma digitale del preventivo.
            </p>
            <div className="space-y-3">
              <div>
                <Label className="text-sm">Email del firmatario</Label>
                <Input value={otpEmail || form.client_email || ""} onChange={e => setOtpEmail(e.target.value)} placeholder="email@esempio.it" className="mt-1" />
              </div>
              {!otpSent ? (
                <Button onClick={handleSendOtp} disabled={otpSending} className="w-full">
                  {otpSending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />}
                  Invia Codice OTP
                </Button>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-emerald-600 font-medium">✅ Codice OTP inviato a {otpEmail}</p>
                  <div>
                    <Label className="text-sm">Codice OTP (6 cifre)</Label>
                    <Input value={otpCode} onChange={e => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" maxLength={6} className="mt-1 text-center text-2xl tracking-[0.5em] font-mono" />
                  </div>
                  <Button onClick={handleVerifyOtp} disabled={otpVerifying || otpCode.length !== 6} className="w-full">
                    {otpVerifying ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
                    Verifica e Firma
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => { setOtpSent(false); setOtpCode(""); }} className="w-full text-xs">Rinvia codice</Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );

  const renderStep7 = () => {
    const filledLines = lines.filter(l => l.description);
    const sedeOp = [form.sede_operativa_via, form.sede_operativa_nr, form.sede_operativa_cap, form.sede_operativa_citta, form.sede_operativa_prov].filter(Boolean).join(", ");
    return (
      <div className="space-y-4">
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="font-semibold text-sm">Cliente</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <p><span className="text-muted-foreground">Ragione Sociale:</span> {form.client_name}</p>
            {form.client_email && <p><span className="text-muted-foreground">Email:</span> {form.client_email}</p>}
            {form.cellulare && <p><span className="text-muted-foreground">Cellulare:</span> {form.cellulare}</p>}
          </div>
        </div>

        {filledLines.length > 0 && (
          <div className="rounded-lg border p-4 space-y-2">
            <h3 className="font-semibold text-sm">Beni ({filledLines.length})</h3>
            {filledLines.map((l, i) => (
              <div key={i} className="flex flex-col sm:flex-row sm:justify-between text-sm border-b last:border-0 pb-1 gap-0.5">
                <span className="truncate">{l.description} x{l.quantita}</span>
                <span className="font-medium text-muted-foreground sm:text-foreground shrink-0">€ {l.totale.toFixed(2)} — {l.nr_rate} rate {({ M: "mensili", T: "trimestrali", S: "semestrali", A: "annuali" } as any)[l.frequenza_fatturazione]}</span>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-lg border p-4 space-y-1 text-sm">
          <h3 className="font-semibold text-sm">Copie {form.contatore_unico ? "(Contatore unico)" : "(Per bene)"}</h3>
          {form.contatore_unico ? (
            <>
              <p><span className="text-muted-foreground">B/N Incluse:</span> {form.copie_bw_incluse} — <span className="text-muted-foreground">Colore:</span> {form.copie_colore_incluse}</p>
              <p><span className="text-muted-foreground">Eccedenza B/N:</span> € {form.eccedenza_bw} — <span className="text-muted-foreground">Colore:</span> € {form.eccedenza_colore}</p>
            </>
          ) : (
            noleggioLines.map((l, i) => (
              <div key={i} className="border-b last:border-0 pb-1 pt-1">
                <p className="font-medium text-xs">{l.description}</p>
                <p><span className="text-muted-foreground">B/N:</span> {l.copie_bw_incluse || 0} — <span className="text-muted-foreground">Colore:</span> {l.copie_colore_incluse || 0}</p>
              </div>
            ))
          )}
        </div>

        <div className="rounded-lg border p-4 space-y-1 text-sm">
          <h3 className="font-semibold text-sm">Condizioni</h3>
          <p><span className="text-muted-foreground">Durata:</span> {form.duration_months} mesi</p>
          <p><span className="text-muted-foreground">SLA:</span> {form.sla}</p>
          <p><span className="text-muted-foreground">Validità:</span> {form.valid_days} giorni</p>
          {form.notes && <p><span className="text-muted-foreground">Note:</span> {form.notes}</p>}
        </div>

        {/* Per-line services in riepilogo */}
        {lines.filter(l => l.description).map((l, idx) => {
          const lineSvcs = getServicesForLine(idx);
          if (!lineSvcs.length) return null;
          return (
            <div key={`svc-${idx}`} className="rounded-lg border p-4 space-y-1 text-sm">
              <h3 className="font-semibold text-sm">Servizi — {l.description}</h3>
              {lineSvcs.map(svc => {
                const isOn = getLineServiceValue(idx, svc.id);
                const gift = isServiceGift(idx, svc.id);
                return (
                  <p key={svc.id} className="text-xs flex items-start gap-1">
                    <span className={isOn ? "text-green-600" : "text-muted-foreground"}>{isOn ? "✓" : "✗"}</span>
                    <span>{svc.name}{gift && <span className="ml-1 text-[10px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-1 rounded font-medium">OMAGGIO</span>}</span>
                  </p>
                );
              })}
            </div>
          );
        })}

        {/* Firma */}
        <div className="rounded-lg border p-4 space-y-1 text-sm">
          <h3 className="font-semibold text-sm">Firma</h3>
          <p><span className="text-muted-foreground">Firma:</span> {form.signature_data ? `✅ Firmato da ${form.signer_name}` : form.otp_verified ? `✅ Firma OTP da ${form.signer_name}` : "⏳ Non firmato"}</p>
          {form.luogo_firma && <p><span className="text-muted-foreground">Luogo:</span> {form.luogo_firma}</p>}
          {form.signed_at && <p><span className="text-muted-foreground">Data/Ora:</span> {new Date(form.signed_at).toLocaleString("it-IT")}</p>}
        </div>

        {/* Totale */}
        <div className="rounded-lg bg-primary/5 border border-primary/20 p-4 text-center">
          <p className="text-sm text-muted-foreground">Canone Totale</p>
          <p className="text-3xl font-bold text-primary">€ {totalCanone.toFixed(2)}</p>
          {totaleCanoneMensile !== totalCanone && <p className="text-sm text-muted-foreground">≈ € {totaleCanoneMensile.toFixed(2)}/mese</p>}
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-4">
          <Button variant="outline" onClick={() => handleSave()} disabled={saving}>
            <Save className="w-4 h-4 mr-2" />Salva Bozza
          </Button>
          <Button variant="outline" onClick={handleGeneratePDF}>
            <FileDown className="w-4 h-4 mr-2" />Scarica PDF
          </Button>
          <Button variant="outline" onClick={() => { setEmailRecipients(form.client_email || ""); setShowEmailDialog(true); }}>
            <Mail className="w-4 h-4 mr-2" />Invia via Email
          </Button>
          <Button onClick={() => { handleSave(); }} className="gap-2" disabled={saving}>
            <Check className="w-4 h-4" />Concludi Preventivo
          </Button>
        </div>

        {/* Azioni avanzate */}
        {quoteId && (
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button variant="ghost" size="sm" onClick={handleConvertToCommission} className="text-xs">
              <ClipboardList className="w-4 h-4 mr-1" />Converti in Commissione
            </Button>
            <Button variant="ghost" size="sm" onClick={handleConvertToContract} className="text-xs">
              <FileText className="w-4 h-4 mr-1" />Converti in Contratto
            </Button>
          </div>
        )}

        {/* Email Dialog */}
        <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Mail className="w-5 h-5" />Invia Preventivo via Email</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div>
                <Label>Destinatari (separati da virgola)</Label>
                <Textarea rows={2} value={emailRecipients} onChange={e => setEmailRecipients(e.target.value)} placeholder="email@esempio.it, altro@esempio.it" className="mt-1" />
              </div>
              <p className="text-xs text-muted-foreground">Il PDF del preventivo verrà allegato all'email.</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowEmailDialog(false)}>Annulla</Button>
              <Button onClick={handleSendEmail}><Mail className="w-4 h-4 mr-2" />Invia</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  };

  const stepContent: Record<number, () => JSX.Element> = { 1: renderStep1, 2: renderStep2, 3: renderStep3, 4: renderStep4, 5: renderStep5_GDPR, 6: renderStep7 };

  // ─── MAIN RENDER ─────────────────────────────────────────

  return (
    <>
      <UnsavedChangesDialog open={showNavGuard} onStay={cancelNavLeave} onLeave={confirmNavLeave} />
      <div className="space-y-4 max-w-4xl mx-auto pb-8 overflow-x-hidden">
        {/* Header */}
        <div className="bg-primary text-primary-foreground rounded-xl p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight">{currentCompany?.name || "Azienda"}</h1>
              <p className="text-sm opacity-80 mt-1">Preventivo Noleggio</p>
            </div>
            <div className="text-right">
              <p className="text-base font-bold">PREVENTIVO NOLEGGIO</p>
              {quoteId && <p className="text-sm opacity-80 mt-0.5">ID: {quoteId.slice(0, 8)}...</p>}
              {saving && <p className="text-sm opacity-70 flex items-center justify-end gap-1 mt-1"><Loader2 className="w-3.5 h-3.5 animate-spin" />Salvataggio...</p>}
              {!saving && !isDirty && quoteId && <p className="text-sm opacity-70 mt-1">✓ Salvato</p>}
            </div>
          </div>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
          {WIZARD_STEPS.map((step) => {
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
              <Button variant="ghost" size="sm" onClick={() => navigate("/preventivi/noleggio")}><ArrowLeft className="w-4 h-4 mr-1" />Esci</Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => handleSave()} disabled={saving}>
              <Save className="w-4 h-4 mr-1" />Bozza
            </Button>
            {currentStep === 7 && (
              <>
                <Button variant="outline" size="sm" onClick={handleGeneratePDF}>
                  <FileDown className="w-4 h-4 mr-1" />PDF
                </Button>
                <Button variant="outline" size="sm" onClick={handlePrint}>
                  <Printer className="w-4 h-4 mr-1" />Stampa
                </Button>
                <Button variant="outline" size="sm" onClick={() => { setEmailRecipients(form.client_email || ""); setShowEmailDialog(true); }}>
                  <Mail className="w-4 h-4 mr-1" />Email
                </Button>
              </>
            )}
            {currentStep < 7 && (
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
              <div className="md:col-span-2"><Label>Ragione Sociale *</Label><Input value={leadForm.company_name} onChange={e => setLeadForm(prev => ({ ...prev, company_name: e.target.value }))} /></div>
              <div><Label>Referente</Label><Input value={leadForm.referente} onChange={e => setLeadForm(prev => ({ ...prev, referente: e.target.value }))} /></div>
              <div><Label>Telefono</Label><Input value={leadForm.phone} onChange={e => setLeadForm(prev => ({ ...prev, phone: e.target.value }))} /></div>
              <div><Label>Email</Label><Input type="email" value={leadForm.email} onChange={e => setLeadForm(prev => ({ ...prev, email: e.target.value }))} /></div>
              <div><Label>PEC</Label><Input value={leadForm.pec} onChange={e => setLeadForm(prev => ({ ...prev, pec: e.target.value }))} /></div>
              <div><Label>P.IVA</Label><Input maxLength={11} value={leadForm.vat_number} onChange={e => setLeadForm(prev => ({ ...prev, vat_number: e.target.value }))} /></div>
              <div><Label>Codice Fiscale</Label><Input value={leadForm.fiscal_code} onChange={e => setLeadForm(prev => ({ ...prev, fiscal_code: e.target.value }))} /></div>
              <div><Label>Codice SDI</Label><Input value={leadForm.sdi} onChange={e => setLeadForm(prev => ({ ...prev, sdi: e.target.value }))} /></div>
              <div className="md:col-span-2"><Separator /></div>
              <div className="md:col-span-2"><Label>Indirizzo</Label><Input value={leadForm.address} onChange={e => setLeadForm(prev => ({ ...prev, address: e.target.value }))} /></div>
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
      </div>
    </>
  );
}
