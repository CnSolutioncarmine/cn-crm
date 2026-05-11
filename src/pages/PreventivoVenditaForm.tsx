import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SignaturePad } from "@/components/signature/SignaturePad";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuthContext } from "@/contexts/AuthContext";
import { useProducts, type Product } from "@/hooks/useProducts";
import { useDebounce } from "@/hooks/use-debounce";
import { useEmployees } from "@/hooks/useEmployees";
import { useSalesReferrers } from "@/hooks/useSalesReferrers";
import { useQuery } from "@tanstack/react-query";
import { parseAddressComponents } from "@/lib/parseAddressComponents";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import ModelSpecsDisplay from "@/components/preventivi/ModelSpecsDisplay";
import { generatePreventivoPdf, printPreventivoPdf, type PreventivoData } from "@/lib/preventivoPdfGenerator";
import { useQuoteIncludedServices, useSalesQuoteServices, useSaveSalesQuoteServices, filterServicesByDeviceType, isServiceDefaultForDeviceType } from "@/hooks/useQuoteIncludedServices";
import { Switch } from "@/components/ui/switch";
import {
  Save, ArrowLeft, Plus, Trash2, Search, MapPin, Building2, UserPlus, X, Check,
  ChevronDown, ChevronRight, User, Package, FileText, PenTool, ClipboardList,
  Loader2, FileDown, Mail, Send, Printer, Wrench, Droplets, Cog, Truck, Shield, Monitor
} from "lucide-react";

// ─── CONSTANTS ─────────────────────────────────────────────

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

function buildDefaultNoteVendita(): string {
  return `Condizioni generali di vendita

1. Oggetto
La presente proposta riguarda la vendita dei beni hardware descritti nella sezione "Beni in vendita". I prodotti vengono consegnati nuovi, completi di garanzia del produttore ove prevista.

2. Consegna e installazione
La consegna e l'installazione verranno effettuate entro 10 giorni lavorativi dalla data di accettazione, salvo diverse esigenze concordate.

3. Garanzia
I beni sono coperti dalla garanzia del produttore per la durata prevista dalle condizioni del fabbricante.

4. Pagamento
Il pagamento dovrà essere effettuato secondo i termini indicati nella presente proposta.

5. Esclusioni
Sono esclusi dalla vendita: materiali di consumo, assistenza software, interventi di manutenzione ordinaria e straordinaria successivi all'installazione.`;
}

const TIPO_SOGGETTO_OPTIONS = [
  { value: "associazione", label: "Associazione" },
  { value: "libero_professionista", label: "Libero Professionista" },
  { value: "societa", label: "Società" },
  { value: "ditta_individuale", label: "Ditta Individuale" },
];

const WIZARD_STEPS = [
  { id: 1, title: "Cliente", icon: User, description: "Dati anagrafici e sede" },
  { id: 2, title: "Beni", icon: Package, description: "Beni in vendita" },
  { id: 3, title: "Condizioni", icon: FileText, description: "Pagamento e consegna" },
  { id: 4, title: "Note", icon: FileText, description: "Note e GDPR" },
  { id: 5, title: "Riepilogo", icon: ClipboardList, description: "Verifica e salva" },
];

interface QuoteLine {
  description: string;
  importo_rata: number;
  quantita: number;
  totale: number;
  sconto: number;
  garanzia: string;
  notes: string;
  model_id?: string;
  selected_product_name?: string;
  image_url?: string;
  model_description?: string;
  quote_specs_summary?: string;
}

const emptyLine = (): QuoteLine => ({
  description: "",
  importo_rata: 0,
  quantita: 1,
  totale: 0,
  sconto: 0,
  garanzia: "",
  notes: "",
});

interface QuoteForm {
  client_id?: string;
  agent_id?: string;
  referrer_id?: string;
  tipo_soggetto: string;
  ragione_sociale: string;
  partita_iva: string;
  codice_fiscale: string;
  sede_legale_via: string;
  sede_legale_nr: string;
  sede_legale_cap: string;
  sede_legale_citta: string;
  sede_legale_prov: string;
  telefono: string;
  cellulare: string;
  email: string;
  pec: string;
  codice_univoco: string;
  referente: string;
  iban: string;
  sede_operativa_via: string;
  sede_operativa_nr: string;
  sede_operativa_cap: string;
  sede_operativa_citta: string;
  sede_operativa_prov: string;
  presente_camerale: boolean;
  // Condizioni vendita
  note_installazione: string;
  termini_pagamento: string;
  validita_offerta: string;
  acconto: number;
  condizioni_consegna: string;
  riferimento_ordine: string;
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
  document_hash?: string;
  otp_verified?: boolean;
  otp_email?: string;
  // Meta
  notes: string;
  status: string;
  quote_number?: string;
}

const defaultForm = (): QuoteForm => ({
  tipo_soggetto: "",
  ragione_sociale: "",
  partita_iva: "",
  codice_fiscale: "",
  sede_legale_via: "",
  sede_legale_nr: "",
  sede_legale_cap: "",
  sede_legale_citta: "",
  sede_legale_prov: "",
  telefono: "",
  cellulare: "",
  email: "",
  pec: "",
  codice_univoco: "",
  referente: "",
  iban: "",
  sede_operativa_via: "",
  sede_operativa_nr: "",
  sede_operativa_cap: "",
  sede_operativa_citta: "",
  sede_operativa_prov: "",
  presente_camerale: false,
  note_installazione: buildDefaultNoteVendita(),
  termini_pagamento: "",
  validita_offerta: "",
  acconto: 0,
  condizioni_consegna: "",
  riferimento_ordine: "",
  gdpr_consenso: null,
  gdpr_codice_fiscale: "",
  signer_name: "",
  luogo_firma: `Napoli, ${new Date().toLocaleDateString("it-IT")}`,
  notes: "",
  status: "bozza",
});

