import { useState, useCallback, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Building2, Plus, Pencil, Trash2, Loader2, MapPin, Palette, Globe, Search, CheckCircle2, AlertCircle, Upload, X, Image } from "lucide-react";
import { useCompanies, useCreateCompany, useUpdateCompany, useDeleteCompany, Company, CreateCompanyData } from "@/hooks/useCompanies";
import { useAppSetting } from "@/hooks/useAppSettings";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface MapboxFeature {
  place_name: string;
  center: [number, number]; // [lon, lat]
}

export default function Aziende() {
  const mapboxToken = useAppSetting("mapbox_token");
  
  // Mapbox autocomplete state
  const [addressQuery, setAddressQuery] = useState("");
  const [suggestions, setSuggestions] = useState<MapboxFeature[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<NodeJS.Timeout>();
  
  // Click outside handler
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const searchAddress = useCallback(async (query: string) => {
    if (!mapboxToken || query.length < 3) {
      setSuggestions([]);
      return;
    }
    
    setIsSearching(true);
    try {
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?` +
        `access_token=${mapboxToken}&country=IT&types=address&limit=5&language=it`
      );
      
      if (response.ok) {
        const data = await response.json();
        setSuggestions(data.features || []);
        setShowSuggestions(true);
      }
    } catch (error) {
      console.error("Mapbox search error:", error);
    } finally {
      setIsSearching(false);
    }
  }, [mapboxToken]);

  const handleAddressInput = (value: string) => {
    setAddressQuery(value);
    
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    
    debounceRef.current = setTimeout(() => {
      searchAddress(value);
    }, 300);
  };

  const selectSuggestion = (feature: MapboxFeature) => {
    const [lon, lat] = feature.center;
    
    setFormData(prev => ({
      ...prev,
      sede_logistica_address: feature.place_name,
      sede_logistica_lat: lat,
      sede_logistica_lon: lon,
    }));
    
    setAddressQuery(feature.place_name);
    setSuggestions([]);
    setShowSuggestions(false);
    toast.success("Coordinate rilevate automaticamente");
  };
  const { data: companies, isLoading } = useCompanies();
  const createCompany = useCreateCompany();
  const updateCompany = useUpdateCompany();
  const deleteCompany = useDeleteCompany();
  
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingFavicon, setIsUploadingFavicon] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [formData, setFormData] = useState<CreateCompanyData>({
    name: "",
    vat_number: "",
    fiscal_code: "",
    address: "",
    city: "",
    province: "",
    postal_code: "",
    phone: "",
    email: "",
    pec: "",
    sdi: "",
    logo_url: "",
    favicon_url: "",
    primary_color: "#3b82f6",
    secondary_color: "#1e40af",
    website: "",
    description: "",
    sede_logistica_address: "",
    sede_logistica_lat: undefined,
    sede_logistica_lon: undefined,
  });

  const handleEdit = (company: Company) => {
    setEditingCompany(company);
    setAddressQuery(company.sede_logistica_address || "");
    setSuggestions([]);
    setFormData({
      name: company.name,
      vat_number: company.vat_number || "",
      fiscal_code: company.fiscal_code || "",
      address: company.address || "",
      city: company.city || "",
      province: company.province || "",
      postal_code: company.postal_code || "",
      phone: company.phone || "",
      email: company.email || "",
      pec: company.pec || "",
      sdi: company.sdi || "",
      logo_url: company.logo_url || "",
      favicon_url: company.favicon_url || "",
      primary_color: company.primary_color || "#3b82f6",
      secondary_color: company.secondary_color || "#1e40af",
      website: company.website || "",
      description: company.description || "",
      sede_logistica_address: company.sede_logistica_address || "",
      sede_logistica_lat: company.sede_logistica_lat || undefined,
      sede_logistica_lon: company.sede_logistica_lon || undefined,
    });
    setDialogOpen(true);
  };

  const handleCreate = () => {
    setEditingCompany(null);
    setAddressQuery("");
    setSuggestions([]);
    setFormData({
      name: "",
      vat_number: "",
      fiscal_code: "",
      address: "",
      city: "",
      province: "",
      postal_code: "",
      phone: "",
      email: "",
      pec: "",
      sdi: "",
      logo_url: "",
      favicon_url: "",
      primary_color: "#3b82f6",
      secondary_color: "#1e40af",
      website: "",
      description: "",
      sede_logistica_address: "",
      sede_logistica_lat: undefined,
      sede_logistica_lon: undefined,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error("Il nome è obbligatorio");
      return;
    }

    if (editingCompany) {
      await updateCompany.mutateAsync({ id: editingCompany.id, ...formData });
    } else {
      await createCompany.mutateAsync(formData);
    }
    
    setDialogOpen(false);
  };

  const handleDelete = async (company: Company) => {
    if (confirm(`Sei sicuro di voler eliminare l'azienda "${company.name}"? Tutti i dati associati verranno eliminati.`)) {
      await deleteCompany.mutateAsync(company.id);
    }
  };

  const handleLogoUpload = async (file: File) => {
    if (!file) return;
    
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      toast.error("Il file è troppo grande. Massimo 5MB.");
      return;
    }
    
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Formato non supportato. Usa PNG, JPG, WEBP o SVG.");
      return;
    }
    
    setIsUploadingLogo(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `logo-${Date.now()}.${fileExt}`;
      
      const { data, error } = await supabase.storage
        .from('company-logos')
        .upload(fileName, file, { upsert: true });
      
      if (error) throw error;
      
      const { data: urlData } = supabase.storage
        .from('company-logos')
        .getPublicUrl(data.path);
      
      setFormData(prev => ({ ...prev, logo_url: urlData.publicUrl }));
      toast.success("Logo caricato con successo!");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Errore durante il caricamento del logo");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleFaviconUpload = async (file: File) => {
    if (!file) return;
    
    const maxSize = 1 * 1024 * 1024; // 1MB
    if (file.size > maxSize) {
      toast.error("Il file è troppo grande. Massimo 1MB.");
      return;
    }
    
    const allowedTypes = ['image/png', 'image/x-icon', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Formato non supportato. Usa PNG, ICO o SVG.");
      return;
    }
    
    setIsUploadingFavicon(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `favicon-${Date.now()}.${fileExt}`;
      
      const { data, error } = await supabase.storage
        .from('company-logos')
        .upload(fileName, file, { upsert: true });
      
      if (error) throw error;
      
      const { data: urlData } = supabase.storage
        .from('company-logos')
        .getPublicUrl(data.path);
      
      setFormData(prev => ({ ...prev, favicon_url: urlData.publicUrl }));
      toast.success("Favicon caricata con successo!");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Errore durante il caricamento della favicon");
    } finally {
      setIsUploadingFavicon(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Gestione Aziende</h1>
          <p className="text-muted-foreground">Configura le aziende del sistema multi-tenant</p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="w-4 h-4 mr-2" />
          Nuova Azienda
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            Aziende Registrate
          </CardTitle>
          <CardDescription>
            {companies?.length || 0} aziende configurate
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : companies?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Building2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Nessuna azienda configurata</p>
              <Button variant="link" onClick={handleCreate}>
                Crea la prima azienda
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Azienda</TableHead>
                  <TableHead>P.IVA</TableHead>
                  <TableHead>Città</TableHead>
                  <TableHead>Sede Logistica</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies?.map((company) => (
                  <TableRow key={company.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {company.logo_url && (
                          <img src={company.logo_url} alt="" className="w-8 h-8 rounded object-contain" />
                        )}
                        <div>
                          <div className="font-medium">{company.name}</div>
                          {company.website && (
                            <div className="text-xs text-muted-foreground">{company.website}</div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{company.vat_number || "-"}</TableCell>
                    <TableCell>{company.city || "-"}</TableCell>
                    <TableCell>
                      {company.sede_logistica_address ? (
                        <div className="flex items-center gap-1 text-sm">
                          <MapPin className="w-3 h-3" />
                          <span className="truncate max-w-32">{company.sede_logistica_address}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={company.is_active ? "default" : "secondary"}>
                        {company.is_active ? "Attiva" : "Disattiva"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(company)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(company)}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingCompany ? "Modifica Azienda" : "Nuova Azienda"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <Tabs defaultValue="info" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="info" className="flex items-center gap-1">
                  <Building2 className="w-4 h-4" />
                  Informazioni
                </TabsTrigger>
                <TabsTrigger value="logistica" className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  Sede Logistica
                </TabsTrigger>
                <TabsTrigger value="branding" className="flex items-center gap-1">
                  <Palette className="w-4 h-4" />
                  Branding
                </TabsTrigger>
              </TabsList>

              <TabsContent value="info" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <Label htmlFor="name">Nome Azienda *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="vat_number">Partita IVA</Label>
                    <Input
                      id="vat_number"
                      value={formData.vat_number}
                      onChange={(e) => setFormData({ ...formData, vat_number: e.target.value })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="fiscal_code">Codice Fiscale</Label>
                    <Input
                      id="fiscal_code"
                      value={formData.fiscal_code}
                      onChange={(e) => setFormData({ ...formData, fiscal_code: e.target.value })}
                    />
                  </div>
                  
                  <div className="col-span-2">
                    <Label htmlFor="address">Indirizzo Sede Legale</Label>
                    <Input
                      id="address"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="city">Città</Label>
                    <Input
                      id="city"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="province">Provincia</Label>
                      <Input
                        id="province"
                        value={formData.province}
                        onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                        maxLength={2}
                      />
                    </div>
                    <div>
                      <Label htmlFor="postal_code">CAP</Label>
                      <Input
                        id="postal_code"
                        value={formData.postal_code}
                        onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
                      />
                    </div>
                  </div>
                  
                  <div>
                    <Label htmlFor="phone">Telefono</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="pec">PEC</Label>
                    <Input
                      id="pec"
                      type="email"
                      value={formData.pec}
                      onChange={(e) => setFormData({ ...formData, pec: e.target.value })}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="sdi">Codice SDI</Label>
                    <Input
                      id="sdi"
                      value={formData.sdi}
                      onChange={(e) => setFormData({ ...formData, sdi: e.target.value })}
                      maxLength={7}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="logistica" className="space-y-4 mt-4">
                <div className="space-y-4">
                  {!mapboxToken && (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        Token Mapbox non configurato. Vai in Impostazioni → Spedizioni per configurarlo.
                      </AlertDescription>
                    </Alert>
                  )}
                  
                  <div className="relative" ref={suggestionsRef}>
                    <Label htmlFor="sede_logistica_address">Indirizzo Sede Logistica</Label>
                    <div className="relative">
                      <Input
                        id="sede_logistica_address"
                        value={addressQuery || formData.sede_logistica_address}
                        onChange={(e) => {
                          handleAddressInput(e.target.value);
                          setFormData({ ...formData, sede_logistica_address: e.target.value });
                        }}
                        onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                        placeholder="Inizia a digitare l'indirizzo..."
                        className="pr-10"
                      />
                      {isSearching && (
                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                      )}
                      {!isSearching && mapboxToken && (
                        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    
                    {showSuggestions && suggestions.length > 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-60 overflow-auto">
                        {suggestions.map((feature, index) => (
                          <button
                            key={index}
                            type="button"
                            className="w-full px-3 py-2 text-left hover:bg-accent flex items-start gap-2 text-sm"
                            onClick={() => selectSuggestion(feature)}
                          >
                            <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                            <span>{feature.place_name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    
                    <p className="text-xs text-muted-foreground mt-1">
                      Digita l'indirizzo e seleziona dai suggerimenti per rilevare automaticamente le coordinate
                    </p>
                  </div>
                  
                  {formData.sede_logistica_lat && formData.sede_logistica_lon && (
                    <Alert className="bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800">
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                      <AlertDescription className="text-green-700 dark:text-green-300">
                        Coordinate GPS rilevate correttamente
                      </AlertDescription>
                    </Alert>
                  )}
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="sede_logistica_lat">Latitudine</Label>
                      <Input
                        id="sede_logistica_lat"
                        type="number"
                        step="any"
                        value={formData.sede_logistica_lat || ""}
                        onChange={(e) => setFormData({ ...formData, sede_logistica_lat: e.target.value ? parseFloat(e.target.value) : undefined })}
                        placeholder="41.9028"
                        className="bg-muted/50"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sede_logistica_lon">Longitudine</Label>
                      <Input
                        id="sede_logistica_lon"
                        type="number"
                        step="any"
                        value={formData.sede_logistica_lon || ""}
                        onChange={(e) => setFormData({ ...formData, sede_logistica_lon: e.target.value ? parseFloat(e.target.value) : undefined })}
                        placeholder="12.4964"
                        className="bg-muted/50"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Le coordinate vengono usate per calcolare le distanze nel calcolatore EPP e nelle spedizioni
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="branding" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <Label htmlFor="description">Descrizione Azienda</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Breve descrizione dell'azienda..."
                      rows={3}
                    />
                  </div>

                  <div>
                    <Label htmlFor="website">Sito Web</Label>
                    <Input
                      id="website"
                      value={formData.website}
                      onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                      placeholder="https://www.esempio.it"
                    />
                  </div>

                  {/* Logo Upload */}
                  <div className="col-span-2">
                    <Label>Logo Aziendale</Label>
                    <div className="flex items-start gap-4 mt-2">
                      {formData.logo_url ? (
                        <div className="relative">
                          <img 
                            src={formData.logo_url} 
                            alt="Logo" 
                            className="w-24 h-24 object-contain border rounded-lg bg-white"
                          />
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute -top-2 -right-2 h-6 w-6"
                            onClick={() => setFormData({ ...formData, logo_url: "" })}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <div className="w-24 h-24 border-2 border-dashed rounded-lg flex items-center justify-center bg-muted/50">
                          <Image className="h-8 w-8 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 space-y-2">
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          className="hidden"
                          onChange={(e) => e.target.files?.[0] && handleLogoUpload(e.target.files[0])}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => logoInputRef.current?.click()}
                          disabled={isUploadingLogo}
                          className="w-full"
                        >
                          {isUploadingLogo ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Upload className="h-4 w-4 mr-2" />
                          )}
                          Carica Logo
                        </Button>
                        <Input
                          value={formData.logo_url}
                          onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                          placeholder="Oppure incolla URL..."
                          className="text-xs"
                        />
                        <p className="text-xs text-muted-foreground">PNG, JPG, WEBP o SVG. Max 5MB.</p>
                      </div>
                    </div>
                  </div>
                  
                  {/* Favicon Upload */}
                  <div className="col-span-2">
                    <Label>Favicon</Label>
                    <div className="flex items-start gap-4 mt-2">
                      {formData.favicon_url ? (
                        <div className="relative">
                          <img 
                            src={formData.favicon_url} 
                            alt="Favicon" 
                            className="w-12 h-12 object-contain border rounded bg-white"
                          />
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute -top-2 -right-2 h-5 w-5"
                            onClick={() => setFormData({ ...formData, favicon_url: "" })}
                          >
                            <X className="h-2 w-2" />
                          </Button>
                        </div>
                      ) : (
                        <div className="w-12 h-12 border-2 border-dashed rounded flex items-center justify-center bg-muted/50">
                          <Image className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 space-y-2">
                        <input
                          ref={faviconInputRef}
                          type="file"
                          accept="image/png,image/x-icon,image/svg+xml"
                          className="hidden"
                          onChange={(e) => e.target.files?.[0] && handleFaviconUpload(e.target.files[0])}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => faviconInputRef.current?.click()}
                          disabled={isUploadingFavicon}
                        >
                          {isUploadingFavicon ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Upload className="h-4 w-4 mr-2" />
                          )}
                          Carica Favicon
                        </Button>
                        <Input
                          value={formData.favicon_url}
                          onChange={(e) => setFormData({ ...formData, favicon_url: e.target.value })}
                          placeholder="Oppure incolla URL..."
                          className="text-xs"
                        />
                        <p className="text-xs text-muted-foreground">PNG, ICO o SVG. Max 1MB.</p>
                      </div>
                    </div>
                  </div>

                  <div className="col-span-2 grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="primary_color">Colore Primario</Label>
                      <div className="flex gap-2">
                        <Input
                          id="primary_color"
                          type="color"
                          value={formData.primary_color}
                          onChange={(e) => setFormData({ ...formData, primary_color: e.target.value })}
                          className="w-16 h-10 p-1"
                        />
                        <Input
                          value={formData.primary_color}
                          onChange={(e) => setFormData({ ...formData, primary_color: e.target.value })}
                          placeholder="#3b82f6"
                          className="flex-1"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="secondary_color">Colore Secondario</Label>
                      <div className="flex gap-2">
                        <Input
                          id="secondary_color"
                          type="color"
                          value={formData.secondary_color}
                          onChange={(e) => setFormData({ ...formData, secondary_color: e.target.value })}
                          className="w-16 h-10 p-1"
                        />
                        <Input
                          value={formData.secondary_color}
                          onChange={(e) => setFormData({ ...formData, secondary_color: e.target.value })}
                          placeholder="#1e40af"
                          className="flex-1"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
            
            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createCompany.isPending || updateCompany.isPending}>
                {(createCompany.isPending || updateCompany.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {editingCompany ? "Salva Modifiche" : "Crea Azienda"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
