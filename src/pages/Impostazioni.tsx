import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkSchedules, useUpdateWorkSchedule, WorkSchedule } from "@/hooks/useWorkSchedules";
import { useAppSettingsObject, useBulkUpdateAppSettings } from "@/hooks/useAppSettings";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useUpdateCompany } from "@/hooks/useCompanies";
import { useAuthContext } from "@/contexts/AuthContext";
import { UserManagementTab } from "@/components/settings/UserManagementTab";
import { SecurityTab, ResidenceTab, ContactsTab } from "@/components/settings/PersonalSettingsTabs";
import { AutoBillingCard } from "@/components/settings/AutoBillingCard";
import { MPSSettingsTab } from "@/components/settings/MPSSettingsTab";
import { FinancingBanksTab } from "@/components/settings/FinancingBanksTab";
import { 
  Clock, 
  Save, 
  Loader2,
  Building2,
  Calendar,
  Settings2,
  MapPin,
  Key,
  Truck,
  Palette,
  Users,
  Printer,
  Wrench,
  Radio,
  Landmark,
  Download,
  Activity,
  Phone,
  RefreshCw,
} from "lucide-react";
import { FileText, Database } from "lucide-react";
import { ToshibaPMKitManager } from "@/components/contratti/settings/ToshibaPMKitManager";
import { ToshibaModelKitMapping } from "@/components/contratti/settings/ToshibaModelKitMapping";
import { TicketResponseTemplateManager } from "@/components/ticket/TicketResponseTemplateManager";
import { AssistancePackageTemplates } from "@/components/settings/AssistancePackageTemplates";
import { InstallAppTab } from "@/components/settings/InstallAppTab";

import { AuditLogTab } from "@/components/settings/AuditLogTab";
import { CompaniesTab } from "@/components/settings/CompaniesTab";
import { PdfTemplateSettings } from "@/components/settings/pdf-templates";
import { toast } from "sonner";
import { ErpSyncTab } from "@/components/settings/ErpSyncTab";
import QuoteServicesSettings from "@/components/preventivi/QuoteServicesSettings";

const days = [
  { key: "monday", label: "Lunedì" },
  { key: "tuesday", label: "Martedì" },
  { key: "wednesday", label: "Mercoledì" },
  { key: "thursday", label: "Giovedì" },
  { key: "friday", label: "Venerdì" },
  { key: "saturday", label: "Sabato" },
  { key: "sunday", label: "Domenica" },
] as const;

type DayKey = typeof days[number]['key'];

