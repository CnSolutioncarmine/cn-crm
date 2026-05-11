import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
import { Label } from "@/components/ui/label";
import { 
  Plus, 
  Search, 
  Package, 
  Wrench, 
  CheckCircle,
  AlertTriangle,
  Loader2,
  Eye,
  Edit,
  MoreHorizontal,
  Filter,
  FileText,
} from "lucide-react";
import { 
  useMachines, 
  type MachineStatus, 
  type Machine, 
  type MachineCategory,
  hasCounters 
} from "@/hooks/useMachines";
import { useClients } from "@/hooks/useClients";
import { useAuthContext } from "@/contexts/AuthContext";
import { MachineFormDialog } from "@/components/macchine/MachineFormDialog";
import { MeterReadingsDialog } from "@/components/meter/MeterReadingsDialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { 
  ALL_CATEGORIES, 
  DEVICE_TYPES, 
  getCategoriesByDeviceType, 
  getCategoryIcon, 
  getCategoryLabel,
  type DeviceType 
} from "@/lib/modelCategories";

const statusConfig: Record<MachineStatus, { label: string; icon: React.ElementType; className: string }> = {
  attiva: { label: "Attivo", icon: CheckCircle, className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  sospesa: { label: "Sospeso", icon: AlertTriangle, className: "bg-amber-500/10 text-amber-500 border-amber-500/20" },
  dismessa: { label: "Dismesso", icon: Wrench, className: "bg-red-500/10 text-red-500 border-red-500/20" },
  in_magazzino: { label: "In Magazzino", icon: Package, className: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
};

// Build categoryConfig dynamically from modelCategories
const categoryConfig: Partial<Record<string, { label: string; icon: React.ElementType; className: string }>> = {};
ALL_CATEGORIES.forEach(cat => {
  const colorMap: Record<string, string> = {
    stampante: "bg-purple-500/10 text-purple-500 border-purple-500/20",
    multifunzione: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    plotter: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20",
    scanner: "bg-teal-500/10 text-teal-500 border-teal-500/20",
    fax: "bg-gray-500/10 text-gray-500 border-gray-500/20",
    computer: "bg-green-500/10 text-green-500 border-green-500/20",
    all_in_one: "bg-cyan-500/10 text-cyan-500 border-cyan-500/20",
    server: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    notebook: "bg-sky-500/10 text-sky-500 border-sky-500/20",
    workstation: "bg-violet-500/10 text-violet-500 border-violet-500/20",
    switch: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    firewall: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    access_point: "bg-lime-500/10 text-lime-500 border-lime-500/20",
    router: "bg-green-500/10 text-green-500 border-green-500/20",
    nas: "bg-stone-500/10 text-stone-500 border-stone-500/20",
    monitor: "bg-pink-500/10 text-pink-500 border-pink-500/20",
    ups: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    proiettore: "bg-fuchsia-500/10 text-fuchsia-500 border-fuchsia-500/20",
    altro: "bg-slate-500/10 text-slate-500 border-slate-500/20",
  };
  categoryConfig[cat.value] = {
    label: cat.label,
    icon: cat.icon,
    className: colorMap[cat.value] || "bg-slate-500/10 text-slate-500 border-slate-500/20",
  };
});

const typeConfig = {
  colore: { label: "Colore", className: "bg-purple-500/10 text-purple-500 border-purple-500/20" },
  mono: { label: "B/N", className: "bg-gray-500/10 text-gray-500 border-gray-500/20" },
  mfp: { label: "MFP", className: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
};

const ownershipConfig = {
  noleggio: "Noleggio",
  vendita: "Vendita",
  comodato: "Comodato",
  demo: "Demo",
};

export default function Macchine() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deviceTypeFilter, setDeviceTypeFilter] = useState<DeviceType | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [meterDialogOpen, setMeterDialogOpen] = useState(false);

  const { data: allMachines = [], isLoading } = useMachines();
  const { data: myClients = [] } = useClients();

  // Commerciale: filter machines to only those assigned to their clients
  const machines = isCommerciale
    ? (() => {
        const clientIds = new Set(myClients.map(c => c.id));
        return allMachines.filter(m => m.client_id && clientIds.has(m.client_id));
      })()
    : allMachines;

  // Get available categories based on device type filter
  const availableCategories = getCategoriesByDeviceType(deviceTypeFilter);

  const filteredMachines = machines.filter((machine) => {
    const matchesSearch = 
      machine.serial_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      machine.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
      machine.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
      machine.client?.company_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || machine.status === statusFilter;
    const matchesCategory = categoryFilter === "all" || machine.category === categoryFilter;
    const matchesDeviceType = deviceTypeFilter === "all" || 
      availableCategories.some(c => c.value === machine.category);
    
    return matchesSearch && matchesStatus && matchesCategory && matchesDeviceType;
  });

  const stats = {
    totali: machines.length,
    attive: machines.filter(m => m.status === "attiva").length,
    inMagazzino: machines.filter(m => m.status === "in_magazzino").length,
    sospese: machines.filter(m => m.status === "sospesa").length,
  };

  const hasActiveFilters = statusFilter !== "all" || categoryFilter !== "all" || deviceTypeFilter !== "all" || searchTerm;

  const clearFilters = () => {
    setStatusFilter("all");
    setDeviceTypeFilter("all");
    setCategoryFilter("all");
    setSearchTerm("");
  };

  const handleEdit = (machine: Machine) => {
    setEditingMachine(machine);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingMachine(null);
  };

  // Mobile Card Component
  const MachineCard = ({ machine }: { machine: Machine }) => {
    const status = statusConfig[machine.status];
    const category = categoryConfig[machine.category || "stampante"] || categoryConfig["altro"]!;
    const showMeterCounters = hasCounters(machine.category);
    const showColor = showMeterCounters && machine.has_color_counter;
    
    return (
      <Card className="mb-3">
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground font-mono mb-1">{machine.serial_number}</p>
              <h3 className="font-semibold text-base">{machine.brand}</h3>
              <p className="text-sm text-muted-foreground truncate">{machine.model}</p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => navigate(`/macchine/${machine.id}`)}>
                  <Eye className="h-4 w-4 mr-2" />
                  Visualizza
                </DropdownMenuItem>
                {!isCommerciale && (
                  <DropdownMenuItem onClick={() => handleEdit(machine)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Modifica
                  </DropdownMenuItem>
                )}
                {showMeterCounters && (
                  <DropdownMenuItem onClick={() => {
                    setSelectedMachine(machine);
                    setMeterDialogOpen(true);
                  }}>
                    <FileText className="h-4 w-4 mr-2" />
                    Letture
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-wrap gap-2 mb-3">
            <Badge variant="outline" className={category?.className}>
              <category.icon className="h-3 w-3 mr-1" />
              {category?.label}
            </Badge>
            <Badge variant="outline" className={status?.className}>
              <status.icon className="h-3 w-3 mr-1" />
              {status?.label}
            </Badge>
          </div>

          <div className="flex items-center justify-between text-sm">
            <div className="text-muted-foreground">
              {machine.client?.company_name || "Nessun cliente"}
            </div>
            {showMeterCounters && (
              <div className="text-xs">
                <span className="text-muted-foreground">BN: </span>
                <span className="font-medium">{machine.current_counter_bw?.toLocaleString() || 0}</span>
                {showColor && (
                  <>
                    <span className="text-muted-foreground ml-2">COL: </span>
                    <span className="font-medium">{machine.current_counter_color?.toLocaleString() || 0}</span>
                  </>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Totale MIF
            </CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
            <div className="text-xl md:text-2xl font-bold">{stats.totali}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Attivi
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-emerald-500">{stats.attive}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Magazzino
            </CardTitle>
            <Package className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-blue-500">{stats.inMagazzino}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Sospesi
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-amber-500">{stats.sospese}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      {isCompact ? (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button 
            variant="outline" 
            size="icon"
            onClick={() => setShowFilters(true)}
            className="relative"
          >
            <Filter className="h-4 w-4" />
            {hasActiveFilters && (
              <span className="absolute -top-1 -right-1 h-2 w-2 bg-primary rounded-full" />
            )}
          </Button>
          {!isCommerciale && (
            <Button size="icon" onClick={() => setIsFormOpen(true)}>
              <Plus className="h-4 w-4" />
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca per seriale, marca, modello, cliente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Stato" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti gli stati</SelectItem>
              <SelectItem value="attiva">Attivo</SelectItem>
              <SelectItem value="in_magazzino">In Magazzino</SelectItem>
              <SelectItem value="sospesa">Sospeso</SelectItem>
              <SelectItem value="dismessa">Dismesso</SelectItem>
            </SelectContent>
          </Select>
          <Select value={deviceTypeFilter} onValueChange={(v) => { setDeviceTypeFilter(v as DeviceType | "all"); setCategoryFilter("all"); }}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              {DEVICE_TYPES.map(dt => (
                <SelectItem key={dt.value} value={dt.value}>{dt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte le categorie</SelectItem>
              {availableCategories.map(cat => (
                <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!isCommerciale && (
            <Button className="gap-2" onClick={() => setIsFormOpen(true)}>
              <Plus className="h-4 w-4" />
              Nuovo Articolo
            </Button>
          )}
        </div>
      )}

      {/* Content */}
      {isCompact ? (
        // Mobile Card View
        <div className="space-y-3">
          {filteredMachines.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <Package className="h-12 w-12 mb-4 opacity-50" />
                <p>Nessun articolo trovato</p>
                {machines.length === 0 && !isCommerciale && (
                  <Button onClick={() => setIsFormOpen(true)} variant="link" className="mt-2">
                    Aggiungi il primo articolo
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            filteredMachines.map((machine) => (
              <MachineCard key={machine.id} machine={machine} />
            ))
          )}
        </div>
      ) : (
        // Desktop Table
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Seriale</TableHead>
                  <TableHead>Marca / Modello</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Proprietà</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Contatori</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="w-24">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMachines.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      {machines.length === 0 
                        ? "Nessun articolo presente. Clicca 'Nuovo Articolo' per aggiungerne uno."
                        : "Nessun risultato trovato per i filtri selezionati."
                      }
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMachines.map((machine) => {
                    const status = statusConfig[machine.status];
                    const category = categoryConfig[machine.category || "stampante"] || categoryConfig["altro"]!;
                    const showMeterCounters = hasCounters(machine.category);
                    const showColor = showMeterCounters && machine.has_color_counter;
                    
                    return (
                      <TableRow 
                        key={machine.id} 
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => navigate(`/macchine/${machine.id}`)}
                      >
                        <TableCell className="font-mono font-medium">{machine.serial_number}</TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{machine.brand}</div>
                            <div className="text-sm text-muted-foreground">{machine.model}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={category?.className}>
                            <category.icon className="h-3 w-3 mr-1" />
                            {category?.label}
                          </Badge>
                        </TableCell>
                        <TableCell>{ownershipConfig[machine.ownership]}</TableCell>
                        <TableCell>{machine.client?.company_name || "-"}</TableCell>
                        <TableCell>
                          {showMeterCounters ? (
                            <div className="text-sm">
                              <div>BN: {machine.current_counter_bw?.toLocaleString() || 0}</div>
                              {showColor && (
                                <div className="text-muted-foreground">COL: {machine.current_counter_color?.toLocaleString() || 0}</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={status?.className}>
                            <status.icon className="h-3 w-3 mr-1" />
                            {status?.label}
                          </Badge>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <div className="flex gap-1">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8"
                              onClick={() => navigate(`/macchine/${machine.id}`)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {!isCommerciale && (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8"
                                onClick={() => handleEdit(machine)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                            )}
                            {showMeterCounters && (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8"
                                onClick={() => {
                                  setSelectedMachine(machine);
                                  setMeterDialogOpen(true);
                                }}
                              >
                                <FileText className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Mobile Filter Drawer */}
      <Drawer open={showFilters} onOpenChange={setShowFilters}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Filtri</DrawerTitle>
          </DrawerHeader>
          <div className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>Stato</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutti gli stati" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti gli stati</SelectItem>
                  <SelectItem value="attiva">Attivo</SelectItem>
                  <SelectItem value="in_magazzino">In Magazzino</SelectItem>
                  <SelectItem value="sospesa">Sospeso</SelectItem>
                  <SelectItem value="dismessa">Dismesso</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tipo Dispositivo</Label>
              <Select value={deviceTypeFilter} onValueChange={(v) => { setDeviceTypeFilter(v as DeviceType | "all"); setCategoryFilter("all"); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutti i tipi" />
                </SelectTrigger>
                <SelectContent>
                  {DEVICE_TYPES.map(dt => (
                    <SelectItem key={dt.value} value={dt.value}>{dt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutte le categorie" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutte le categorie</SelectItem>
                  {availableCategories.map(cat => (
                    <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DrawerFooter>
            <Button onClick={() => setShowFilters(false)}>Applica</Button>
            {hasActiveFilters && (
              <Button variant="outline" onClick={() => { clearFilters(); setShowFilters(false); }}>
                Pulisci filtri
              </Button>
            )}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <MachineFormDialog 
        open={isFormOpen} 
        onOpenChange={handleCloseForm}
        machine={editingMachine}
      />

      <MeterReadingsDialog
        open={meterDialogOpen}
        onOpenChange={setMeterDialogOpen}
        machine={selectedMachine}
      />

      {/* Mobile FAB */}
      {isMobile && !isCommerciale && (
        <Button
          size="lg"
          className="fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-50"
          onClick={() => setIsFormOpen(true)}
        >
          <Plus className="h-6 w-6" />
        </Button>
      )}
    </div>
  );
}
