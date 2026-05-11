import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Filter,
  Truck,
  MapPin,
  Package,
  CheckCircle,
  AlertTriangle,
  MoreHorizontal,
  Map,
  Calendar,
  Phone,
  Navigation,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useShipments, useCompleteShipment, useDeleteShipment, useUpdateShipment, Shipment } from "@/hooks/useShipments";
import { useShippingZones } from "@/hooks/useShippingZones";
import { ShipmentFormDialog } from "@/components/spedizioni/ShipmentFormDialog";
import { DeliveryMap } from "@/components/spedizioni/DeliveryMap";
import { useAuthContext } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";

type DeliveryPriority = "normale" | "urgente";

const DAYS = [
  { value: "lunedi", label: "Lunedì" },
  { value: "martedi", label: "Martedì" },
  { value: "mercoledi", label: "Mercoledì" },
  { value: "giovedi", label: "Giovedì" },
  { value: "venerdi", label: "Venerdì" },
  { value: "sabato", label: "Sabato" },
];

export default function Spedizioni() {
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { canAccessHR } = useAuthContext();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterZona, setFilterZona] = useState<string>("");
  const [filterPriorita, setFilterPriorita] = useState<string>("");
  const [filterGiorno, setFilterGiorno] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  
  // Complete dialog state
  const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
  const [completingShipment, setCompletingShipment] = useState<Shipment | null>(null);
  const [deliveryDate, setDeliveryDate] = useState(format(new Date(), "yyyy-MM-dd"));

  const { data: shipments, isLoading } = useShipments({
    zona_id: filterZona ? parseInt(filterZona) : undefined,
    priorita: filterPriorita as DeliveryPriority | undefined,
    giorno: filterGiorno || undefined,
  });
  const { data: zones } = useShippingZones();
  const completeShipment = useCompleteShipment();
  const deleteShipment = useDeleteShipment();
  const updateShipment = useUpdateShipment();

  const filteredShipments = shipments?.filter((s) =>
    s.cliente.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.citta.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.indirizzo.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleEdit = (shipment: Shipment) => {
    setEditingShipment(shipment);
    setDialogOpen(true);
  };

  const handleCompleteClick = (shipment: Shipment) => {
    setCompletingShipment(shipment);
    setDeliveryDate(format(new Date(), "yyyy-MM-dd"));
    setCompleteDialogOpen(true);
  };

  const handleConfirmComplete = () => {
    if (completingShipment && deliveryDate) {
      completeShipment.mutate({ shipment: completingShipment, deliveryDate });
      setCompleteDialogOpen(false);
      setCompletingShipment(null);
    }
  };

  const handleDelete = (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questa spedizione?")) {
      deleteShipment.mutate(id);
    }
  };

  const clearFilters = () => {
    setFilterZona("");
    setFilterPriorita("");
    setFilterGiorno("");
    setSearchQuery("");
  };

  const hasActiveFilters = filterZona || filterPriorita || filterGiorno || searchQuery;

  // Stats
  const totalShipments = shipments?.length || 0;
  const urgentShipments = shipments?.filter(s => s.priorita === "urgente").length || 0;
  const todayShipments = shipments?.filter(s => {
    const today = new Date();
    const dayNames = ["domenica", "lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato"];
    return s.giorno === dayNames[today.getDay()];
  }).length || 0;

  // Mobile Card Component
  const ShipmentCard = ({ shipment }: { shipment: Shipment }) => {
    const s = shipment as any;
    const isLowLevel = (level: number | null) => level !== null && level <= 15;
    const hasLowToner = isLowLevel(s.toner_nero_livello) || 
                       isLowLevel(s.toner_magenta_livello) || 
                       isLowLevel(s.toner_giallo_livello) || 
                       isLowLevel(s.toner_ciano_livello);

    return (
      <Card className={`mb-3 ${hasLowToner ? "border-l-4 border-l-red-500 bg-red-50/50 dark:bg-red-950/20" : shipment.alert ? "border-l-4 border-l-orange-500" : ""}`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-base truncate">{shipment.cliente}</h3>
              <p className="text-sm text-muted-foreground truncate">
                {shipment.indirizzo}, {shipment.citta}
              </p>
            </div>
            <div className="flex items-center gap-2 ml-2">
              {shipment.priorita === "urgente" && (
                <Badge variant="destructive" className="text-xs">Urgente</Badge>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleEdit(shipment)}>
                    Modifica
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleCompleteClick(shipment)}>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Completa
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => handleDelete(shipment.id)}
                    className="text-destructive"
                  >
                    Elimina
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-3">
            {shipment.shipping_zones && (
              <Badge 
                variant="outline"
                style={{
                  borderColor: shipment.shipping_zones.colore,
                  color: shipment.shipping_zones.colore,
                }}
              >
                {shipment.shipping_zones.nome}
              </Badge>
            )}
            {shipment.giorno && (
              <Badge variant="secondary" className="capitalize text-xs">
                {shipment.giorno}
              </Badge>
            )}
          </div>

          {/* Toner levels for mobile */}
          {s.tipo_spedizione === "toner" && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {s.toner_nero_livello !== null && (
                <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(s.toner_nero_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-gray-400 text-gray-600'}`}>
                  <span className="font-semibold">K</span>
                  <span>{s.toner_nero_livello}%</span>
                </div>
              )}
              {s.toner_magenta_livello !== null && (
                <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(s.toner_magenta_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-pink-400 text-pink-600'}`}>
                  <span className="font-semibold">M</span>
                  <span>{s.toner_magenta_livello}%</span>
                </div>
              )}
              {s.toner_giallo_livello !== null && (
                <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(s.toner_giallo_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-yellow-400 text-yellow-700'}`}>
                  <span className="font-semibold">Y</span>
                  <span>{s.toner_giallo_livello}%</span>
                </div>
              )}
              {s.toner_ciano_livello !== null && (
                <div className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border ${isLowLevel(s.toner_ciano_livello) ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'border-cyan-400 text-cyan-600'}`}>
                  <span className="font-semibold">C</span>
                  <span>{s.toner_ciano_livello}%</span>
                </div>
              )}
            </div>
          )}

          {/* Quick actions */}
          <div className="flex gap-2">
            {shipment.telefono && (
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={() => window.open(`tel:${shipment.telefono}`)}
              >
                <Phone className="h-4 w-4 mr-1" />
                Chiama
              </Button>
            )}
            <Button 
              variant="outline" 
              size="sm" 
              className="flex-1"
              onClick={() => window.open(`https://maps.google.com/?q=${encodeURIComponent(`${shipment.indirizzo}, ${shipment.citta}`)}`)}
            >
              <Navigation className="h-4 w-4 mr-1" />
              Naviga
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <Card>
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center gap-2 md:gap-3">
              <div className="p-1.5 md:p-2 rounded-lg bg-primary/10">
                <Package className="h-4 w-4 md:h-5 md:w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Totale</p>
                <p className="text-xl md:text-2xl font-bold">{totalShipments}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center gap-2 md:gap-3">
              <div className="p-1.5 md:p-2 rounded-lg bg-orange-500/10">
                <AlertTriangle className="h-4 w-4 md:h-5 md:w-5 text-orange-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Urgenti</p>
                <p className="text-xl md:text-2xl font-bold text-orange-500">{urgentShipments}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center gap-2 md:gap-3">
              <div className="p-1.5 md:p-2 rounded-lg bg-green-500/10">
                <Truck className="h-4 w-4 md:h-5 md:w-5 text-green-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Oggi</p>
                <p className="text-xl md:text-2xl font-bold text-green-500">{todayShipments}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3 md:p-4">
            <div className="flex items-center gap-2 md:gap-3">
              <div className="p-1.5 md:p-2 rounded-lg bg-blue-500/10">
                <MapPin className="h-4 w-4 md:h-5 md:w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Zone</p>
                <p className="text-xl md:text-2xl font-bold text-blue-500">{zones?.length || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for List and Map view */}
      <Tabs defaultValue="lista" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <TabsList className="h-9">
            <TabsTrigger value="lista" className="flex items-center gap-1.5 text-xs md:text-sm px-2 md:px-3">
              <Package className="h-3.5 w-3.5 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Lista</span>
            </TabsTrigger>
            <TabsTrigger value="mappa" className="flex items-center gap-1.5 text-xs md:text-sm px-2 md:px-3">
              <Map className="h-3.5 w-3.5 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Mappa</span>
            </TabsTrigger>
          </TabsList>
          
          {/* Mobile: Filter + Add buttons */}
          {isMobile && (
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setShowFilters(true)}
                className="relative"
              >
                <Filter className="h-4 w-4" />
                {hasActiveFilters && (
                  <span className="absolute -top-1 -right-1 h-2 w-2 bg-primary rounded-full" />
                )}
              </Button>
              <Button size="sm" onClick={() => { setEditingShipment(null); setDialogOpen(true); }}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <TabsContent value="lista">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between p-4 md:p-6">
              <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                <Truck className="h-4 w-4 md:h-5 md:w-5" />
                Spedizioni
              </CardTitle>
              {!isMobile && (
                <Button onClick={() => { setEditingShipment(null); setDialogOpen(true); }}>
                  <Plus className="h-4 w-4 mr-2" />
                  Nuova Spedizione
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-4 md:p-6 pt-0 md:pt-0">
              {/* Desktop Filters */}
              {!isMobile && (
                <div className="flex flex-wrap gap-3 mb-6">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Cerca cliente, città, indirizzo..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>

                  <Select value={filterZona || "all"} onValueChange={(val) => setFilterZona(val === "all" ? "" : val)}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="Tutte le zone" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tutte le zone</SelectItem>
                      {zones?.map((zone) => (
                        <SelectItem key={zone.id} value={zone.id.toString()}>
                          <div className="flex items-center gap-2">
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: zone.colore }}
                            />
                            {zone.nome}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterGiorno || "all"} onValueChange={(val) => setFilterGiorno(val === "all" ? "" : val)}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="Tutti i giorni" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tutti i giorni</SelectItem>
                      {DAYS.map((day) => (
                        <SelectItem key={day.value} value={day.value}>
                          {day.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterPriorita || "all"} onValueChange={(val) => setFilterPriorita(val === "all" ? "" : val)}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="Priorità" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tutte</SelectItem>
                      <SelectItem value="normale">Normale</SelectItem>
                      <SelectItem value="urgente">Urgente</SelectItem>
                    </SelectContent>
                  </Select>

                  {hasActiveFilters && (
                    <Button variant="ghost" onClick={clearFilters}>
                      <Filter className="h-4 w-4 mr-2" />
                      Pulisci filtri
                    </Button>
                  )}
                </div>
              )}

              {/* Mobile Search */}
              {isMobile && (
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Cerca..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
              )}

              {/* Content */}
              {isLoading ? (
                <div className="text-center py-8 text-muted-foreground">Caricamento...</div>
              ) : filteredShipments?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Nessuna spedizione trovata
                </div>
              ) : isCompact ? (
                // Mobile Card View
                <div className="space-y-3">
                  {filteredShipments?.map((shipment) => (
                    <ShipmentCard key={shipment.id} shipment={shipment} />
                  ))}
                </div>
              ) : (
                // Desktop Table View
                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Indirizzo</TableHead>
                        <TableHead>Zona</TableHead>
                        <TableHead>Giorno</TableHead>
                        <TableHead>DDT</TableHead>
                        <TableHead>Livelli Toner</TableHead>
                        <TableHead>Priorità</TableHead>
                        <TableHead className="w-[80px]">Azioni</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredShipments?.map((shipment) => {
                        const s = shipment as any;
                        const isLowLevel = (level: number | null) => level !== null && level <= 15;
                        const hasLowToner = isLowLevel(s.toner_nero_livello) || 
                                           isLowLevel(s.toner_magenta_livello) || 
                                           isLowLevel(s.toner_giallo_livello) || 
                                           isLowLevel(s.toner_ciano_livello);
                        
                        return (
                        <TableRow key={shipment.id} className={hasLowToner ? "bg-red-50 dark:bg-red-950/30 border-l-4 border-l-red-500" : shipment.alert ? "bg-orange-50 dark:bg-orange-950/20" : ""}>
                          <TableCell>
                            <div className="font-medium">{shipment.cliente}</div>
                            {shipment.telefono && (
                              <div className="text-xs text-muted-foreground">{shipment.telefono}</div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div>{shipment.indirizzo}</div>
                            <div className="text-xs text-muted-foreground">
                              {shipment.citta} ({shipment.provincia})
                            </div>
                          </TableCell>
                          <TableCell>
                            {shipment.shipping_zones ? (
                              <Badge
                                variant="outline"
                                style={{
                                  borderColor: shipment.shipping_zones.colore,
                                  color: shipment.shipping_zones.colore,
                                }}
                              >
                                {shipment.shipping_zones.nome}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="capitalize">{shipment.giorno || "-"}</TableCell>
                          <TableCell>
                            <Input
                              type="text"
                              value={shipment.ddt || ""}
                              placeholder="N° DDT"
                              className="h-7 w-24 text-xs font-mono"
                              onChange={(e) => {
                                updateShipment.mutate({ id: shipment.id, ddt: e.target.value || null });
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            {s.tipo_spedizione === "toner" ? (
                              <div className="flex flex-wrap gap-1">
                                {s.toner_nero_livello !== null && (
                                  <div className={`text-[10px] px-1 py-0.5 rounded ${isLowLevel(s.toner_nero_livello) ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                                    K:{s.toner_nero_livello}%
                                  </div>
                                )}
                                {s.toner_ciano_livello !== null && (
                                  <div className={`text-[10px] px-1 py-0.5 rounded ${isLowLevel(s.toner_ciano_livello) ? 'bg-red-100 text-red-700' : 'bg-cyan-100 text-cyan-600'}`}>
                                    C:{s.toner_ciano_livello}%
                                  </div>
                                )}
                                {s.toner_magenta_livello !== null && (
                                  <div className={`text-[10px] px-1 py-0.5 rounded ${isLowLevel(s.toner_magenta_livello) ? 'bg-red-100 text-red-700' : 'bg-pink-100 text-pink-600'}`}>
                                    M:{s.toner_magenta_livello}%
                                  </div>
                                )}
                                {s.toner_giallo_livello !== null && (
                                  <div className={`text-[10px] px-1 py-0.5 rounded ${isLowLevel(s.toner_giallo_livello) ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-600'}`}>
                                    Y:{s.toner_giallo_livello}%
                                  </div>
                                )}
                              </div>
                            ) : "-"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={shipment.priorita === "urgente" ? "destructive" : "secondary"}
                            >
                              {shipment.priorita}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleEdit(shipment)}>
                                  Modifica
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleCompleteClick(shipment)}>
                                  <CheckCircle className="h-4 w-4 mr-2" />
                                  Completa
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  onClick={() => handleDelete(shipment.id)}
                                  className="text-destructive"
                                >
                                  Elimina
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mappa" className="space-y-4">
          <DeliveryMap shipments={filteredShipments || []} />
        </TabsContent>
      </Tabs>

      {/* Mobile Filter Drawer */}
      <Drawer open={showFilters} onOpenChange={setShowFilters}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Filtri</DrawerTitle>
          </DrawerHeader>
          <div className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>Zona</Label>
              <Select value={filterZona || "all"} onValueChange={(val) => setFilterZona(val === "all" ? "" : val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutte le zone" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutte le zone</SelectItem>
                  {zones?.map((zone) => (
                    <SelectItem key={zone.id} value={zone.id.toString()}>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: zone.colore }} />
                        {zone.nome}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Giorno</Label>
              <Select value={filterGiorno || "all"} onValueChange={(val) => setFilterGiorno(val === "all" ? "" : val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutti i giorni" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti i giorni</SelectItem>
                  {DAYS.map((day) => (
                    <SelectItem key={day.value} value={day.value}>
                      {day.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Priorità</Label>
              <Select value={filterPriorita || "all"} onValueChange={(val) => setFilterPriorita(val === "all" ? "" : val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutte" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutte</SelectItem>
                  <SelectItem value="normale">Normale</SelectItem>
                  <SelectItem value="urgente">Urgente</SelectItem>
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

      {/* Complete Dialog */}
      <Dialog open={completeDialogOpen} onOpenChange={setCompleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Completa Spedizione</DialogTitle>
            <DialogDescription>
              Conferma la consegna per {completingShipment?.cliente}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Data consegna</Label>
              <Input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteDialogOpen(false)}>
              Annulla
            </Button>
            <Button onClick={handleConfirmComplete}>
              Conferma
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ShipmentFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        shipment={editingShipment}
      />

      {/* Mobile FAB */}
      {isMobile && (
        <Button
          size="lg"
          className="fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-50"
          onClick={() => { setEditingShipment(null); setDialogOpen(true); }}
        >
          <Plus className="h-6 w-6" />
        </Button>
      )}
    </div>
  );
}
