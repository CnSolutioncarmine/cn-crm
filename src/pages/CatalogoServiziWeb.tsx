import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  RefreshCw,
  BookOpen,
  Code,
  Server,
  Globe,
  Wrench,
  Megaphone,
  Target,
  Users,
  Mail,
  Palette,
  FileText,
  GraduationCap,
  CirclePlus,
  Loader2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  useWebsiteServiceCatalog,
  useDeleteServiceCatalogItem,
  useCreateServiceCatalogItem,
  type WebsiteServiceCatalogItem,
} from "@/hooks/useWebsiteServiceCatalog";
import { WebsiteItemCategory, CATEGORY_CONFIG } from "@/hooks/useWebsiteQuoteItems";
import { ServiceCatalogFormDialog } from "@/components/website/ServiceCatalogFormDialog";
import { PREDEFINED_SERVICES } from "@/lib/seedWebsiteServices";

const CATEGORY_ICONS: Record<WebsiteItemCategory, React.ReactNode> = {
  sviluppo: <Code className="h-4 w-4" />,
  hosting: <Server className="h-4 w-4" />,
  dominio: <Globe className="h-4 w-4" />,
  seo: <Search className="h-4 w-4" />,
  manutenzione: <Wrench className="h-4 w-4" />,
  marketing: <Megaphone className="h-4 w-4" />,
  ads: <Target className="h-4 w-4" />,
  social: <Users className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  grafica: <Palette className="h-4 w-4" />,
  contenuti: <FileText className="h-4 w-4" />,
  formazione: <GraduationCap className="h-4 w-4" />,
  extra: <CirclePlus className="h-4 w-4" />,
};

export default function CatalogoServiziWeb() {
  const { data: services = [], isLoading } = useWebsiteServiceCatalog();
  const deleteService = useDeleteServiceCatalogItem();
  const createService = useCreateServiceCatalogItem();
  const [isSeeding, setIsSeeding] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WebsiteServiceCatalogItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Filter services
  const filteredServices = useMemo(() => {
    let result = [...services];

    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(searchLower) ||
          s.description?.toLowerCase().includes(searchLower)
      );
    }

    if (categoryFilter !== "all") {
      result = result.filter((s) => s.category === categoryFilter);
    }

    return result;
  }, [services, searchTerm, categoryFilter]);

  // Group by category
  const groupedServices = useMemo(() => {
    return filteredServices.reduce((acc, service) => {
      if (!acc[service.category]) {
        acc[service.category] = [];
      }
      acc[service.category].push(service);
      return acc;
    }, {} as Record<WebsiteItemCategory, WebsiteServiceCatalogItem[]>);
  }, [filteredServices]);

  const handleEdit = (item: WebsiteServiceCatalogItem) => {
    setEditingItem(item);
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (deleteId) {
      await deleteService.mutateAsync(deleteId);
      setDeleteId(null);
    }
  };

  const handleNewService = () => {
    setEditingItem(null);
    setDialogOpen(true);
  };

  const handleImportPredefined = async () => {
    setIsSeeding(true);
    try {
      let imported = 0;
      for (const service of PREDEFINED_SERVICES) {
        const exists = services.some(s => s.name === service.name);
        if (!exists) {
          await createService.mutateAsync(service);
          imported++;
        }
      }
      toast.success(`Importati ${imported} servizi predefiniti`);
    } catch (error) {
      console.error('Error importing services:', error);
      toast.error('Errore durante l\'importazione');
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
              <BookOpen className="h-7 w-7 text-primary" />
            </div>
            Catalogo Servizi Web
          </h1>
          <p className="text-muted-foreground mt-1">
            Gestisci i servizi predefiniti per i preventivi web, marketing e sponsorizzate
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleImportPredefined} disabled={isSeeding}>
            {isSeeding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Importa Predefiniti
          </Button>
          <Button size="lg" className="shadow-lg" onClick={handleNewService}>
            <Plus className="mr-2 h-5 w-5" />
            Nuovo Servizio
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Servizi Totali
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{services.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Servizi Attivi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-600">
              {services.filter((s) => s.is_active).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Categorie
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              {new Set(services.map((s) => s.category)).size}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca servizio..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte le categorie</SelectItem>
                {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Services List */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
        </div>
      ) : filteredServices.length === 0 ? (
        <Card className="py-16">
          <div className="text-center">
            <BookOpen className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessun servizio trovato</h3>
            <p className="text-muted-foreground mb-6">
              {searchTerm || categoryFilter !== "all"
                ? "Prova a modificare i filtri di ricerca"
                : "Inizia creando il tuo primo servizio"}
            </p>
            {!searchTerm && categoryFilter === "all" && (
              <Button onClick={handleNewService}>
                <Plus className="mr-2 h-4 w-4" />
                Crea Servizio
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedServices).map(([category, categoryServices]) => {
            const config = CATEGORY_CONFIG[category as WebsiteItemCategory];

            return (
              <Card key={category}>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-sm font-medium ${config.color}`}
                    >
                      {CATEGORY_ICONS[category as WebsiteItemCategory]}
                      {config.label}
                    </span>
                    <Badge variant="secondary">{categoryServices.length}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Desktop Table */}
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Servizio</TableHead>
                          <TableHead className="text-right w-32">Prezzo Default + IVA</TableHead>
                          <TableHead className="text-center w-32">Ricorrente</TableHead>
                          <TableHead className="text-center w-24">Stato</TableHead>
                          <TableHead className="w-24"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {categoryServices.map((service) => (
                          <TableRow key={service.id}>
                            <TableCell>
                              <div className="space-y-0.5">
                                <div className="font-medium">{service.name}</div>
                                {service.description && (
                                  <p className="text-sm text-muted-foreground line-clamp-1">
                                    {service.description}
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              €{service.default_price.toFixed(2)}
                            </TableCell>
                            <TableCell className="text-center">
                              {service.is_recurring ? (
                                <Badge variant="secondary" className="gap-1">
                                  <RefreshCw className="h-3 w-3" />
                                  {service.recurring_period === "mensile" ? "/mese" : "/anno"}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge
                                variant={service.is_active ? "default" : "secondary"}
                                className={service.is_active ? "bg-emerald-500" : ""}
                              >
                                {service.is_active ? "Attivo" : "Inattivo"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => handleEdit(service)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  onClick={() => setDeleteId(service.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-3">
                    {categoryServices.map((service) => (
                      <div
                        key={service.id}
                        className="p-4 border rounded-lg bg-muted/20"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="font-medium">{service.name}</div>
                            {service.description && (
                              <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
                                {service.description}
                              </p>
                            )}
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleEdit(service)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => setDeleteId(service.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between mt-3 pt-3 border-t">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">
                              €{service.default_price.toFixed(2)}
                            </span>
                            {service.is_recurring && (
                              <Badge variant="secondary" className="text-xs gap-1">
                                <RefreshCw className="h-3 w-3" />
                                {service.recurring_period === "mensile" ? "/mese" : "/anno"}
                              </Badge>
                            )}
                          </div>
                          <Badge
                            variant={service.is_active ? "default" : "secondary"}
                            className={service.is_active ? "bg-emerald-500" : ""}
                          >
                            {service.is_active ? "Attivo" : "Inattivo"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Form Dialog */}
      <ServiceCatalogFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        item={editingItem}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina Servizio</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare questo servizio dal catalogo? L'azione non
              può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
