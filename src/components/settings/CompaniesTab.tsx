import { useState, useCallback, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Building2, Plus, Pencil, Trash2, Loader2, MapPin, Palette, Globe, Search, CheckCircle2, AlertCircle, Upload, X, Image } from "lucide-react";
import { useCompanies, useCreateCompany, useUpdateCompany, useDeleteCompany, Company, CreateCompanyData } from "@/hooks/useCompanies";
import { useAppSetting } from "@/hooks/useAppSettings";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

interface MapboxFeature {
  place_name: string;
  center: [number, number];
}

export function CompaniesTab() {
  const mapboxToken = useAppSetting("mapbox_token");
  const { data: companies, isLoading } = useCompanies();
  const createCompany = useCreateCompany();
  const updateCompany = useUpdateCompany();
  const deleteCompany = useDeleteCompany();

  const [showDialog, setShowDialog] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState<Partial<CreateCompanyData>>({});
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
      const encodedQuery = encodeURIComponent(`${query}, Italia`);
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodedQuery}.json?access_token=${mapboxToken}&country=IT&types=address,place&limit=5&language=it`
      );
      const data = await response.json();
      setSuggestions(data.features || []);
      setShowSuggestions(true);
    } catch {
      setSuggestions([]);
    } finally {
      setIsSearching(false);
    }
  }, [mapboxToken]);

  const handleAddressQueryChange = (value: string) => {
    setAddressQuery(value);
    setFormData({ ...formData, sede_logistica_address: value });
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchAddress(value), 300);
  };

  const handleSelectSuggestion = (feature: MapboxFeature) => {
    const [lon, lat] = feature.center;
    setAddressQuery(feature.place_name);
    setFormData({
      ...formData,
      sede_logistica_address: feature.place_name,
      sede_logistica_lat: lat,
      sede_logistica_lon: lon,
    });
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const resetForm = () => {
    setFormData({});
    setAddressQuery("");
    setEditingCompany(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setShowDialog(true);
  };

  const handleOpenEdit = (company: Company) => {
    setEditingCompany(company);
    setFormData({
      name: company.name,
      vat_number: company.vat_number || "",
      fiscal_code: company.fiscal_code || "",
      address: company.address || "",
      city: company.city || "",
      postal_code: company.postal_code || "",
      province: company.province || "",
      email: company.email || "",
      phone: company.phone || "",
      pec: company.pec || "",
      sdi: company.sdi || "",
      website: company.website || "",
      description: company.description || "",
      logo_url: company.logo_url || "",
      favicon_url: company.favicon_url || "",
      primary_color: company.primary_color || "",
      secondary_color: company.secondary_color || "",
      sede_logistica_address: company.sede_logistica_address || "",
      sede_logistica_lat: company.sede_logistica_lat || undefined,
      sede_logistica_lon: company.sede_logistica_lon || undefined,
    });
    setAddressQuery(company.sede_logistica_address || "");
    setShowDialog(true);
  };

  const handleSubmit = async () => {
    if (!formData.name) {
      toast.error("Il nome azienda è obbligatorio");
      return;
    }

    try {
      if (editingCompany) {
        await updateCompany.mutateAsync({
          id: editingCompany.id,
          ...formData,
        } as Company);
        toast.success("Azienda aggiornata");
      } else {
        await createCompany.mutateAsync(formData as CreateCompanyData);
        toast.success("Azienda creata");
      }
      setShowDialog(false);
      resetForm();
    } catch {
      // Error handled by hook
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCompany.mutateAsync(id);
      toast.success("Azienda eliminata");
      setDeleteConfirmId(null);
    } catch {
      // Error handled by hook
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="w-48 h-6" />
          <Skeleton className="w-64 h-4 mt-2" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="w-full h-12" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                Gestione Aziende
              </CardTitle>
              <CardDescription>
                Gestisci le aziende del sistema
              </CardDescription>
            </div>
            <Button onClick={handleOpenCreate}>
              <Plus className="w-4 h-4 mr-2" />
              Nuova Azienda
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {companies && companies.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Building2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Nessuna azienda configurata</p>
              <Button onClick={handleOpenCreate} className="mt-4">
                <Plus className="w-4 h-4 mr-2" />
                Crea la prima azienda
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Azienda</TableHead>
                  <TableHead>P.IVA</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies?.map((company) => (
                  <TableRow key={company.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {company.logo_url ? (
                          <img
                            src={company.logo_url}
                            alt={company.name}
                            className="w-8 h-8 rounded object-contain bg-muted"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
                            <Building2 className="w-4 h-4 text-muted-foreground" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium">{company.name}</p>
                          {company.city && (
                            <p className="text-xs text-muted-foreground">{company.city}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{company.vat_number || "-"}</TableCell>
                    <TableCell>{company.email || "-"}</TableCell>
                    <TableCell>
                      <Badge variant={company.is_active ? "default" : "secondary"}>
                        {company.is_active ? "Attiva" : "Inattiva"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEdit(company)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteConfirmId(company.id)}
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

      {/* Create/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingCompany ? "Modifica Azienda" : "Nuova Azienda"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Nome Azienda *</Label>
                <Input
                  value={formData.name || ""}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ragione sociale"
                />
              </div>
              <div>
                <Label>Partita IVA</Label>
                <Input
                  value={formData.vat_number || ""}
                  onChange={(e) => setFormData({ ...formData, vat_number: e.target.value })}
                  placeholder="IT00000000000"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={formData.email || ""}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="info@azienda.it"
                />
              </div>
              <div>
                <Label>Telefono</Label>
                <Input
                  value={formData.phone || ""}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+39 02 0000000"
                />
              </div>
            </div>

            <div>
              <Label>Indirizzo</Label>
              <Input
                value={formData.address || ""}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Via Roma 1"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Città</Label>
                <Input
                  value={formData.city || ""}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="Milano"
                />
              </div>
              <div>
                <Label>CAP</Label>
                <Input
                  value={formData.postal_code || ""}
                  onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
                  placeholder="20100"
                />
              </div>
              <div>
                <Label>Provincia</Label>
                <Input
                  value={formData.province || ""}
                  onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                  placeholder="MI"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>PEC</Label>
                <Input
                  value={formData.pec || ""}
                  onChange={(e) => setFormData({ ...formData, pec: e.target.value })}
                  placeholder="azienda@pec.it"
                />
              </div>
              <div>
                <Label>Codice SDI</Label>
                <Input
                  value={formData.sdi || ""}
                  onChange={(e) => setFormData({ ...formData, sdi: e.target.value })}
                  placeholder="XXXXXXX"
                />
              </div>
            </div>

            <div>
              <Label>Sede Logistica (con geocoding)</Label>
              <div className="relative" ref={suggestionsRef}>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={addressQuery}
                    onChange={(e) => handleAddressQueryChange(e.target.value)}
                    placeholder="Cerca indirizzo..."
                    className="pl-10"
                  />
                  {isSearching && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin" />
                  )}
                </div>
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-60 overflow-auto">
                    {suggestions.map((feature, index) => (
                      <button
                        key={index}
                        className="w-full px-3 py-2 text-left text-sm hover:bg-muted transition-colors flex items-center gap-2"
                        onClick={() => handleSelectSuggestion(feature)}
                      >
                        <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <span>{feature.place_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {formData.sede_logistica_lat && formData.sede_logistica_lon && (
                <p className="text-xs text-muted-foreground mt-1">
                  Coordinate: {formData.sede_logistica_lat.toFixed(6)}, {formData.sede_logistica_lon.toFixed(6)}
                </p>
              )}
            </div>

            <div>
              <Label>Descrizione</Label>
              <Textarea
                value={formData.description || ""}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descrizione breve dell'azienda"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createCompany.isPending || updateCompany.isPending}
            >
              {(createCompany.isPending || updateCompany.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {editingCompany ? "Salva" : "Crea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conferma eliminazione</DialogTitle>
          </DialogHeader>
          <Alert variant="destructive">
            <AlertCircle className="w-4 h-4" />
            <AlertDescription>
              Sei sicuro di voler eliminare questa azienda? L'operazione non può essere annullata.
            </AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Annulla
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirmId && handleDelete(deleteConfirmId)}
              disabled={deleteCompany.isPending}
            >
              {deleteCompany.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Elimina
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
