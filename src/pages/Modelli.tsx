import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Plus, 
  Search, 
  Printer, 
  Filter,
  Palette,
  FileType,
  Cpu,
  ChevronRight,
  LayoutGrid,
  List,
  Package,
} from "lucide-react";
import { useMachineModels, useCreateMachineModel, type MachineModel } from "@/hooks/useMachineModels";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { cn } from "@/lib/utils";
import {
  DEVICE_TYPES,
  ALL_CATEGORIES,
  getCategoriesByDeviceType,
  getDeviceTypeForCategory,
  getCategoryLabel,
  getCategoryIcon,
  CATEGORY_COLORS,
  TECHNOLOGIES,
  FORMATS,
  isPrintingCategory,
  type DeviceType,
} from "@/lib/modelCategories";

export default function Modelli() {
  const navigate = useNavigate();
  const { currentCompany } = useCompanyContext();
  const { data: models, isLoading } = useMachineModels();
  const createModel = useCreateMachineModel();

  const [search, setSearch] = useState("");
  const [deviceTypeFilter, setDeviceTypeFilter] = useState<DeviceType | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [newModel, setNewModel] = useState({
    brand: "",
    model: "",
    full_name: "",
    technology: "",
    format: "",
    is_color: false,
    machine_category: "",
    device_type: "printing" as DeviceType,
    usage_type: "",
    technical_notes: "",
  });

  const brands = [...new Set(models?.map(m => m.brand) || [])].sort();

  // Available categories based on device type filter
  const availableCategories = getCategoriesByDeviceType(deviceTypeFilter);

  const filteredModels = (models || []).filter(model => {
    const matchesSearch = 
      model.brand.toLowerCase().includes(search.toLowerCase()) ||
      model.model.toLowerCase().includes(search.toLowerCase()) ||
      (model.full_name?.toLowerCase().includes(search.toLowerCase()));
    
    const modelDeviceType = (model as any).device_type || getDeviceTypeForCategory(model.machine_category || "");
    const matchesDeviceType = deviceTypeFilter === "all" || modelDeviceType === deviceTypeFilter;
    const matchesCategory = categoryFilter === "all" || model.machine_category === categoryFilter;
    const matchesBrand = brandFilter === "all" || model.brand === brandFilter;
    
    return matchesSearch && matchesDeviceType && matchesCategory && matchesBrand;
  });

  const totalModels = models?.length || 0;
  const activeModels = models?.filter(m => m.is_active).length || 0;
  const totalMachines = models?.reduce((acc, m) => acc + (m.machines_count || 0), 0) || 0;

  // When device type changes in filter, reset category filter
  const handleDeviceTypeFilterChange = (value: string) => {
    setDeviceTypeFilter(value as DeviceType | "all");
    setCategoryFilter("all");
  };

  // When device type changes in creation dialog, reset printing-specific fields
  const handleNewModelDeviceTypeChange = (value: string) => {
    const dt = value as DeviceType;
    setNewModel({ 
      ...newModel, 
      device_type: dt,
      machine_category: "",
      // Reset printing-specific fields if not printing
      ...(dt !== "printing" ? { technology: "", format: "", is_color: false } : {}),
    });
  };

  const handleCreateModel = async () => {
    if (!currentCompany?.id || !newModel.brand || !newModel.model) return;

    await createModel.mutateAsync({
      ...newModel,
      company_id: currentCompany.id,
      is_active: true,
    } as any);

    setIsDialogOpen(false);
    setNewModel({
      brand: "",
      model: "",
      full_name: "",
      technology: "",
      format: "",
      is_color: false,
      machine_category: "",
      device_type: "printing",
      usage_type: "",
      technical_notes: "",
    });
  };

  const newModelCategories = getCategoriesByDeviceType(newModel.device_type);

  return (
    <>
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Modelli Macchina</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Catalogo modelli e configurazioni tecniche
            </p>
          </div>
          <Button onClick={() => setIsDialogOpen(true)} size="sm" className="w-full sm:w-auto sm:size-default">
            <Plus className="w-4 h-4 mr-2" />
            Nuovo Modello
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {[
            { label: "Modelli", value: totalModels, icon: Package, color: "bg-primary/10 text-primary" },
            { label: "Attivi", value: activeModels, icon: Package, color: "bg-green-500/10 text-green-600 dark:text-green-400" },
            { label: "MIF", value: totalMachines, icon: Printer, color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
            { label: "Brand", value: brands.length, icon: Filter, color: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
          ].map(stat => (
            <Card key={stat.label} className="border-border/50">
              <CardContent className="p-2.5 sm:p-4 text-center">
                <div className={cn("w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center mx-auto mb-1", stat.color.split(" ")[0])}>
                  <stat.icon className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4", stat.color.split(" ").slice(1).join(" "))} />
                </div>
                <p className="text-lg sm:text-2xl font-bold leading-tight">{stat.value}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground">{stat.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters + View Toggle */}
        <div className="flex flex-col gap-2 sm:gap-3">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Cerca per brand, modello..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2 items-center flex-wrap">
            <Select value={deviceTypeFilter} onValueChange={handleDeviceTypeFilterChange}>
              <SelectTrigger className="flex-1 sm:w-40 sm:flex-none text-xs sm:text-sm">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                {DEVICE_TYPES.map(dt => (
                  <SelectItem key={dt.value} value={dt.value}>
                    {dt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="flex-1 sm:w-44 sm:flex-none text-xs sm:text-sm">
                <Filter className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte le categorie</SelectItem>
                {availableCategories.map(cat => (
                  <SelectItem key={cat.value} value={cat.value}>
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={brandFilter} onValueChange={setBrandFilter}>
              <SelectTrigger className="flex-1 sm:w-44 sm:flex-none text-xs sm:text-sm">
                <SelectValue placeholder="Tutti i brand" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i brand</SelectItem>
                {brands.map(brand => (
                  <SelectItem key={brand} value={brand}>
                    {brand}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex border rounded-md flex-shrink-0">
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="icon"
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-r-none"
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Button>
              <Button
                variant={viewMode === "table" ? "secondary" : "ghost"}
                size="icon"
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-l-none"
                onClick={() => setViewMode("table")}
              >
                <List className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Results count */}
        <p className="text-sm text-muted-foreground">
          {filteredModels.length} modell{filteredModels.length === 1 ? "o" : "i"} trovati
        </p>

        {/* Content */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
              <Card key={i} className="border-border/50">
                <CardContent className="p-5">
                  <Skeleton className="h-5 w-3/4 mb-2" />
                  <Skeleton className="h-4 w-1/2 mb-4" />
                  <div className="flex gap-2 mb-3">
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="h-5 w-16" />
                  </div>
                  <Skeleton className="h-4 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredModels.length === 0 ? (
          <Card className="border-dashed border-2">
            <CardContent className="py-16 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                <Printer className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-1">Nessun modello trovato</h3>
              <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
                {search || categoryFilter !== "all" || brandFilter !== "all" || deviceTypeFilter !== "all"
                  ? "Prova a modificare i filtri di ricerca"
                  : "Inizia creando il primo modello macchina per il tuo catalogo"}
              </p>
              {!search && categoryFilter === "all" && brandFilter === "all" && deviceTypeFilter === "all" && (
                <Button onClick={() => setIsDialogOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Crea Modello
                </Button>
              )}
            </CardContent>
          </Card>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {filteredModels.map(model => (
              <ModelCard 
                key={model.id} 
                model={model} 
                onClick={() => navigate(`/modelli/${model.id}`)}
              />
            ))}
          </div>
        ) : (
          <Card className="border-border/50 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Brand</TableHead>
                  <TableHead>Modello</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="hidden md:table-cell">Dettagli</TableHead>
                  <TableHead className="text-right">MIF</TableHead>
                  <TableHead>Stato</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredModels.map(model => {
                  const deviceType = (model as any).device_type || getDeviceTypeForCategory(model.machine_category || "");
                  const isPrinting = deviceType === "printing";
                  const DeviceTypeInfo = DEVICE_TYPES.find(d => d.value === deviceType);
                  
                  return (
                    <TableRow 
                      key={model.id} 
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigate(`/modelli/${model.id}`)}
                    >
                      <TableCell className="font-medium">{model.brand}</TableCell>
                      <TableCell>{model.model}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {DeviceTypeInfo?.label || deviceType}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {model.machine_category && (
                          <Badge className={cn("text-xs", CATEGORY_COLORS[model.machine_category] || "")}>
                            {getCategoryLabel(model.machine_category)}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex gap-1.5">
                          {isPrinting && model.format && (
                            <Badge variant="outline" className="text-xs">
                              {model.format}
                            </Badge>
                          )}
                          {isPrinting && model.technology && (
                            <Badge variant="outline" className="text-xs">
                              {model.technology}
                            </Badge>
                          )}
                          {isPrinting && model.is_color && (
                            <Badge variant="outline" className="text-xs">
                              <Palette className="w-3 h-3 mr-1" /> Colore
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">{model.machines_count || 0}</TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline"
                          className={cn(
                            "text-xs",
                            model.is_active 
                              ? "border-green-500/50 text-green-700 dark:text-green-400" 
                              : "border-muted text-muted-foreground"
                          )}
                        >
                          {model.is_active ? "Attivo" : "Inattivo"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      {/* Create Model Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nuovo Modello</DialogTitle>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            {/* Device Type selector */}
            <div className="space-y-2">
              <Label>Tipo Dispositivo</Label>
              <div className="grid grid-cols-4 gap-2">
                {DEVICE_TYPES.filter(d => d.value !== "all").map(dt => {
                  const Icon = dt.icon!;
                  const isActive = newModel.device_type === dt.value;
                  return (
                    <Button
                      key={dt.value}
                      type="button"
                      variant={isActive ? "default" : "outline"}
                      size="sm"
                      className="flex flex-col h-auto py-3 gap-1"
                      onClick={() => handleNewModelDeviceTypeChange(dt.value)}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-xs">{dt.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="brand">Brand *</Label>
                <Input
                  id="brand"
                  value={newModel.brand}
                  onChange={(e) => setNewModel({ ...newModel, brand: e.target.value })}
                  placeholder="es. Kyocera"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="model">Modello *</Label>
                <Input
                  id="model"
                  value={newModel.model}
                  onChange={(e) => setNewModel({ ...newModel, model: e.target.value })}
                  placeholder="es. TASKalfa 3554ci"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="full_name">Nome Completo</Label>
              <Input
                id="full_name"
                value={newModel.full_name}
                onChange={(e) => setNewModel({ ...newModel, full_name: e.target.value })}
                placeholder="es. Kyocera TASKalfa 3554ci Multifunzione A3 Colore"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select
                  value={newModel.machine_category}
                  onValueChange={(value) => setNewModel({ ...newModel, machine_category: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {newModelCategories.map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Printing-specific: Technology */}
              {newModel.device_type === "printing" && (
                <div className="space-y-2">
                  <Label>Tecnologia</Label>
                  <Select
                    value={newModel.technology}
                    onValueChange={(value) => setNewModel({ ...newModel, technology: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona tecnologia" />
                    </SelectTrigger>
                    <SelectContent>
                      {TECHNOLOGIES.map(tech => (
                        <SelectItem key={tech.value} value={tech.value}>
                          {tech.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Printing-specific: Format + Color */}
            {newModel.device_type === "printing" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Formato</Label>
                  <Select
                    value={newModel.format}
                    onValueChange={(value) => setNewModel({ ...newModel, format: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona formato" />
                    </SelectTrigger>
                    <SelectContent>
                      {FORMATS.map(fmt => (
                        <SelectItem key={fmt.value} value={fmt.value}>
                          {fmt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Colore</Label>
                  <div className="flex items-center space-x-2 pt-2">
                    <Switch
                      checked={newModel.is_color}
                      onCheckedChange={(checked) => setNewModel({ ...newModel, is_color: checked })}
                    />
                    <span className="text-sm text-muted-foreground">
                      {newModel.is_color ? "Colore" : "Monocromatico"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="technical_notes">Note Tecniche</Label>
              <Textarea
                id="technical_notes"
                value={newModel.technical_notes}
                onChange={(e) => setNewModel({ ...newModel, technical_notes: e.target.value })}
                placeholder="Note e informazioni tecniche aggiuntive..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleCreateModel}
              disabled={!newModel.brand || !newModel.model || createModel.isPending}
            >
              {createModel.isPending ? "Creazione..." : "Crea Modello"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Model Card Component
function ModelCard({ model, onClick }: { model: MachineModel; onClick: () => void }) {
  const categoryColor = CATEGORY_COLORS[model.machine_category || ""] || "";
  const deviceType = (model as any).device_type || getDeviceTypeForCategory(model.machine_category || "");
  const isPrinting = deviceType === "printing";
  const CategoryIcon = getCategoryIcon(model.machine_category || "");

  return (
    <Card 
      className="cursor-pointer hover:shadow-lg hover:border-primary/30 transition-all duration-200 group border-border/50"
      onClick={onClick}
    >
      <CardContent className="p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-3 gap-1">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm sm:text-base leading-snug group-hover:text-primary transition-colors break-words">
              {model.brand} {model.model}
            </h3>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 line-clamp-1">
              {model.full_name || `${model.brand} ${model.model}`}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-0.5" />
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {model.machine_category && (
            <Badge className={cn("text-[11px] px-2 py-0.5 font-medium", categoryColor)}>
              {getCategoryLabel(model.machine_category)}
            </Badge>
          )}
          {isPrinting && model.format && (
            <Badge variant="outline" className="text-[11px] px-2 py-0.5">
              <FileType className="w-3 h-3 mr-1" />
              {model.format}
            </Badge>
          )}
          {isPrinting && model.is_color && (
            <Badge variant="outline" className="text-[11px] px-2 py-0.5">
              <Palette className="w-3 h-3 mr-1" />
              Colore
            </Badge>
          )}
          {isPrinting && model.technology && (
            <Badge variant="outline" className="text-[11px] px-2 py-0.5">
              <Cpu className="w-3 h-3 mr-1" />
              {model.technology}
            </Badge>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-border/50">
          <span className="text-xs text-muted-foreground flex items-center gap-1.5">
            <CategoryIcon className="w-3.5 h-3.5" />
            <span className="font-medium text-foreground">{model.machines_count || 0}</span> macchine
          </span>
          <Badge 
            variant="outline"
            className={cn(
              "text-[11px] px-2 py-0.5",
              model.is_active 
                ? "border-green-500/50 bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400 dark:border-green-800" 
                : "text-muted-foreground"
            )}
          >
            {model.is_active ? "Attivo" : "Inattivo"}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
