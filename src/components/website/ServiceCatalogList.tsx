import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Trash2,
  BookOpen,
  RefreshCw,
  Loader2,
  Globe,
  Megaphone,
  Server,
  Check,
  X,
} from "lucide-react";
import {
  useWebsiteServiceCatalog,
  useDeleteServiceCatalogItem,
  WebsiteServiceCatalogItem,
} from "@/hooks/useWebsiteServiceCatalog";
import { CATEGORY_CONFIG, WebsiteItemCategory } from "@/hooks/useWebsiteQuoteItems";
import { ServiceCatalogFormDialog } from "./ServiceCatalogFormDialog";

// Categoria gruppi con icone
const categoryGroups = {
  web: {
    label: "Web",
    icon: Globe,
    color: "text-blue-600",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
    categories: ["sviluppo", "design", "contenuti", "seo"] as WebsiteItemCategory[],
  },
  marketing: {
    label: "Marketing",
    icon: Megaphone,
    color: "text-purple-600",
    bgColor: "bg-purple-100 dark:bg-purple-900/30",
    categories: ["ads", "social", "email"] as WebsiteItemCategory[],
  },
  servizi: {
    label: "Servizi",
    icon: Server,
    color: "text-emerald-600",
    bgColor: "bg-emerald-100 dark:bg-emerald-900/30",
    categories: ["hosting", "manutenzione", "formazione", "altro"] as WebsiteItemCategory[],
  },
};