export default function PreventivoVenditaForm() {
  const navigate = useNavigate();
  const { id } = useParams();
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
  const [validationErrors, setValidationErrors] = useState<{ lines: Record<number, string[]>; general: string[] }>({ lines: {}, general: [] });
  const hasLineError = (lineIndex: number, field: string) => validationErrors.lines[lineIndex]?.includes(field);
  const errCls = "ring-2 ring-yellow-400 bg-yellow-50 dark:bg-yellow-900/20";

  // OTP Signature state
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);

  // Services
  const { data: availableServices } = useQuoteIncludedServices("vendita");
  const { data: savedQuoteServices } = useSalesQuoteServices(quoteId || null);
  const saveQuoteServices = useSaveSalesQuoteServices();
  const [lineServices, setLineServices] = useState<Record<number, Record<string, boolean>>>({});
  const [lineServiceGifts, setLineServiceGifts] = useState<Record<number, Set<string>>>({});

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
      const map: Record<number, Record<string, boolean>> = {};
      lines.forEach((_, idx) => {
        const defaults: Record<string, boolean> = {};
        const model = machineModels.find(m => m.id === lines[idx]?.model_id);
        const deviceType = (model as any)?.device_type;
        availableServices.forEach(svc => { defaults[svc.id] = isServiceDefaultForDeviceType(svc, deviceType); });
        map[idx] = defaults;
      });
      setLineServices(map);
    }
  }, [availableServices, savedQuoteServices]);

  const getLineServiceValue = (lineIndex: number, serviceId: string, fallbackDefault?: boolean) => {
    if (lineServices[lineIndex]?.[serviceId] !== undefined) return lineServices[lineIndex][serviceId];
    if (fallbackDefault !== undefined) return fallbackDefault;
    const model = machineModels.find(m => m.id === lines[lineIndex]?.model_id);
    const svc = availableServices?.find(s => s.id === serviceId);
    return svc ? isServiceDefaultForDeviceType(svc, (model as any)?.device_type) : false;
  };
  const setLineServiceValue = (lineIndex: number, serviceId: string, value: boolean) => {
    setLineServices(prev => ({ ...prev, [lineIndex]: { ...prev[lineIndex], [serviceId]: value } }));
    setIsDirty(true);
  };
  const getServicesForLine = (lineIndex: number) => {
    if (!availableServices) return [];
    const model = machineModels.find(m => m.id === lines[lineIndex]?.model_id);
    return filterServicesByDeviceType(availableServices, (model as any)?.device_type);
  };
  const buildServicePayload = () => {
    if (!availableServices) return [];
    const payload: { service_id: string; included: boolean; line_index: number }[] = [];
    lines.forEach((_, idx) => {
      const lineAvailable = getServicesForLine(idx);
      lineAvailable.forEach(svc => {
        payload.push({ service_id: svc.id, included: getLineServiceValue(idx, svc.id), line_index: idx });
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
      return (model as any)?.device_type || null;
    }
    return null;
  }, [lines, machineModels]);

  const handleSendOtp = async () => {
    if (!otpEmail.trim()) {
      toast({ title: "Inserisci l'email del firmatario", variant: "destructive" });
      return;
    }
    setOtpSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-commission-otp", {
        body: { commission_id: quoteId || "new", email: otpEmail.trim(), ragione_sociale: form.ragione_sociale || "", commission_number: form.quote_number || "" },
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
      let savedId = quoteId;
      if (!savedId) {
        await handleSave();
        savedId = quoteId;
      }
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
      const docHash = data?.document_hash || "";
      setForm(prev => ({
        ...prev,
        otp_verified: true,
        otp_email: otpEmail.trim(),
        document_hash: docHash,
        signed_at: signedAt,
        ip_address: clientIp,
        device_info: deviceInfo,
        signer_name: prev.signer_name || prev.referente || prev.ragione_sociale,
        status: "firmata" as any,
      }));
      toast({ title: "✅ Firma OTP verificata con successo!" });
    } catch (e: any) {
      toast({ title: "Errore verifica OTP", description: e.message, variant: "destructive" });
    } finally {
      setOtpVerifying(false);
    }
  };

  const SERVICE_ICON_MAP: Record<string, React.ElementType> = {
    wrench: Wrench, toner: Droplets, parts: Cog, truck: Truck, shield: Shield, monitor: Monitor,
  };

  const { showDialog: showNavGuard, confirmLeave: confirmNavLeave, cancelLeave: cancelNavLeave } = useNavigationGuard(isDirty);
  const [gdprOpen, setGdprOpen] = useState(false);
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
  }, [currentCompanyId, isCommerciale, employee?.id]);

  // Load existing quote
  useEffect(() => {
    if (!id) { setTimeout(() => { isLoadingRef.current = false; }, 500); return; }
    const loadQuote = async () => {
      const { data: quote } = await supabase.from("sales_quotes").select("*").eq("id", id).single();
      if (!quote) { setTimeout(() => { isLoadingRef.current = false; }, 500); return; }

      setForm(prev => ({
        ...prev,
        client_id: quote.client_id || undefined,
        ragione_sociale: quote.client_name || "",
        email: quote.client_email || "",
        telefono: quote.client_phone || "",
        note_installazione: (quote as any).note_installazione || prev.note_installazione,
        notes: quote.notes || "",
        status: quote.status || "bozza",
        quote_number: quote.quote_number,
      }));

      // Load items
      const { data: items } = await supabase.from("sales_quote_items").select("*").eq("quote_id", id).order("created_at");
      if (items && items.length > 0) {
        setLines(items.map((item: any) => ({
          description: `${item.brand || ""} ${item.model || ""}`.trim(),
          importo_rata: Number(item.list_price) || 0,
          quantita: item.quantity || 1,
          sconto: Number(item.discount_percentage) || 0,
          totale: Number(item.final_price) || 0,
          garanzia: item.warranty_months ? `${item.warranty_months} mesi` : "",
          notes: item.notes || "",
          model_id: item.model_id || undefined,
          selected_product_name: undefined,
        })));
      }

      // Load client info
      if (quote.client_id) {
        const { data: client } = await supabase.from("clients")
          .select("id, company_name, vat_number, fiscal_code, pec, sdi, phone, phone2, email, legal_address, client_locations(id, location_name, location_type, address, city, province, postal_code, phone, phone2, is_primary, is_billing_address, is_shipping_address), client_contacts(id, first_name, last_name, email, phone, mobile, is_primary, role)")
          .eq("id", quote.client_id).single();
        if (client) {
          setSelectedClient(client);
          const contact = client.client_contacts?.find((c: any) => c.is_primary) || client.client_contacts?.[0];
          setForm(prev => ({
            ...prev,
            partita_iva: client.vat_number || "",
            codice_fiscale: client.fiscal_code || "",
            pec: client.pec || "",
            codice_univoco: client.sdi || "",
            cellulare: contact?.mobile || client.phone2 || "",
            referente: contact ? `${contact.first_name || ""} ${contact.last_name || ""}`.trim() : "",
          }));
        }
      }

      setTimeout(() => { isLoadingRef.current = false; }, 1000);
    };
    loadQuote();
  }, [id]);

  // Mark loading complete for new quotes
  useEffect(() => {
    if (!id) setTimeout(() => { isLoadingRef.current = false; }, 500);
  }, [id]);

  const clearAutosaveTimer = useCallback(() => {
    if (autosaveTimerRef.current) { clearTimeout(autosaveTimerRef.current); autosaveTimerRef.current = null; }
  }, []);

  const updateField = useCallback((key: string, value: any) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  }, []);

  // Autosave (only on first creation)
  useEffect(() => {
    if (quoteId) return;
    if (!isDirty || isLoadingRef.current || saving) return;
    if (!form.ragione_sociale?.trim()) return;
    if (!currentCompanyId) return;

    clearAutosaveTimer();
    autosaveTimerRef.current = setTimeout(async () => {
      try {
        setSaving(true);
        const mainLine = lines[0];
        const user = (await supabase.auth.getUser()).data.user;
        const { data, error } = await supabase.from("sales_quotes").insert({
          company_id: currentCompanyId,
          quote_number: `PV-TEMP-${Date.now()}`,
          client_id: form.client_id || null,
          client_name: form.ragione_sociale,
          client_email: form.email || null,
          client_phone: form.telefono || null,
          client_address: [form.sede_legale_via, form.sede_legale_cap, form.sede_legale_citta].filter(Boolean).join(", ") || null,
          brand: mainLine?.description?.split(" ")[0] || "N/D",
          model: mainLine?.description || "N/D",
          machine_type: "colore" as any,
          machine_condition: "nuovo" as any,
          list_price: lines.reduce((s, l) => s + (l.importo_rata * l.quantita), 0),
          final_price: lines.reduce((s, l) => s + l.totale, 0),
          notes: form.notes || null,
          status: "bozza" as any,
        }).select().single();

        if (!error && data) {
          setQuoteId(data.id);
          window.history.replaceState(null, '', `/preventivi/vendita/${data.id}`);

          const savableLines = lines.filter(l => l.description);
          if (savableLines.length > 0) {
            await supabase.from("sales_quote_items").insert(
              savableLines.map(l => ({
                quote_id: data.id,
                product_category: "stampante" as any,
                model: l.description,
                model_id: l.model_id || null,
                quantity: l.quantita,
                list_price: l.importo_rata,
                discount_percentage: l.sconto,
                final_price: l.totale,
                warranty_months: parseInt(l.garanzia) || null,
                notes: l.notes || null,
              }))
            );
          }
        }
        setIsDirty(false);
      } catch (e: any) {
        console.error("[autosave]", e?.message);
      } finally {
        setSaving(false);
      }
    }, 2000);

    return clearAutosaveTimer;
  }, [isDirty, form, lines, quoteId, currentCompanyId, saving, clearAutosaveTimer]);

  // ─── Client Logic ─────────────────────────────────────────

  const filteredClients = useMemo(() => {
    if (!clientSearch.trim()) return clients.slice(0, 20);
    const q = clientSearch.toLowerCase();
    return clients.filter(c =>
      c.company_name?.toLowerCase().includes(q) ||
      c.vat_number?.toLowerCase().includes(q) ||
      c.legal_address?.toLowerCase().includes(q)
    ).slice(0, 15);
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

  const handleClientSelect = (client: any, locationId?: string) => {
    setSelectedClient(client);
    setShowClientDropdown(false);
    setClientSearch("");

    const locations = client.client_locations || [];
    const contacts = client.client_contacts || [];
    const legalLoc = locations.find((l: any) => l.location_type?.toUpperCase() === 'AMMINISTRATIVA')
      || locations.find((l: any) => l.is_billing_address) || locations.find((l: any) => l.is_primary) || locations[0];
    const operativaLoc = locationId
      ? locations.find((l: any) => l.id === locationId)
      : locations.find((l: any) => l.location_type?.toUpperCase() === 'SEDE DIVERSA')
        || locations.find((l: any) => l.location_type?.toUpperCase()?.includes('OPERATIV'))
        || legalLoc;
    const primaryContact = contacts.find((c: any) => c.is_primary) || contacts[0];
    const legal = resolveAddress(legalLoc, client.legal_address);
    const operativa = resolveAddress(operativaLoc, client.installation_address);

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
      sede_operativa_via: operativa.via,
      sede_operativa_nr: operativa.nr,
      sede_operativa_citta: operativa.citta,
      sede_operativa_prov: operativa.provincia,
      sede_operativa_cap: operativa.cap,
    }));
    setIsDirty(true);
  };

  const handleClearClient = () => {
    setSelectedClient(null);
    setForm(prev => ({
      ...prev, client_id: undefined, ragione_sociale: "", sede_legale_via: "", sede_legale_nr: "", sede_legale_cap: "", sede_legale_citta: "", sede_legale_prov: "", telefono: "", cellulare: "",
      email: "", pec: "", codice_fiscale: "", codice_univoco: "", sede_operativa_via: "", sede_operativa_nr: "",
      sede_operativa_citta: "", sede_operativa_prov: "", sede_operativa_cap: "", partita_iva: "", referente: "",
    }));
    setIsDirty(true);
  };

  const handleCreateLead = async () => {
    if (!leadForm.company_name.trim()) { toast({ title: "Inserisci la ragione sociale", variant: "destructive" }); return; }
    setCreatingLead(true);
    try {
      const fullAddress = leadForm.address ? `${leadForm.address}, ${leadForm.postal_code} ${leadForm.city} (${leadForm.province})`.trim() : null;
      const { data, error } = await supabase.from("clients").insert({
        company_name: leadForm.company_name, email: leadForm.email || null, phone: leadForm.phone || null,
        legal_address: fullAddress, installation_address: fullAddress, vat_number: leadForm.vat_number || null,
        fiscal_code: leadForm.fiscal_code || null, pec: leadForm.pec || null, sdi: leadForm.sdi || null,
        company_id: currentCompanyId, status: "lead" as any,
      }).select("id, company_name, legal_address, installation_address, phone, phone2, email, pec, fiscal_code, vat_number, sdi, status, client_locations(*), client_contacts(*)").single();
      if (error) throw error;
      setClients(prev => [data, ...prev]);
      handleClientSelect(data);
      setShowLeadDialog(false);
      setLeadForm({ company_name: "", email: "", phone: "", address: "", city: "", province: "", postal_code: "", vat_number: "", fiscal_code: "", pec: "", sdi: "", referente: "" });
      toast({ title: "Lead creato e selezionato" });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setCreatingLead(false);
    }
  };

  // ─── Lines Logic ─────────────────────────────────────────

  const updateLine = (index: number, field: string, value: any) => {
    setLines(prev => {
      const updated = [...prev];
      (updated[index] as any)[field] = value;
      if (field === "importo_rata" || field === "quantita" || field === "sconto") {
        const line = updated[index];
        const sconto = field === "sconto" ? (value || 0) : (line.sconto || 0);
        const prezzo = field === "importo_rata" ? value : line.importo_rata;
        const qty = field === "quantita" ? value : line.quantita;
        updated[index].totale = prezzo * qty * (1 - sconto / 100);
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
    setIsDirty(true);
  };

  const handleProductSelect = (product: Product, index: number) => {
    const desc = [product.brand, product.model].filter(Boolean).join(" ") || product.name;
    const price = product.recommended_sale_price || product.recommended_rental_fee || 0;
    setLines(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], description: desc, importo_rata: price, totale: price * updated[index].quantita * (1 - (updated[index].sconto || 0) / 100), selected_product_name: desc, image_url: product.image_url || undefined };
      return updated;
    });
    setIsDirty(true);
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
        if (v === "" || /^[0-9]*[,.]?[0-9]*$/.test(v)) {
          setRawNumericValue(v);
          const normalized = v.replace(",", ".");
          if (normalized === "" || normalized === ".") { onChange(0); return; }
          const parsed = step ? parseFloat(normalized) : parseInt(normalized, 10);
          if (!isNaN(parsed)) onChange(parsed);
        }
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

  // ─── Signature ─────────────────────────────────────────

  const handleSignature = async (signatureData: string) => {
    let clientIp = "";
    try { const res = await fetch("https://api.ipify.org?format=json"); clientIp = (await res.json()).ip || ""; } catch { }
    setForm(prev => ({
      ...prev,
      signature_data: signatureData,
      signed_at: new Date().toISOString(),
      signer_name: prev.signer_name || prev.referente || prev.ragione_sociale || "",
      device_info: navigator.userAgent,
      ip_address: clientIp,
    }));
    setIsDirty(true);
    toast({ title: "Firma acquisita con successo" });
  };

  // ─── PDF / Print ──────────────────────────────────

  const buildPreventivoData = (): PreventivoData => ({
    mode: 'vendita',
    ragione_sociale: form.ragione_sociale,
    partita_iva: form.partita_iva,
    codice_fiscale: form.codice_fiscale,
    sede_legale: [form.sede_legale_via, form.sede_legale_nr, form.sede_legale_cap, form.sede_legale_citta, form.sede_legale_prov].filter(Boolean).join(', '),
    telefono: form.telefono,
    cellulare: form.cellulare,
    email: form.email,
    pec: form.pec,
    codice_univoco: form.codice_univoco,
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
    termini_pagamento: form.termini_pagamento,
    validita_offerta: form.validita_offerta,
    acconto: form.acconto,
    condizioni_consegna: form.condizioni_consegna,
    riferimento_ordine: form.riferimento_ordine,
    notes: form.notes,
    note_installazione: form.note_installazione,
    gdpr_consenso: form.gdpr_consenso,
    gdpr_codice_fiscale: form.gdpr_codice_fiscale,
    signature_data: form.signature_data,
    signer_name: form.signer_name,
    signed_at: form.signed_at,
    luogo_firma: form.luogo_firma,
    device_info: form.device_info,
    ip_address: form.ip_address,
    otp_verified: form.otp_verified,
    quote_number: form.quote_number,
    status: form.status,
    created_at: new Date().toISOString(),
    company_logo_url: currentCompany?.logo_url,
  });

  const handleGeneratePDF = async () => {
    await generatePreventivoPdf(buildPreventivoData());
    toast({ title: "PDF generato con successo" });
  };

  const handlePrint = async () => {
    await printPreventivoPdf(buildPreventivoData());
  };

  // ─── Save ─────────────────────────────────────────

  const handleSave = async (newStatus?: string) => {
    clearAutosaveTimer();
    setSaving(true);
    try {
      const mainLine = lines[0];
      const totalPrice = lines.reduce((s, l) => s + l.totale, 0);
      const quotePayload: any = {
        client_id: form.client_id || null,
        client_name: form.ragione_sociale,
        client_email: form.email || null,
        client_phone: form.telefono || null,
        client_address: [form.sede_legale_via, form.sede_legale_cap, form.sede_legale_citta].filter(Boolean).join(", ") || null,
        brand: mainLine?.description?.split(" ")[0] || "N/D",
        model: mainLine?.description || "N/D",
        list_price: lines.reduce((s, l) => s + (l.importo_rata * l.quantita), 0),
        final_price: totalPrice,
        notes: form.notes || null,
        status: (newStatus || form.status || "bozza") as any,
      };

      if (quoteId) {
        await supabase.from("sales_quotes").update(quotePayload).eq("id", quoteId);
        // Replace items
        await supabase.from("sales_quote_items").delete().eq("quote_id", quoteId);
        const savableLines = lines.filter(l => l.description);
        if (savableLines.length > 0) {
          await supabase.from("sales_quote_items").insert(
            savableLines.map(l => ({
              quote_id: quoteId,
              product_category: "stampante" as any,
              model: l.description,
              model_id: l.model_id || null,
              quantity: l.quantita,
              list_price: l.importo_rata,
              discount_percentage: l.sconto,
              final_price: l.totale,
              warranty_months: parseInt(l.garanzia) || null,
              notes: l.notes || null,
            }))
          );
        }
      } else {
        const user = (await supabase.auth.getUser()).data.user;
        const { data, error } = await supabase.from("sales_quotes").insert({
          ...quotePayload,
          company_id: currentCompanyId,
          quote_number: `PV-${Date.now()}`,
          machine_type: "colore" as any,
          machine_condition: "nuovo" as any,
        }).select().single();
        if (error) throw error;
        if (data) setQuoteId(data.id);
      }

      // Save services
      const effectiveId = quoteId || undefined;
      if (effectiveId) {
        await saveQuoteServices.mutateAsync({ quoteId: effectiveId, services: buildServicePayload() });
      }

      setIsDirty(false);
      navigate("/preventivi/vendita");
    } catch (e: any) {
      toast({ title: "Errore salvataggio", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ─── Navigation ─────────────────────────────────────────

  const canGoNext = () => {
    switch (currentStep) {
      case 1: return !!form.ragione_sociale?.trim();
      case 2: return lines.some(l => l.description?.trim());
      default: return true;
    }
  };

  const getStepValidationMessage = () => {
    switch (currentStep) {
      case 1: return "Seleziona o inserisci un cliente prima di continuare";
      case 2: return "Aggiungi almeno un bene con descrizione";
      default: return "";
    }
  };

  const goNext = () => {
    if (currentStep >= 5) return;
    if (!canGoNext()) { toast({ title: getStepValidationMessage(), variant: "destructive" }); return; }
    setCurrentStep(prev => prev + 1);
  };
  const goBack = () => { if (currentStep > 1) setCurrentStep(prev => prev - 1); };

  const totalCanone = useMemo(() => lines.reduce((sum, l) => sum + (l.totale || 0), 0), [lines]);

  // ─── Product Search Component ─────────────────────────────────────────

  const ProductSearchField = ({ index }: { index: number }) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 200);

    const filtered = useMemo(() => {
      if (!products) return [];
      if (!debouncedSearch.trim()) return products.filter(p => p.is_active).slice(0, 20);
      const q = debouncedSearch.toLowerCase();
      return products.filter(p => p.is_active && (
        p.name?.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q) || p.model?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q)
      )).slice(0, 20);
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
                      <div className="w-10 h-10 rounded bg-muted flex items-center justify-center shrink-0 mt-0.5"><Package className="w-4 h-4 text-muted-foreground" /></div>
                    )}
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-medium text-sm truncate">{p.brand} {p.model || p.name}</span>
                      <span className="text-xs text-muted-foreground">{p.sku && `SKU: ${p.sku} · `}{p.recommended_sale_price ? `€${p.recommended_sale_price.toFixed(2)}` : ''}</span>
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

  // ─── RENDER STEPS ─────────────────────────────────────────

  const renderStep1 = () => (
    <div className="space-y-4">
      {/* Tipo Soggetto */}
      <div>
        <Label className="text-sm font-medium mb-2 block">Tipo Soggetto</Label>
        <div className="flex flex-wrap gap-2">
          {TIPO_SOGGETTO_OPTIONS.map(opt => (
            <label key={opt.value} className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-md border cursor-pointer transition-colors text-sm",
              form.tipo_soggetto === opt.value ? "border-primary bg-primary/10 text-primary font-medium" : "border-border hover:border-primary/50"
            )}>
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
        <Select value={form.agent_id || ""} onValueChange={(v) => updateField("agent_id", v)}>
          <SelectTrigger><SelectValue placeholder="Seleziona agente..." /></SelectTrigger>
          <SelectContent>
            {commercialAgents.map((emp) => (
              <SelectItem key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Referrer select */}
      <div>
        <Label>Segnalatore</Label>
        <Select value={form.referrer_id || ""} onValueChange={(v) => updateField("referrer_id", v === "none" ? "" : v)}>
          <SelectTrigger><SelectValue placeholder="Nessun segnalatore" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Nessun segnalatore</SelectItem>
            {(referrers || []).map((r) => (
              <SelectItem key={r.id} value={r.id}>{r.first_name} {r.last_name}{r.company_name ? ` (${r.company_name})` : ''} — {r.commission_percent}%</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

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
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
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
        <div className="md:col-span-2"><Label>Ragione Sociale *</Label><Input value={form.ragione_sociale || ""} onChange={e => updateField("ragione_sociale", e.target.value)} placeholder="Nome azienda o cliente" /></div>
        <div><Label>Email</Label><Input type="email" value={form.email || ""} onChange={e => updateField("email", e.target.value)} placeholder="email@esempio.it" /></div>
        <div><Label>Cellulare</Label><Input value={form.cellulare || ""} onChange={e => updateField("cellulare", e.target.value)} placeholder="+39 333 1234567" /></div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Aggiungi i beni in vendita</p>
        <Button variant="outline" size="sm" onClick={addLine} disabled={lines.length >= 10}>
          <Plus className="w-4 h-4 mr-1" /> Aggiungi riga
        </Button>
      </div>
      {lines.map((line, index) => {
        const selectedModel = machineModels.find(m => m.id === line.model_id);
        return (
          <Card key={index} className="overflow-hidden border-2 shadow-sm">
            <div className="flex items-center justify-between px-4 py-2.5 bg-muted/50 border-b-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-primary-foreground bg-primary rounded-full w-6 h-6 flex items-center justify-center">{index + 1}</span>
                <Badge variant="secondary" className="text-xs">Vendita</Badge>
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
              {/* Model selector */}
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
                              <CommandItem key={m.id} onSelect={() => { updateLine(index, "model_id", m.id); updateLine(index, "description", m.label); updateLine(index, "image_url", m.image_url || undefined); updateLine(index, "model_description", m.quote_description || undefined); updateLine(index, "quote_specs_summary", m.quote_specs_summary || undefined); }}>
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

              <div>
                <Label className="text-sm font-semibold">Descrizione</Label>
                <Input value={line.description} onChange={e => { updateLine(index, "description", e.target.value); if (validationErrors.lines[index]) setValidationErrors(prev => ({ ...prev, lines: { ...prev.lines, [index]: prev.lines[index]?.filter(f => f !== "description") } })); }} placeholder="Es. Kyocera TASKalfa 3554ci" className={cn("mt-1", hasLineError(index, "description") && errCls)} />
              </div>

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
                <Textarea rows={2} value={line.notes || ""} onChange={e => updateLine(index, "notes", e.target.value)} placeholder="Note specifiche per questo bene..." className="text-xs leading-relaxed mt-1" />
              </div>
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

      {/* Riepilogo */}
      <div className="border rounded-lg p-4 bg-muted/30 space-y-2">
        <div className="flex items-center gap-3 mb-3">
          <Package className="w-5 h-5 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">{lines.length} {lines.length === 1 ? 'bene' : 'beni'} inseriti</span>
        </div>
        <div className="bg-background rounded-md p-3 border">
          <p className="text-xs text-muted-foreground">Totale Vendita</p>
          <p className="text-lg font-bold">€ {totalCanone.toFixed(2)}</p>
        </div>
      </div>
    </div>
  );

  // Email dialog state
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailRecipients, setEmailRecipients] = useState("");

  const handleSendEmail = () => {
    const emails = emailRecipients.split(",").map(e => e.trim()).filter(Boolean);
    if (emails.length === 0) { toast({ title: "Inserisci almeno un destinatario", variant: "destructive" }); return; }
    toast({ title: `Email inviata a ${emails.length} destinatari` });
    setShowEmailDialog(false);
    setEmailRecipients("");
  };

  const handleConvertToCommission = () => {
    if (!quoteId) { toast({ title: "Salva prima il preventivo", variant: "destructive" }); return; }
    navigate(`/commissioni/nuova?from_quote=${quoteId}&quote_type=vendita`);
  };

  const handleConvertToContract = () => {
    if (!quoteId) { toast({ title: "Salva prima il preventivo", variant: "destructive" }); return; }
    navigate(`/contratti/nuovo?from_quote=${quoteId}`);
  };

  const renderStep3 = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label>Termini di Pagamento</Label>
          <Select value={form.termini_pagamento || ""} onValueChange={v => updateField("termini_pagamento", v)}>
            <SelectTrigger><SelectValue placeholder="Seleziona termini di pagamento..." /></SelectTrigger>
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
        </div>
        <div>
          <Label>Validità Offerta</Label>
          <Input type="date" value={form.validita_offerta || ""} onChange={e => updateField("validita_offerta", e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label>Acconto / Caparra €</Label>
          <Input type="number" step="0.01" min="0" value={form.acconto || ""} onChange={e => updateField("acconto", parseFloat(e.target.value) || 0)} placeholder="0.00" />
        </div>
        <div>
          <Label>Riferimento Ordine Cliente</Label>
          <Input value={form.riferimento_ordine || ""} onChange={e => updateField("riferimento_ordine", e.target.value)} placeholder="Es. PO-2026-001" />
        </div>
      </div>
      <div>
        <Label>Condizioni di Consegna</Label>
        <Textarea rows={3} value={form.condizioni_consegna || ""} onChange={e => updateField("condizioni_consegna", e.target.value)} placeholder="Es. Consegna e installazione entro 10 giorni lavorativi..." className="text-xs leading-relaxed" />
      </div>
      <Separator />
      <div>
        <Label>Condizioni generali di Vendita</Label>
        <p className="text-xs text-muted-foreground mb-1">Queste condizioni verranno incluse nel PDF</p>
        <Textarea rows={8} value={form.note_installazione || ""} onChange={e => updateField("note_installazione", e.target.value)} className="text-xs leading-relaxed" />
      </div>
    </div>
  );

  const renderStep4_Notes = () => (
    <div className="space-y-4">
      <div>
        <Label className="font-semibold">Note Preventivo</Label>
        <Textarea rows={4} value={form.notes || ""} onChange={e => updateField("notes", e.target.value)} placeholder="Note aggiuntive per il preventivo..." />
      </div>

      <Separator />

      {/* GDPR */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">Consenso GDPR</h3>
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
          <p className="text-sm font-medium">Il/La sottoscritto/a, presa visione dell'informativa di cui sopra, esprime il proprio consenso al trattamento dei dati personali:</p>
          <RadioGroup value={form.gdpr_consenso === true ? "si" : form.gdpr_consenso === false ? "no" : ""} onValueChange={v => updateField("gdpr_consenso", v === "si" ? true : v === "no" ? false : null)} className="flex gap-6">
            <div className="flex items-center gap-2"><RadioGroupItem value="si" id="gdpr-si" /><Label htmlFor="gdpr-si" className="font-semibold text-sm cursor-pointer">ACCONSENTE</Label></div>
            <div className="flex items-center gap-2"><RadioGroupItem value="no" id="gdpr-no" /><Label htmlFor="gdpr-no" className="font-semibold text-sm cursor-pointer">NON ACCONSENTE</Label></div>
          </RadioGroup>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><Label>Codice Fiscale (per GDPR)</Label><Input value={form.gdpr_codice_fiscale || ""} onChange={e => updateField("gdpr_codice_fiscale", e.target.value)} /></div>
        </div>
      </div>
    </div>
  );

  const renderStep5_Riepilogo = () => {
    const filledLines = lines.filter(l => l.description);
    const imponibile = filledLines.reduce((sum, l) => sum + l.totale, 0);
    const iva = imponibile * 0.22;
    const totale = imponibile + iva;
    const acconto = form.acconto || 0;

    return (
      <div className="space-y-4">
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="font-semibold text-sm">Cliente</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <p><span className="text-muted-foreground">Ragione Sociale:</span> {form.ragione_sociale}</p>
            {form.email && <p><span className="text-muted-foreground">Email:</span> {form.email}</p>}
            {form.cellulare && <p><span className="text-muted-foreground">Cellulare:</span> {form.cellulare}</p>}
          </div>
        </div>

        {filledLines.length > 0 && (
          <div className="rounded-lg border p-4 space-y-2">
            <h3 className="font-semibold text-sm">Beni ({filledLines.length})</h3>
            {filledLines.map((l, i) => (
              <div key={i} className="text-sm border-b last:border-0 pb-1 gap-0.5">
                <div className="flex flex-col sm:flex-row sm:justify-between">
                  <span className="truncate">{l.description} x{l.quantita}</span>
                  <span className="font-medium text-muted-foreground sm:text-foreground shrink-0">
                    € {l.totale.toFixed(2)}{l.sconto ? ` (sconto ${l.sconto}%)` : ""}
                  </span>
                </div>
                {l.garanzia && <p className="text-xs text-muted-foreground mt-0.5">🛡️ Garanzia: {l.garanzia}</p>}
                {l.notes && <p className="text-xs text-muted-foreground mt-0.5">📝 {l.notes}</p>}
              </div>
            ))}
          </div>
        )}

        {/* Riepilogo Economico */}
        {filledLines.length > 0 && (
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
        )}

        {/* Dettagli vendita */}
        {(form.termini_pagamento || form.validita_offerta || form.condizioni_consegna || form.riferimento_ordine) && (
          <div className="rounded-lg border p-4 space-y-1 text-sm">
            <h3 className="font-semibold text-sm">Dettagli Vendita</h3>
            {form.termini_pagamento && <p><span className="text-muted-foreground">Termini Pagamento:</span> {({ a_vista: "A vista", "30gg": "30 giorni", "60gg": "60 giorni", "90gg": "90 giorni", "30_60gg": "30/60 giorni", "30_60_90gg": "30/60/90 giorni", personalizzato: "Personalizzato" } as any)[form.termini_pagamento] || form.termini_pagamento}</p>}
            {form.validita_offerta && <p><span className="text-muted-foreground">Validità Offerta:</span> {new Date(form.validita_offerta).toLocaleDateString("it-IT")}</p>}
            {form.condizioni_consegna && <p><span className="text-muted-foreground">Condizioni Consegna:</span> {form.condizioni_consegna}</p>}
            {form.riferimento_ordine && <p><span className="text-muted-foreground">Rif. Ordine Cliente:</span> {form.riferimento_ordine}</p>}
          </div>
        )}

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

        {/* GDPR & Firma */}
        <div className="rounded-lg border p-4 space-y-1 text-sm">
          <h3 className="font-semibold text-sm">GDPR & Firma</h3>
          <p><span className="text-muted-foreground">Consenso:</span> {form.gdpr_consenso === true ? "✅ Acconsente" : form.gdpr_consenso === false ? "❌ Non acconsente" : "⏳ Non espresso"}</p>
          <p><span className="text-muted-foreground">Firma:</span> {form.signature_data ? `✅ Firmato da ${form.signer_name}` : form.otp_verified ? `✅ Firma OTP da ${form.signer_name}` : "⏳ Non firmato"}</p>
          {form.luogo_firma && <p><span className="text-muted-foreground">Luogo:</span> {form.luogo_firma}</p>}
          {form.signed_at && <p><span className="text-muted-foreground">Data/Ora:</span> {new Date(form.signed_at).toLocaleString("it-IT")}</p>}
        </div>

        {/* Firma */}
        <Separator />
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
                <CardTitle className="text-sm flex items-center gap-2"><Send className="w-4 h-4 text-primary" />Firma Remota via Link Email</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Invia al cliente un codice OTP via email per la firma digitale del preventivo.
                </p>
                <div className="space-y-3">
                  <div>
                    <Label className="text-sm">Email del firmatario</Label>
                    <Input value={otpEmail || form.email || ""} onChange={e => setOtpEmail(e.target.value)} placeholder="email@esempio.it" className="mt-1" />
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

        {/* Azioni */}
        <div className="flex flex-wrap justify-center gap-3 pt-4">
          <Button variant="outline" onClick={() => handleSave()} disabled={saving}>
            <Save className="w-4 h-4 mr-2" />Salva Bozza
          </Button>
          <Button variant="outline" onClick={handleGeneratePDF}>
            <FileDown className="w-4 h-4 mr-2" />Scarica PDF
          </Button>
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="w-4 h-4 mr-2" />Stampa
          </Button>
          <Button variant="outline" onClick={() => { setEmailRecipients(form.email || ""); setShowEmailDialog(true); }}>
            <Mail className="w-4 h-4 mr-2" />Invia via Email
          </Button>
          <Button onClick={() => handleSave()} className="gap-2" disabled={saving}>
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

  const stepContent: Record<number, () => JSX.Element> = {
    1: renderStep1,
    2: renderStep2,
    3: renderStep3,
    4: renderStep4_Notes,
    5: renderStep5_Riepilogo,
  };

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
              <p className="text-sm opacity-80 mt-1">Preventivo Vendita</p>
            </div>
            <div className="text-right">
              <p className="text-base font-bold">PREVENTIVO VENDITA</p>
              {form.quote_number && <p className="text-sm opacity-80 mt-0.5">{form.quote_number}</p>}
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
              <Button variant="ghost" size="sm" onClick={() => navigate("/preventivi/vendita")}><ArrowLeft className="w-4 h-4 mr-1" />Esci</Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => handleSave()} disabled={saving}>
              <Save className="w-4 h-4 mr-1" />Bozza
            </Button>
            {currentStep === 5 && (
              <>
                <Button variant="outline" size="sm" onClick={handleGeneratePDF}>
                  <FileDown className="w-4 h-4 mr-1" />PDF
                </Button>
                <Button variant="outline" size="sm" onClick={handlePrint}>
                  <Printer className="w-4 h-4 mr-1" />Stampa
                </Button>
                <Button variant="outline" size="sm" onClick={() => { setEmailRecipients(form.email || ""); setShowEmailDialog(true); }}>
                  <Mail className="w-4 h-4 mr-1" />Email
                </Button>
              </>
            )}
            {currentStep < 5 && (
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