export default function Impostazioni() {
  const { data: schedules, isLoading } = useWorkSchedules();
  const updateSchedule = useUpdateWorkSchedule();
  const { settings: appSettings, isLoading: isLoadingSettings } = useAppSettingsObject();
  const updateAppSettings = useBulkUpdateAppSettings();
  const { currentCompany, loading: isLoadingCompany, refreshCompanies } = useCompanyContext();
  const updateCompany = useUpdateCompany();
  const { isAdmin } = useAuthContext();
  
  const [editedSchedule, setEditedSchedule] = useState<Partial<WorkSchedule> | null>(null);
  
  // Stato per le impostazioni aziendali (da company)
  const [companyName, setCompanyName] = useState("");
  const [companyVat, setCompanyVat] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyCity, setCompanyCity] = useState("");
  const [companyPostalCode, setCompanyPostalCode] = useState("");
  const [companyProvince, setCompanyProvince] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [companyPec, setCompanyPec] = useState("");
  const [companySdi, setCompanySdi] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [companyLogoUrl, setCompanyLogoUrl] = useState("");
  const [companyFaviconUrl, setCompanyFaviconUrl] = useState("");
  const [companyPrimaryColor, setCompanyPrimaryColor] = useState("");
  const [companySecondaryColor, setCompanySecondaryColor] = useState("");
  
  // Stato per AI assistant
  const [aiAssistantName, setAiAssistantName] = useState("");
  
  // Stato per dati bancari (per bonifici)
  const [bankName, setBankName] = useState("");
  const [bankIban, setBankIban] = useState("");
  const [bankBic, setBankBic] = useState("");
  const [bankBeneficiary, setBankBeneficiary] = useState("");
  
  // Stato per sede logistica (da company)
  const [sedeIndirizzo, setSedeIndirizzo] = useState("");
  const [sedeLat, setSedeLat] = useState("");
  const [sedeLon, setSedeLon] = useState("");
  
  // Stato per impostazioni globali (app_settings)
  const [mapboxToken, setMapboxToken] = useState("");
  const [openAiApiKey, setOpenAiApiKey] = useState("");
  const [settingsInitialized, setSettingsInitialized] = useState(false);
  const [companyInitialized, setCompanyInitialized] = useState(false);
  const [isSavingCompany, setIsSavingCompany] = useState(false);

  const defaultSchedule = schedules?.find(s => s.is_default) || schedules?.[0];

  useEffect(() => {
    if (defaultSchedule && !editedSchedule) {
      setEditedSchedule(defaultSchedule);
    }
  }, [defaultSchedule]);

  // Carica le impostazioni app globali
  useEffect(() => {
    if (appSettings && Object.keys(appSettings).length > 0 && !settingsInitialized) {
      setMapboxToken(appSettings.mapbox_token || "");
      setOpenAiApiKey(appSettings.openai_api_key || "");
      setSettingsInitialized(true);
    }
  }, [appSettings, settingsInitialized]);

  // Carica i dati dell'azienda corrente
  useEffect(() => {
    if (currentCompany && !companyInitialized) {
      setCompanyName(currentCompany.name || "");
      setCompanyVat(currentCompany.vat_number || "");
      setCompanyAddress(currentCompany.address || "");
      setCompanyCity(currentCompany.city || "");
      setCompanyPostalCode(currentCompany.postal_code || "");
      setCompanyProvince(currentCompany.province || "");
      setCompanyEmail(currentCompany.email || "");
      setCompanyPhone(currentCompany.phone || "");
      setCompanyPec(currentCompany.pec || "");
      setCompanySdi(currentCompany.sdi || "");
      setCompanyWebsite(currentCompany.website || "");
      setCompanyLogoUrl(currentCompany.logo_url || "");
      setCompanyFaviconUrl(currentCompany.favicon_url || "");
      setCompanyPrimaryColor(currentCompany.primary_color || "");
      setCompanySecondaryColor(currentCompany.secondary_color || "");
      setSedeIndirizzo(currentCompany.sede_logistica_address || "");
      setSedeLat(currentCompany.sede_logistica_lat?.toString() || "");
      setSedeLon(currentCompany.sede_logistica_lon?.toString() || "");
      setAiAssistantName(currentCompany.ai_assistant_name || "Sara");
      // Bank details
      setBankName(currentCompany.bank_name || "");
      setBankIban(currentCompany.bank_iban || "");
      setBankBic(currentCompany.bank_bic || "");
      setBankBeneficiary(currentCompany.bank_beneficiary || "");
      setCompanyInitialized(true);
    }
  }, [currentCompany, companyInitialized]);

  // Reset quando cambia azienda
  useEffect(() => {
    setCompanyInitialized(false);
  }, [currentCompany?.id]);

  const handleTimeChange = (day: DayKey, field: 'start' | 'end' | 'break_start' | 'break_end', value: string) => {
    if (!editedSchedule) return;
    setEditedSchedule({
      ...editedSchedule,
      [`${day}_${field}`]: value || null,
    });
  };

  const handleDayToggle = (day: DayKey, enabled: boolean) => {
    if (!editedSchedule) return;
    setEditedSchedule({
      ...editedSchedule,
      [`${day}_enabled`]: enabled,
    });
  };

  const handleSave = async () => {
    if (!editedSchedule?.id) return;
    await updateSchedule.mutateAsync(editedSchedule as WorkSchedule);
  };

  const getTimeValue = (day: DayKey, field: 'start' | 'end' | 'break_start' | 'break_end'): string => {
    const key = `${day}_${field}` as keyof WorkSchedule;
    const value = editedSchedule?.[key];
    if (typeof value === 'string') {
      return value.substring(0, 5);
    }
    return '';
  };

  const isDayEnabled = (day: DayKey): boolean => {
    const key = `${day}_enabled` as keyof WorkSchedule;
    return editedSchedule?.[key] === true;
  };

  // Geocodifica indirizzo sede logistica
  const geocodeSedeLogistica = async () => {
    if (!mapboxToken || !sedeIndirizzo) {
      toast.error("Inserisci il token Mapbox e l'indirizzo");
      return;
    }

    try {
      const query = encodeURIComponent(`${sedeIndirizzo}, Italy`);
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${mapboxToken}&country=IT&limit=1`
      );
      const data = await response.json();
      if (data.features && data.features.length > 0) {
        const [lon, lat] = data.features[0].center;
        setSedeLat(lat.toString());
        setSedeLon(lon.toString());
        toast.success("Coordinate trovate!");
      } else {
        toast.error("Indirizzo non trovato");
      }
    } catch {
      toast.error("Errore nella geocodifica");
    }
  };

  // Salva impostazioni globali (solo mapbox token)
  const handleSaveMapboxToken = async () => {
    await updateAppSettings.mutateAsync([
      { key: "mapbox_token", value: mapboxToken },
    ]);
  };

  // Salva dati aziendali
  const handleSaveCompany = async () => {
    if (!currentCompany?.id) {
      toast.error("Nessuna azienda selezionata");
      return;
    }

    setIsSavingCompany(true);
    try {
      await updateCompany.mutateAsync({
        id: currentCompany.id,
        name: companyName,
        vat_number: companyVat || null,
        address: companyAddress || null,
        city: companyCity || null,
        postal_code: companyPostalCode || null,
        province: companyProvince || null,
        email: companyEmail || null,
        phone: companyPhone || null,
        pec: companyPec || null,
        sdi: companySdi || null,
        website: companyWebsite || null,
        logo_url: companyLogoUrl || null,
        favicon_url: companyFaviconUrl || null,
        primary_color: companyPrimaryColor || null,
        secondary_color: companySecondaryColor || null,
        ai_assistant_name: aiAssistantName || "Sara",
        // Bank details
        bank_name: bankName || null,
        bank_iban: bankIban || null,
        bank_bic: bankBic || null,
        bank_beneficiary: bankBeneficiary || null,
      });
      await refreshCompanies();
    } catch {
      // Error handled by hook
    } finally {
      setIsSavingCompany(false);
    }
  };

  // Salva sede logistica
  const handleSaveSedeLogistica = async () => {
    if (!currentCompany?.id) {
      toast.error("Nessuna azienda selezionata");
      return;
    }

    setIsSavingCompany(true);
    try {
      await updateCompany.mutateAsync({
        id: currentCompany.id,
        sede_logistica_address: sedeIndirizzo || null,
        sede_logistica_lat: sedeLat ? parseFloat(sedeLat) : null,
        sede_logistica_lon: sedeLon ? parseFloat(sedeLon) : null,
      });
      await refreshCompanies();
    } catch {
      // Error handled by hook
    } finally {
      setIsSavingCompany(false);
    }
  };

  if (isLoading || isLoadingSettings || isLoadingCompany) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!currentCompany) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-muted-foreground">Seleziona un'azienda per accedere alle impostazioni</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 max-w-4xl">
      <Tabs defaultValue={isAdmin ? "azienda" : "sicurezza"} className="w-full">
        <TabsList className="w-full overflow-x-auto flex flex-nowrap max-w-4xl hide-scrollbar">
          {/* Personal tabs - visible to everyone */}
          <TabsTrigger value="sicurezza" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
            <Key className="w-3 h-3 md:w-4 md:h-4" />
            <span>Sicurezza</span>
          </TabsTrigger>
          <TabsTrigger value="residenza" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
            <MapPin className="w-3 h-3 md:w-4 md:h-4" />
            <span>Residenza</span>
          </TabsTrigger>
          <TabsTrigger value="contatti" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
            <Phone className="w-3 h-3 md:w-4 md:h-4" />
            <span>Contatti</span>
          </TabsTrigger>
          <TabsTrigger value="cache" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
            <RefreshCw className="w-3 h-3 md:w-4 md:h-4" />
            <span>Cache</span>
          </TabsTrigger>

          {/* Admin-only tabs */}
          {isAdmin && (
            <>
              <TabsTrigger value="azienda" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Building2 className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Azienda</span>
                <span className="sm:hidden">Azienda</span>
              </TabsTrigger>
              <TabsTrigger value="banche" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Landmark className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Banche</span>
                <span className="sm:hidden">Banche</span>
              </TabsTrigger>
              <TabsTrigger value="spedizioni" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Truck className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Spedizioni</span>
                <span className="sm:hidden">Sped.</span>
              </TabsTrigger>
              <TabsTrigger value="branding" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Palette className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Branding</span>
                <span className="sm:hidden">Brand</span>
              </TabsTrigger>
              <TabsTrigger value="toshiba" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Printer className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">PM-KIT</span>
                <span className="sm:hidden">PM-KIT</span>
              </TabsTrigger>
              <TabsTrigger value="mps" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Radio className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">MPS</span>
                <span className="sm:hidden">MPS</span>
              </TabsTrigger>
              <TabsTrigger value="ticket" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Wrench className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Ticket</span>
                <span className="sm:hidden">Ticket</span>
              </TabsTrigger>
              <TabsTrigger value="orari" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Clock className="w-3 h-3 md:w-4 md:h-4" />
                Orari
              </TabsTrigger>
              <TabsTrigger value="utenti" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Users className="w-3 h-3 md:w-4 md:h-4" />
                Utenti
              </TabsTrigger>
              <TabsTrigger value="sistema" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Settings2 className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Sistema</span>
                <span className="sm:hidden">Sist.</span>
              </TabsTrigger>
              <TabsTrigger value="pdf-templates" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <FileText className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Template PDF</span>
                <span className="sm:hidden">PDF</span>
              </TabsTrigger>
              <TabsTrigger value="install" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Download className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">App</span>
                <span className="sm:hidden">App</span>
              </TabsTrigger>
              <TabsTrigger value="audit" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Activity className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Attività</span>
                <span className="sm:hidden">Log</span>
              </TabsTrigger>
              <TabsTrigger value="companies" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Building2 className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Aziende</span>
                <span className="sm:hidden">Aziende</span>
              </TabsTrigger>
              <TabsTrigger value="erp-sync" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <Database className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">ERP Sync</span>
                <span className="sm:hidden">ERP</span>
              </TabsTrigger>
              <TabsTrigger value="preventivi" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm whitespace-nowrap">
                <FileText className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Preventivi</span>
                <span className="sm:hidden">Prev.</span>
              </TabsTrigger>
            </>
          )}
        </TabsList>

        {/* Personal tabs content */}
        <SecurityTab />
        <ResidenceTab />
        <ContactsTab />

        {/* Cache tab */}
        <TabsContent value="cache" className="mt-6">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RefreshCw className="w-5 h-5" />
                Cache e Aggiornamenti
              </CardTitle>
              <CardDescription>Svuota la cache per vedere subito le ultime modifiche</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    if ('caches' in window) {
                      const keys = await caches.keys();
                      await Promise.all(keys.map(k => caches.delete(k)));
                    }
                    if ('serviceWorker' in navigator) {
                      const regs = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(regs.map(r => r.unregister()));
                    }
                    window.location.reload();
                  } catch {
                    window.location.reload();
                  }
                }}
                className="w-full"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Svuota Cache e Ricarica
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="azienda" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                Dati Aziendali - {currentCompany.name}
              </CardTitle>
              <CardDescription>
                Modifica le informazioni della tua azienda
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 md:space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm">Ragione Sociale</Label>
                  <Input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm">Partita IVA</Label>
                  <Input
                    value={companyVat}
                    onChange={(e) => setCompanyVat(e.target.value)}
                    placeholder="IT00000000000"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label>Indirizzo</Label>
                  <Input
                    value={companyAddress}
                    onChange={(e) => setCompanyAddress(e.target.value)}
                    placeholder="Via Roma 1"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <Label className="text-sm">Città</Label>
                  <Input
                    value={companyCity}
                    onChange={(e) => setCompanyCity(e.target.value)}
                    placeholder="Milano"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm">CAP</Label>
                  <Input
                    value={companyPostalCode}
                    onChange={(e) => setCompanyPostalCode(e.target.value)}
                    placeholder="20100"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm">Provincia</Label>
                  <Input
                    value={companyProvince}
                    onChange={(e) => setCompanyProvince(e.target.value)}
                    placeholder="MI"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm">Email</Label>
                  <Input
                    value={companyEmail}
                    onChange={(e) => setCompanyEmail(e.target.value)}
                    placeholder="info@azienda.it"
                    className="mt-1"
                    type="email"
                  />
                </div>
                <div>
                  <Label className="text-sm">Telefono</Label>
                  <Input
                    value={companyPhone}
                    onChange={(e) => setCompanyPhone(e.target.value)}
                    placeholder="+39 02 0000000"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm">PEC</Label>
                  <Input
                    value={companyPec}
                    onChange={(e) => setCompanyPec(e.target.value)}
                    placeholder="azienda@pec.it"
                    className="mt-1"
                    type="email"
                  />
                </div>
                <div>
                  <Label className="text-sm">Codice SDI</Label>
                  <Input
                    value={companySdi}
                    onChange={(e) => setCompanySdi(e.target.value)}
                    placeholder="XXXXXXX"
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label>Sito Web</Label>
                <Input
                  value={companyWebsite}
                  onChange={(e) => setCompanyWebsite(e.target.value)}
                  placeholder="https://www.azienda.it"
                  className="mt-1"
                  type="url"
                />
              </div>

              {/* Sezione Assistente AI */}
              <div className="border-t pt-4 mt-4">
                <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                  <Settings2 className="w-4 h-4" />
                  Assistente AI
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm">Nome Assistente</Label>
                    <Input
                      value={aiAssistantName}
                      onChange={(e) => setAiAssistantName(e.target.value)}
                      placeholder="Sara"
                      className="mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Questo nome verrà usato nelle chat AI con i clienti
                    </p>
                  </div>
                </div>
              </div>

              {/* Sezione Dati Bancari */}
              <div className="border-t pt-4 mt-4">
                <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                  <Landmark className="w-4 h-4" />
                  Dati Bancari per Bonifici
                </h4>
                <p className="text-xs text-muted-foreground mb-4">
                  Questi dati verranno usati per i preventivi e le richieste di pagamento via bonifico
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm">Nome Banca</Label>
                    <Input
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="es. Intesa Sanpaolo"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-sm">Beneficiario</Label>
                    <Input
                      value={bankBeneficiary}
                      onChange={(e) => setBankBeneficiary(e.target.value)}
                      placeholder="Ragione sociale o nome"
                      className="mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Se vuoto, verrà usata la ragione sociale
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 mt-4">
                  <div>
                    <Label className="text-sm">IBAN</Label>
                    <Input
                      value={bankIban}
                      onChange={(e) => setBankIban(e.target.value.toUpperCase())}
                      placeholder="IT60X0542811101000000123456"
                      className="mt-1 font-mono"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <Label className="text-sm">BIC/SWIFT</Label>
                    <Input
                      value={bankBic}
                      onChange={(e) => setBankBic(e.target.value.toUpperCase())}
                      placeholder="BCITITMM"
                      className="mt-1 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveCompany} disabled={isSavingCompany}>
                  {isSavingCompany ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Salva Dati Aziendali
                </Button>
              </div>
            </CardContent>
          </Card>

          <AutoBillingCard companyId={currentCompany?.id ?? null} />
        </TabsContent>

        {/* Tab Banche Finanziatrici */}
        <TabsContent value="banche" className="mt-6">
          <FinancingBanksTab />
        </TabsContent>

        {/* Tab Spedizioni */}
        <TabsContent value="spedizioni" className="mt-6 space-y-6">
          {/* Mapbox Token */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="w-5 h-5" />
                Token Mapbox
              </CardTitle>
              <CardDescription>
                Configura il token pubblico per le mappe. Ottienilo su{" "}
                <a href="https://mapbox.com" target="_blank" rel="noopener" className="text-primary underline">
                  mapbox.com
                </a>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="mapbox-token">Mapbox Public Token</Label>
                <Input
                  id="mapbox-token"
                  value={mapboxToken}
                  onChange={(e) => setMapboxToken(e.target.value)}
                  placeholder="pk.eyJ1Ijoi..."
                  type="password"
                />
              </div>
              <div className="flex justify-end">
                <Button onClick={handleSaveMapboxToken} disabled={updateAppSettings.isPending}>
                  {updateAppSettings.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Salva Token
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Sede Logistica */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="w-5 h-5" />
                Sede Logistica
              </CardTitle>
              <CardDescription>
                Configura l'indirizzo del magazzino/sede da cui partono le consegne
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Indirizzo Completo</Label>
                <Input
                  value={sedeIndirizzo}
                  onChange={(e) => setSedeIndirizzo(e.target.value)}
                  placeholder="Via Roma 1, 20100 Milano MI"
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4 p-3 md:p-4 bg-muted rounded-lg">
                <div>
                  <Label className="text-muted-foreground text-xs md:text-sm">Latitudine</Label>
                  <Input
                    value={sedeLat}
                    onChange={(e) => setSedeLat(e.target.value)}
                    placeholder="45.4642"
                    className="mt-1 text-sm"
                    readOnly
                  />
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs md:text-sm">Longitudine</Label>
                  <Input
                    value={sedeLon}
                    onChange={(e) => setSedeLon(e.target.value)}
                    placeholder="9.1900"
                    className="mt-1 text-sm"
                    readOnly
                  />
                </div>
                <div className="flex items-end col-span-2 md:col-span-1">
                  <Button 
                    variant="secondary" 
                    onClick={geocodeSedeLogistica}
                    disabled={!mapboxToken}
                    className="w-full text-sm"
                    size="sm"
                  >
                    <MapPin className="w-4 h-4 mr-2" />
                    Trova Coordinate
                  </Button>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveSedeLogistica} disabled={isSavingCompany}>
                  {isSavingCompany ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Salva Sede Logistica
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Branding */}
        <TabsContent value="branding" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="w-5 h-5" />
                Branding Aziendale
              </CardTitle>
              <CardDescription>
                Personalizza l'aspetto dell'applicazione per la tua azienda
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm">URL Logo</Label>
                  <Input
                    value={companyLogoUrl}
                    onChange={(e) => setCompanyLogoUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1"
                    type="url"
                  />
                  {companyLogoUrl && (
                    <img src={companyLogoUrl} alt="Logo" className="mt-2 h-12 md:h-16 w-auto object-contain" />
                  )}
                </div>
                <div>
                  <Label className="text-sm">URL Favicon</Label>
                  <Input
                    value={companyFaviconUrl}
                    onChange={(e) => setCompanyFaviconUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1"
                    type="url"
                  />
                  {companyFaviconUrl && (
                    <img src={companyFaviconUrl} alt="Favicon" className="mt-2 h-8 w-8 object-contain" />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm">Colore Primario</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      value={companyPrimaryColor}
                      onChange={(e) => setCompanyPrimaryColor(e.target.value)}
                      placeholder="#3B82F6"
                    />
                    <input
                      type="color"
                      value={companyPrimaryColor || "#3B82F6"}
                      onChange={(e) => setCompanyPrimaryColor(e.target.value)}
                      className="h-10 w-10 rounded border cursor-pointer shrink-0"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-sm">Colore Secondario</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      value={companySecondaryColor}
                      onChange={(e) => setCompanySecondaryColor(e.target.value)}
                      placeholder="#10B981"
                    />
                    <input
                      type="color"
                      value={companySecondaryColor || "#10B981"}
                      onChange={(e) => setCompanySecondaryColor(e.target.value)}
                      className="h-10 w-10 rounded border cursor-pointer shrink-0"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveCompany} disabled={isSavingCompany}>
                  {isSavingCompany ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Salva Branding
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Toshiba PM-KIT */}
        <TabsContent value="toshiba" className="mt-6 space-y-6">
          <Tabs defaultValue="pmkit" className="w-full">
            <TabsList className="grid w-full grid-cols-2 max-w-md">
              <TabsTrigger value="pmkit">Listino PM-KIT</TabsTrigger>
              <TabsTrigger value="mapping">Associazione Modelli</TabsTrigger>
            </TabsList>
            <TabsContent value="pmkit" className="mt-4">
              <ToshibaPMKitManager />
            </TabsContent>
            <TabsContent value="mapping" className="mt-4">
              <ToshibaModelKitMapping />
            </TabsContent>
          </Tabs>
        </TabsContent>

        {/* Tab Orari */}
        <TabsContent value="orari" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Orario di Lavoro Standard
              </CardTitle>
              <CardDescription>
                Configura gli orari di lavoro predefiniti per i dipendenti
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Riepilogo ore */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4 p-3 md:p-4 bg-muted rounded-lg">
                <div>
                  <Label className="text-muted-foreground text-xs md:text-sm">Ore Settimanali</Label>
                  <Input
                    type="number"
                    value={editedSchedule?.weekly_hours || 40}
                    onChange={(e) => setEditedSchedule(prev => prev ? { ...prev, weekly_hours: parseFloat(e.target.value) } : null)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs md:text-sm">Straord. (ore/giorno)</Label>
                  <Input
                    type="number"
                    value={editedSchedule?.overtime_threshold_daily || 8}
                    onChange={(e) => setEditedSchedule(prev => prev ? { ...prev, overtime_threshold_daily: parseFloat(e.target.value) } : null)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs md:text-sm">Straord. (ore/sett.)</Label>
                  <Input
                    type="number"
                    value={editedSchedule?.overtime_threshold_weekly || 40}
                    onChange={(e) => setEditedSchedule(prev => prev ? { ...prev, overtime_threshold_weekly: parseFloat(e.target.value) } : null)}
                    className="mt-1"
                  />
                </div>
              </div>

              {/* Giorni della settimana */}
              <div className="space-y-4">
                {days.map(({ key, label }) => (
                  <div 
                    key={key} 
                    className={`p-4 rounded-lg border ${isDayEnabled(key) ? 'bg-card' : 'bg-muted/50 opacity-60'}`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <Switch
                          checked={isDayEnabled(key)}
                          onCheckedChange={(checked) => handleDayToggle(key, checked)}
                        />
                        <span className="font-medium">{label}</span>
                      </div>
                    </div>
                    
                    {isDayEnabled(key) && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 md:gap-4">
                        <div>
                          <Label className="text-xs text-muted-foreground">Entrata</Label>
                          <Input
                            type="time"
                            value={getTimeValue(key, 'start')}
                            onChange={(e) => handleTimeChange(key, 'start', e.target.value)}
                            className="mt-1 text-sm"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Inizio Pausa</Label>
                          <Input
                            type="time"
                            value={getTimeValue(key, 'break_start')}
                            onChange={(e) => handleTimeChange(key, 'break_start', e.target.value)}
                            className="mt-1 text-sm"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Fine Pausa</Label>
                          <Input
                            type="time"
                            value={getTimeValue(key, 'break_end')}
                            onChange={(e) => handleTimeChange(key, 'break_end', e.target.value)}
                            className="mt-1 text-sm"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Uscita</Label>
                          <Input
                            type="time"
                            value={getTimeValue(key, 'end')}
                            onChange={(e) => handleTimeChange(key, 'end', e.target.value)}
                            className="mt-1 text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSave} disabled={updateSchedule.isPending}>
                  {updateSchedule.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Salva Orari
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Ticket */}
        <TabsContent value="ticket" className="mt-6 space-y-6">
          <TicketResponseTemplateManager />
          <AssistancePackageTemplates />
        </TabsContent>

        {/* Tab Sistema */}
        <TabsContent value="sistema" className="mt-6 space-y-6">
          {/* WhatsApp Business API */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                📱 WhatsApp Business API
              </CardTitle>
              <CardDescription>
                Configura l'integrazione WhatsApp per l'invio di codici OTP per la firma dei contratti
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">Abilita OTP via WhatsApp</p>
                  <p className="text-sm text-muted-foreground">Permetti ai firmatari di ricevere codici OTP via WhatsApp</p>
                </div>
                <Switch 
                  checked={appSettings.whatsapp_enabled === "true"}
                  onCheckedChange={(checked) => {
                    updateAppSettings.mutate([{ key: "whatsapp_enabled", value: checked ? "true" : "false" }]);
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label>Token WhatsApp (Access Token Meta)</Label>
                <Input
                  type="password"
                  value={appSettings.whatsapp_token || ""}
                  onChange={(e) => {
                    // Local state update would go here
                  }}
                  onBlur={(e) => {
                    if (e.target.value !== appSettings.whatsapp_token) {
                      updateAppSettings.mutate([{ key: "whatsapp_token", value: e.target.value }]);
                    }
                  }}
                  placeholder="EAAxxxxxxx..."
                />
              </div>

              <div className="space-y-2">
                <Label>Phone Number ID</Label>
                <Input
                  value={appSettings.whatsapp_phone_number_id || ""}
                  onChange={(e) => {
                    // Local state update would go here
                  }}
                  onBlur={(e) => {
                    if (e.target.value !== appSettings.whatsapp_phone_number_id) {
                      updateAppSettings.mutate([{ key: "whatsapp_phone_number_id", value: e.target.value }]);
                    }
                  }}
                  placeholder="123456789012345"
                />
              </div>

              <div className="p-4 bg-muted rounded-lg text-sm space-y-2">
                <p className="font-medium">ℹ️ Come configurare WhatsApp Business API:</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  <li>Vai su <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">developers.facebook.com</a></li>
                  <li>Crea una nuova app → Scegli "Business"</li>
                  <li>Aggiungi il prodotto "WhatsApp"</li>
                  <li>Copia l'Access Token e il Phone Number ID</li>
                </ol>
                <p className="text-green-600 font-medium mt-2">📖 I primi 1000 messaggi/mese sono GRATIS!</p>
              </div>
            </CardContent>
          </Card>

          {/* OpenAI API */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                🎙️ OpenAI - Trascrizione Vocale (Whisper)
              </CardTitle>
              <CardDescription>
                Configura l'API key OpenAI per la trascrizione automatica delle note vocali dei tecnici
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>API Key OpenAI</Label>
                <Input
                  type="password"
                  value={openAiApiKey}
                  onChange={(e) => {
                    setOpenAiApiKey(e.target.value);
                  }}
                  onBlur={(e) => {
                    if (e.target.value !== appSettings.openai_api_key) {
                      updateAppSettings.mutate([{ key: "openai_api_key", value: e.target.value }]);
                    }
                  }}
                  placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                />
              </div>

              <div className="p-4 bg-muted rounded-lg text-sm space-y-2">
                <p className="font-medium">ℹ️ Come ottenere l'API Key:</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  <li>Vai su <a href="https://platform.openai.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">platform.openai.com</a></li>
                  <li>Crea un account o effettua l'accesso</li>
                  <li>Vai su API Keys</li>
                  <li>Crea e copia la tua API key</li>
                </ol>
                <p className="text-blue-600 font-medium mt-2">🎤 Funzionalità: Trascrizione automatica note vocali tecnici (Whisper)</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="w-5 h-5" />
                Altre Impostazioni Sistema
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">Notifiche Email</p>
                  <p className="text-sm text-muted-foreground">Invia notifiche per approvazioni ferie e spese</p>
                </div>
                <Switch />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">Geolocalizzazione Timbrature</p>
                  <p className="text-sm text-muted-foreground">Richiedi posizione GPS per le timbrature</p>
                </div>
                <Switch defaultChecked />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">Blocco Modifiche Timbrature</p>
                  <p className="text-sm text-muted-foreground">Impedisci ai dipendenti di modificare le timbrature</p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab MPS Monitor */}
        <TabsContent value="mps" className="mt-6">
          <MPSSettingsTab />
        </TabsContent>

        {/* Tab Utenti - Solo per Admin */}
        {isAdmin && (
          <TabsContent value="utenti" className="mt-6">
            <UserManagementTab />
          </TabsContent>
        )}

        {/* Tab Installa App */}
        <TabsContent value="install" className="mt-6">
          <InstallAppTab />
        </TabsContent>

        {/* Tab Registro Attività - Solo per Admin */}
        {isAdmin && (
          <TabsContent value="audit" className="mt-6">
            <AuditLogTab />
          </TabsContent>
        )}

        {/* Tab Gestione Aziende - Solo per Admin */}
        {isAdmin && (
          <TabsContent value="companies" className="mt-6">
          <CompaniesTab />
          </TabsContent>
        )}

        {/* Tab Template PDF */}
        <TabsContent value="pdf-templates" className="mt-6">
          <PdfTemplateSettings />
        </TabsContent>

        {/* Tab ERP Sync - Solo per Admin */}
        {isAdmin && (
          <TabsContent value="erp-sync" className="mt-6">
            <ErpSyncTab />
          </TabsContent>
        )}

        {/* Tab Preventivi - Solo per Admin */}
        {isAdmin && (
          <TabsContent value="preventivi" className="mt-6">
            <QuoteServicesSettings />
          </TabsContent>
        )}

        {/* E-Commerce settings moved to /ecommerce/impostazioni */}
      </Tabs>
    </div>
  );
}