export function ServiceCatalogList() {
  const { data: catalog = [], isLoading } = useWebsiteServiceCatalog();
  const deleteMutation = useDeleteServiceCatalogItem();

  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WebsiteServiceCatalogItem | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);

  // Stats per gruppo
  const stats = useMemo(() => {
    const total = catalog.length;
    const active = catalog.filter((c) => c.is_active).length;
    const recurring = catalog.filter((c) => c.is_recurring).length;

    const byGroup = {
      web: catalog.filter((c) => categoryGroups.web.categories.includes(c.category)).length,
      marketing: catalog.filter((c) => categoryGroups.marketing.categories.includes(c.category)).length,
      servizi: catalog.filter((c) => categoryGroups.servizi.categories.includes(c.category)).length,
    };

    return { total, active, recurring, byGroup };
  }, [catalog]);

  // Filtro
  const filteredCatalog = useMemo(() => {
    let result = catalog;

    // Filtro per gruppo
    if (activeGroup !== "all") {
      const group = categoryGroups[activeGroup as keyof typeof categoryGroups];
      if (group) {
        result = result.filter((c) => group.categories.includes(c.category));
      }
    }

    // Filtro ricerca
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(searchLower) ||
          c.description?.toLowerCase().includes(searchLower) ||
          CATEGORY_CONFIG[c.category]?.label.toLowerCase().includes(searchLower)
      );
    }

    return result;
  }, [catalog, activeGroup, search]);

  // Raggruppa per categoria
  const groupedCatalog = useMemo(() => {
    const groups: Record<string, WebsiteServiceCatalogItem[]> = {};
    filteredCatalog.forEach((item) => {
      if (!groups[item.category]) {
        groups[item.category] = [];
      }
      groups[item.category].push(item);
    });
    return groups;
  }, [filteredCatalog]);

  const handleEdit = (item: WebsiteServiceCatalogItem) => {
    setEditingItem(item);
    setDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    setItemToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (itemToDelete) {
      await deleteMutation.mutateAsync(itemToDelete);
      setDeleteConfirmOpen(false);
      setItemToDelete(null);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(price);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-primary/10 to-transparent rounded-bl-full" />
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Totale Servizi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">{stats.active} attivi</p>
          </CardContent>
        </Card>

        {Object.entries(categoryGroups).map(([key, group]) => {
          const GroupIcon = group.icon;
          return (
            <Card
              key={key}
              className="relative overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => setActiveGroup(activeGroup === key ? "all" : key)}
            >
              <div className={`absolute top-0 right-0 w-16 h-16 bg-gradient-to-br ${group.bgColor} to-transparent rounded-bl-full`} />
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                  <GroupIcon className={`h-4 w-4 ${group.color}`} />
                  {group.label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${group.color}`}>
                  {stats.byGroup[key as keyof typeof stats.byGroup]}
                </div>
                <p className="text-xs text-muted-foreground">servizi</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-3 flex-wrap items-center">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca servizio..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Tabs value={activeGroup} onValueChange={setActiveGroup}>
            <TabsList>
              <TabsTrigger value="all" className="gap-1">
                Tutti
              </TabsTrigger>
              {Object.entries(categoryGroups).map(([key, group]) => {
                const GroupIcon = group.icon;
                return (
                  <TabsTrigger key={key} value={key} className="gap-1">
                    <GroupIcon className="h-4 w-4" />
                    <span className="hidden sm:inline">{group.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>

        <Button
          onClick={() => {
            setEditingItem(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          Nuovo Servizio
        </Button>
      </div>

      {/* Content */}
      {filteredCatalog.length === 0 ? (
        <Card className="py-12">
          <div className="text-center">
            <BookOpen className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessun servizio trovato</h3>
            <p className="text-muted-foreground mb-4">
              {search || activeGroup !== "all"
                ? "Prova a modificare i filtri"
                : "Crea il tuo primo servizio nel catalogo"}
            </p>
            {!search && activeGroup === "all" && (
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Aggiungi Servizio
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedCatalog)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([category, items]) => (
              <Card key={category}>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="secondary"
                      className={CATEGORY_CONFIG[category as WebsiteItemCategory]?.color}
                    >
                      {CATEGORY_CONFIG[category as WebsiteItemCategory]?.label || category}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {items.length} serviz{items.length === 1 ? "io" : "i"}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {/* Desktop Table */}
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nome</TableHead>
                          <TableHead>Descrizione</TableHead>
                          <TableHead>Prezzo</TableHead>
                          <TableHead>Ricorrenza</TableHead>
                          <TableHead>Stato</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {items.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell className="text-muted-foreground max-w-[200px] truncate">
                              {item.description || "-"}
                            </TableCell>
                            <TableCell className="font-semibold">
                              {formatPrice(item.default_price)}
                              {item.is_recurring && (
                                <span className="text-xs text-muted-foreground font-normal">
                                  /{item.recurring_period === "mensile" ? "mese" : "anno"}
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              {item.is_recurring ? (
                                <Badge variant="outline" className="gap-1">
                                  <RefreshCw className="h-3 w-3" />
                                  {item.recurring_period === "mensile" ? "Mensile" : "Annuale"}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">Una tantum</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {item.is_active ? (
                                <Badge className="gap-1 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                                  <Check className="h-3 w-3" />
                                  Attivo
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="gap-1">
                                  <X className="h-3 w-3" />
                                  Inattivo
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => handleEdit(item)}>
                                    <Pencil className="mr-2 h-4 w-4" />
                                    Modifica
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDelete(item.id)}
                                    className="text-destructive"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Elimina
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y">
                    {items.map((item) => (
                      <div key={item.id} className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-medium truncate">{item.name}</h3>
                              {item.is_active ? (
                                <Badge className="gap-1 bg-emerald-100 text-emerald-700 text-xs shrink-0">
                                  <Check className="h-3 w-3" />
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-xs shrink-0">
                                  <X className="h-3 w-3" />
                                </Badge>
                              )}
                            </div>
                            {item.description && (
                              <p className="text-sm text-muted-foreground line-clamp-1 mb-2">
                                {item.description}
                              </p>
                            )}
                            <div className="flex items-center gap-3">
                              <span className="font-semibold text-primary">
                                {formatPrice(item.default_price)}
                              </span>
                              {item.is_recurring && (
                                <Badge variant="outline" className="gap-1 text-xs">
                                  <RefreshCw className="h-3 w-3" />
                                  /{item.recurring_period === "mensile" ? "mese" : "anno"}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleEdit(item)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Modifica
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleDelete(item.id)}
                                className="text-destructive"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Elimina
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
        </div>
      )}

      {/* Form Dialog */}
      <ServiceCatalogFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingItem(null);
        }}
        item={editingItem}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma Eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare questo servizio dal catalogo? L'azione non può essere
              annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
