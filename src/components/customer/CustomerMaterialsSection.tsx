import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  Loader2,
  Upload,
  Plus,
  X,
  Palette,
  FileText,
  Globe,
  Building2,
  Image as ImageIcon,
  CheckCircle,
  AlertCircle,
  Trash2,
  ExternalLink,
} from "lucide-react";
import {
  useCustomerWebsiteMaterials,
  useUpdateWebsiteMaterials,
  useUploadMaterialFile,
  BrandColor,
  EmailAddress,
  MediaFile,
  SocialNetworks,
} from "@/hooks/useWebsiteMaterials";

interface CustomerMaterialsSectionProps {
  clientId: string;
}

export function CustomerMaterialsSection({ clientId }: CustomerMaterialsSectionProps) {
  const { data: materials, isLoading } = useCustomerWebsiteMaterials(clientId);
  const updateMaterials = useUpdateWebsiteMaterials();
  const uploadFile = useUploadMaterialFile();

  const [activeProject, setActiveProject] = useState<string | null>(null);
  const [localData, setLocalData] = useState<Record<string, unknown>>({});
  const [newColor, setNewColor] = useState({ name: "", hex: "#000000" });
  const [newEmail, setNewEmail] = useState<{ address: string; type: EmailAddress["type"] }>({ address: "", type: "principale" });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!materials || materials.length === 0) {
    return (
      <div className="text-center py-12">
        <Globe className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium">Nessun progetto web</h3>
        <p className="text-sm text-muted-foreground">
          Non hai progetti sito web attivi in questo momento.
        </p>
      </div>
    );
  }

  const currentMaterial = activeProject
    ? materials.find((m) => m.id === activeProject)
    : materials[0];

  if (!currentMaterial) return null;

  const getLocalValue = <T,>(key: string, defaultValue: T): T => {
    if (localData[key] !== undefined) return localData[key] as T;
    return (currentMaterial as unknown as Record<string, T>)[key] ?? defaultValue;
  };

  const setLocalValue = (key: string, value: unknown) => {
    setLocalData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    const updateData = {
      id: currentMaterial.id,
      projectId: currentMaterial.project_id,
      ...localData,
    };

    await updateMaterials.mutateAsync(updateData);
    setLocalData({});
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    folder: "logo" | "guidelines" | "images" | "videos" | "content" | "marketing",
    field: string,
    isArray: boolean = false
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const result = await uploadFile.mutateAsync({
        file,
        projectId: currentMaterial.project_id,
        folder,
      });

      if (isArray) {
        const existing = getLocalValue<MediaFile[]>(field, []);
        setLocalValue(field, [...existing, result]);
      } else {
        setLocalValue(field, result.url);
      }

      toast.success("File caricato!");
    } catch {
      toast.error("Errore nel caricamento");
    }
  };

  const handleAddColor = () => {
    if (!newColor.name.trim()) return;
    const colors = getLocalValue<BrandColor[]>("brand_colors", []);
    setLocalValue("brand_colors", [...colors, newColor]);
    setNewColor({ name: "", hex: "#000000" });
  };

  const handleRemoveColor = (index: number) => {
    const colors = getLocalValue<BrandColor[]>("brand_colors", []);
    setLocalValue(
      "brand_colors",
      colors.filter((_, i) => i !== index)
    );
  };

  const handleAddEmail = () => {
    if (!newEmail.address.trim()) return;
    const emails = getLocalValue<EmailAddress[]>("email_addresses", []);
    setLocalValue("email_addresses", [...emails, newEmail]);
    setNewEmail({ address: "", type: "principale" });
  };

  const handleRemoveEmail = (index: number) => {
    const emails = getLocalValue<EmailAddress[]>("email_addresses", []);
    setLocalValue(
      "email_addresses",
      emails.filter((_, i) => i !== index)
    );
  };

  const handleRemoveMedia = (field: string, index: number) => {
    const files = getLocalValue<MediaFile[]>(field, []);
    setLocalValue(
      field,
      files.filter((_, i) => i !== index)
    );
  };

  const getSectionStatus = (section: string) => {
    const sections = currentMaterial.completion_sections || {};
    return sections[section] || false;
  };

  const completionPercent = Object.values(currentMaterial.completion_sections || {}).filter(Boolean).length * 20;

  return (
    <div className="space-y-6">
      {/* Project Selector */}
      {materials.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {materials.map((m) => (
            <Button
              key={m.id}
              variant={activeProject === m.id || (!activeProject && m === materials[0]) ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveProject(m.id)}
            >
              {m.website_projects?.project_name || "Progetto"}
            </Button>
          ))}
        </div>
      )}

      {/* Progress Overview */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">{currentMaterial.website_projects?.project_name || "Progetto Web"}</CardTitle>
              <CardDescription>Completa tutte le sezioni per avviare il progetto</CardDescription>
            </div>
            <Badge variant={completionPercent === 100 ? "default" : "secondary"}>
              {completionPercent}% completato
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={completionPercent} className="h-2" />
          <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                {getSectionStatus("branding") ? <CheckCircle className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3" />}
                Branding
              </span>
              <span className="flex items-center gap-1">
                {getSectionStatus("content") ? <CheckCircle className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3" />}
                Contenuti
              </span>
              <span className="flex items-center gap-1">
                {getSectionStatus("technical") ? <CheckCircle className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3" />}
                Tecnico
              </span>
              <span className="flex items-center gap-1">
                {getSectionStatus("company") ? <CheckCircle className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3" />}
                Azienda
              </span>
              <span className="flex items-center gap-1">
                {getSectionStatus("media") ? <CheckCircle className="h-3 w-3 text-green-500" /> : <AlertCircle className="h-3 w-3" />}
                Media
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Material Sections */}
      <Tabs defaultValue="branding">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="branding" className="gap-1">
            <Palette className="h-4 w-4 hidden sm:block" />
            Branding
          </TabsTrigger>
          <TabsTrigger value="content" className="gap-1">
            <FileText className="h-4 w-4 hidden sm:block" />
            Contenuti
          </TabsTrigger>
          <TabsTrigger value="technical" className="gap-1">
            <Globe className="h-4 w-4 hidden sm:block" />
            Tecnico
          </TabsTrigger>
          <TabsTrigger value="company" className="gap-1">
            <Building2 className="h-4 w-4 hidden sm:block" />
            Azienda
          </TabsTrigger>
          <TabsTrigger value="media" className="gap-1">
            <ImageIcon className="h-4 w-4 hidden sm:block" />
            Media
          </TabsTrigger>
        </TabsList>

        {/* BRANDING */}
        <TabsContent value="branding" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Logo e Identità</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Logo Upload */}
              <div className="space-y-2">
                <Label>Logo Aziendale</Label>
                <div className="flex items-center gap-4">
                  {getLocalValue<string | null>("logo_url", null) ? (
                    <div className="relative">
                      <img
                        src={getLocalValue<string>("logo_url", "")}
                        alt="Logo"
                        className="h-16 w-auto object-contain border rounded"
                      />
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute -top-2 -right-2 h-6 w-6"
                        onClick={() => setLocalValue("logo_url", null)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center w-32 h-16 border-2 border-dashed rounded cursor-pointer hover:border-primary transition-colors">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e, "logo", "logo_url")}
                      />
                      <Upload className="h-5 w-5 text-muted-foreground" />
                    </label>
                  )}
                </div>
              </div>

              {/* Brand Guidelines */}
              <div className="space-y-2">
                <Label>Linee Guida Brand (PDF)</Label>
                <div className="flex items-center gap-4">
                  {getLocalValue<string | null>("brand_guidelines_url", null) ? (
                    <div className="flex items-center gap-2 p-2 border rounded">
                      <FileText className="h-4 w-4 text-primary" />
                      <a
                        href={getLocalValue<string>("brand_guidelines_url", "")}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline"
                      >
                        Visualizza PDF
                      </a>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => setLocalValue("brand_guidelines_url", null)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <label className="flex items-center gap-2 px-4 py-2 border rounded cursor-pointer hover:border-primary transition-colors">
                      <input
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e, "guidelines", "brand_guidelines_url")}
                      />
                      <Upload className="h-4 w-4" />
                      <span className="text-sm">Carica PDF</span>
                    </label>
                  )}
                </div>
              </div>

              {/* Brand Colors */}
              <div className="space-y-3">
                <Label>Colori Aziendali</Label>
                <div className="flex flex-wrap gap-2">
                  {getLocalValue<BrandColor[]>("brand_colors", []).map((color, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-3 py-1.5 border rounded-full"
                    >
                      <div
                        className="w-4 h-4 rounded-full border"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="text-sm">{color.name}</span>
                      <span className="text-xs text-muted-foreground">{color.hex}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-4 w-4 ml-1"
                        onClick={() => handleRemoveColor(i)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="color"
                    value={newColor.hex}
                    onChange={(e) => setNewColor((p) => ({ ...p, hex: e.target.value }))}
                    className="w-12 h-10 p-1"
                  />
                  <Input
                    placeholder="Nome colore (es. Primario)"
                    value={newColor.name}
                    onChange={(e) => setNewColor((p) => ({ ...p, name: e.target.value }))}
                    className="flex-1"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddColor}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Preferred Fonts */}
              <div className="space-y-2">
                <Label>Font Preferiti</Label>
                <Input
                  placeholder="Es: Open Sans, Montserrat, Roboto"
                  value={getLocalValue<string[] | null>("preferred_fonts", null)?.join(", ") || ""}
                  onChange={(e) =>
                    setLocalValue(
                      "preferred_fonts",
                      e.target.value
                        .split(",")
                        .map((f) => f.trim())
                        .filter(Boolean)
                    )
                  }
                />
                <p className="text-xs text-muted-foreground">Separa i font con la virgola</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* CONTENT */}
        <TabsContent value="content" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Testi del Sito</CardTitle>
              <CardDescription>
                Inserisci i contenuti testuali per le varie sezioni del sito
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Testo Home Page</Label>
                <Textarea
                  placeholder="Descrivi brevemente la tua azienda..."
                  rows={4}
                  value={getLocalValue<string | null>("content_home", null) || ""}
                  onChange={(e) => setLocalValue("content_home", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Testo Chi Siamo</Label>
                <Textarea
                  placeholder="La storia della tua azienda, mission e valori..."
                  rows={4}
                  value={getLocalValue<string | null>("content_about", null) || ""}
                  onChange={(e) => setLocalValue("content_about", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Testo Servizi</Label>
                <Textarea
                  placeholder="Elenco e descrizione dei servizi offerti..."
                  rows={4}
                  value={getLocalValue<string | null>("content_services", null) || ""}
                  onChange={(e) => setLocalValue("content_services", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Testo Contatti</Label>
                <Textarea
                  placeholder="Informazioni di contatto..."
                  rows={4}
                  value={getLocalValue<string | null>("content_contacts", null) || ""}
                  onChange={(e) => setLocalValue("content_contacts", e.target.value)}
                />
              </div>

              {/* Content Files */}
              <div className="space-y-2">
                <Label>Documenti Contenuti (Word/PDF)</Label>
                <div className="flex flex-wrap gap-2">
                  {getLocalValue<MediaFile[]>("content_files", []).map((file, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 border rounded text-sm">
                      <FileText className="h-4 w-4 text-primary" />
                      <a href={file.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                        {file.name}
                      </a>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5"
                        onClick={() => handleRemoveMedia("content_files", i)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                  <label className="flex items-center gap-2 px-3 py-2 border rounded cursor-pointer hover:border-primary transition-colors">
                    <input
                      type="file"
                      accept=".doc,.docx,.pdf"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, "content", "content_files", true)}
                    />
                    <Plus className="h-4 w-4" />
                    <span className="text-sm">Aggiungi</span>
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TECHNICAL */}
        <TabsContent value="technical" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dominio e Hosting</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Dominio</Label>
                <Input
                  placeholder="www.tuosito.it"
                  value={getLocalValue<string | null>("domain", null) || ""}
                  onChange={(e) => setLocalValue("domain", e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>Hai già un hosting?</Label>
                  <p className="text-xs text-muted-foreground">Indica se possiedi già un servizio hosting</p>
                </div>
                <Switch
                  checked={getLocalValue<boolean>("has_hosting", false)}
                  onCheckedChange={(checked) => setLocalValue("has_hosting", checked)}
                />
              </div>

              {getLocalValue<boolean>("has_hosting", false) && (
                <div className="space-y-2">
                  <Label>Provider Hosting</Label>
                  <Input
                    placeholder="Es: Aruba, OVH, SiteGround..."
                    value={getLocalValue<string | null>("hosting_provider", null) || ""}
                    onChange={(e) => setLocalValue("hosting_provider", e.target.value)}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Email Aziendali</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Provider Email</Label>
                <Input
                  placeholder="Es: Google Workspace, Microsoft 365..."
                  value={getLocalValue<string | null>("email_provider", null) || ""}
                  onChange={(e) => setLocalValue("email_provider", e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Indirizzi Email</Label>
                <div className="space-y-2">
                  {getLocalValue<EmailAddress[]>("email_addresses", []).map((email, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 border rounded">
                      <Badge variant="outline">{email.type}</Badge>
                      <span className="flex-1 text-sm">{email.address}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => handleRemoveEmail(i)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    className="px-3 py-2 border rounded text-sm"
                    value={newEmail.type}
                    onChange={(e) => setNewEmail((p) => ({ ...p, type: e.target.value as EmailAddress["type"] }))}
                  >
                    <option value="principale">Principale</option>
                    <option value="info">Info</option>
                    <option value="supporto">Supporto</option>
                    <option value="altro">Altro</option>
                  </select>
                  <Input
                    type="email"
                    placeholder="email@tuodominio.it"
                    value={newEmail.address}
                    onChange={(e) => setNewEmail((p) => ({ ...p, address: e.target.value }))}
                    className="flex-1"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddEmail}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* COMPANY */}
        <TabsContent value="company" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dati Aziendali</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Indirizzo Sede</Label>
                  <Input
                    placeholder="Via/Piazza..."
                    value={getLocalValue<string | null>("company_address", null) || ""}
                    onChange={(e) => setLocalValue("company_address", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Partita IVA</Label>
                  <Input
                    placeholder="IT..."
                    maxLength={11}
                    value={getLocalValue<string | null>("vat_number", null) || ""}
                    onChange={(e) => setLocalValue("vat_number", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Telefono</Label>
                  <Input
                    placeholder="+39..."
                    value={getLocalValue<string | null>("company_phone", null) || ""}
                    onChange={(e) => setLocalValue("company_phone", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Email Principale</Label>
                  <Input
                    type="email"
                    placeholder="info@..."
                    value={getLocalValue<string | null>("company_email", null) || ""}
                    onChange={(e) => setLocalValue("company_email", e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Link Google Maps</Label>
                <Input
                  placeholder="https://goo.gl/maps/..."
                  value={getLocalValue<string | null>("google_maps_link", null) || ""}
                  onChange={(e) => setLocalValue("google_maps_link", e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Social Network</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {(["facebook", "instagram", "linkedin", "twitter", "youtube", "tiktok"] as const).map((social) => (
                <div key={social} className="space-y-1">
                  <Label className="capitalize">{social}</Label>
                  <Input
                    placeholder={`https://${social}.com/...`}
                    value={getLocalValue<SocialNetworks>("social_networks", {})?.[social] || ""}
                    onChange={(e) => {
                      const current = getLocalValue<SocialNetworks>("social_networks", {});
                      setLocalValue("social_networks", { ...current, [social]: e.target.value });
                    }}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* MEDIA */}
        <TabsContent value="media" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Immagini</CardTitle>
              <CardDescription>Foto aziendali, team, prodotti, sedi...</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[200px]">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {getLocalValue<MediaFile[]>("media_images", []).map((file, i) => (
                    <div key={i} className="relative group">
                      <img
                        src={file.url}
                        alt={file.name}
                        className="w-full h-24 object-cover rounded border"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <a href={file.url} target="_blank" rel="noopener noreferrer">
                          <Button variant="secondary" size="icon" className="h-7 w-7">
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        </a>
                        <Button
                          variant="destructive"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => handleRemoveMedia("media_images", i)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  <label className="flex items-center justify-center h-24 border-2 border-dashed rounded cursor-pointer hover:border-primary transition-colors">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, "images", "media_images", true)}
                    />
                    <Plus className="h-6 w-6 text-muted-foreground" />
                  </label>
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Video</CardTitle>
              <CardDescription>Video aziendali, presentazioni...</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {getLocalValue<MediaFile[]>("media_videos", []).map((file, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 border rounded">
                    <div className="w-10 h-10 bg-primary/10 rounded flex items-center justify-center">
                      <ImageIcon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {file.size ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : ""}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => handleRemoveMedia("media_videos", i)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <label className="flex items-center gap-3 p-3 border-2 border-dashed rounded cursor-pointer hover:border-primary transition-colors">
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, "videos", "media_videos", true)}
                  />
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Carica video</span>
                </label>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Materiali Marketing</CardTitle>
              <CardDescription>Brochure, cataloghi, presentazioni...</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {getLocalValue<MediaFile[]>("marketing_materials", []).map((file, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 border rounded">
                    <FileText className="h-5 w-5 text-primary" />
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-sm hover:underline truncate"
                    >
                      {file.name}
                    </a>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => handleRemoveMedia("marketing_materials", i)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <label className="flex items-center gap-3 p-3 border-2 border-dashed rounded cursor-pointer hover:border-primary transition-colors">
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, "marketing", "marketing_materials", true)}
                  />
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Carica materiale</span>
                </label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Button */}
      {Object.keys(localData).length > 0 && (
        <div className="sticky bottom-4 flex justify-end">
          <Button onClick={handleSave} disabled={updateMaterials.isPending} className="shadow-lg">
            {updateMaterials.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Salva Modifiche
          </Button>
        </div>
      )}
    </div>
  );
}
