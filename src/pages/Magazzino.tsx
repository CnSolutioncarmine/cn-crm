import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useIsCompact } from "@/hooks/use-tablet";
import { useIsMobile } from "@/hooks/use-mobile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Warehouse, 
  Package, 
  ArrowLeftRight, 
  Search,
  Plus,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  BarChart3,
  Upload,
  MapPin,
  Layers,
  ClipboardCheck,
  ShoppingCart,
  Lock,
  ScanLine,
  Calendar
} from "lucide-react";
import { useMagazzinoData } from "@/hooks/useMagazzinoData";
import { WarehouseList } from "@/components/magazzino/WarehouseList";
import { InventoryTable } from "@/components/magazzino/InventoryTable";
import { StockMovementsTable } from "@/components/magazzino/StockMovementsTable";
import { WarehouseDialog } from "@/components/magazzino/WarehouseDialog";
import { MovementDialog } from "@/components/magazzino/MovementDialog";
import { ExportMovementsButton } from "@/components/magazzino/ExportMovementsButton";
import { ImportMovementsDialog } from "@/components/magazzino/ImportMovementsDialog";
import { ZonesList } from "@/components/magazzino/ZonesList";
import { LotsList } from "@/components/magazzino/LotsList";
import { InventoryCountCard } from "@/components/magazzino/InventoryCountCard";
import { ReorderSuggestionsCard } from "@/components/magazzino/ReorderSuggestionsCard";
import { StockReservationsCard } from "@/components/magazzino/StockReservationsCard";
import { BarcodeScannerDialog } from "@/components/magazzino/BarcodeScannerDialog";
import { useExpiringLots, useReorderSuggestions, useStockReservations } from "@/hooks/useWarehouseAdvanced";

export default function Magazzino() {
  const isCompact = useIsCompact();
  const isMobile = useIsMobile();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isWarehouseDialogOpen, setIsWarehouseDialogOpen] = useState(false);
  const [isMovementDialogOpen, setIsMovementDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  
  const { warehouses, inventory, movements, stats, isLoading } = useMagazzinoData();
  const { data: expiringLots } = useExpiringLots(30);
  const { data: reorderSuggestions } = useReorderSuggestions();
  const { data: activeReservations } = useStockReservations();

  const handleImportMovements = (data: any[]) => {
    console.log('Importing movements:', data);
  };

  const handleBarcodeResult = (result: any) => {
    console.log('Barcode result:', result);
    // Navigate or show details based on result
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Magazzino Evoluto</h1>
            <p className="text-muted-foreground">
              Gestione avanzata inventario, lotti, zone e tracciabilità
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => setIsScannerOpen(true)}>
              <ScanLine className="h-4 w-4 mr-2" />
              Scansiona
            </Button>
            <ExportMovementsButton movements={movements || []} />
            <Button variant="outline" size="sm" onClick={() => setIsImportDialogOpen(true)}>
              <Upload className="h-4 w-4 mr-2" />
              Importa
            </Button>
            <Button variant="outline" onClick={() => setIsMovementDialogOpen(true)}>
              <ArrowLeftRight className="mr-2 h-4 w-4" />
              Nuovo Movimento
            </Button>
            <Button onClick={() => setIsWarehouseDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Nuovo Magazzino
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Magazzini Attivi</CardTitle>
              <Warehouse className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalWarehouses || 0}</div>
              <p className="text-xs text-muted-foreground">
                Ubicazioni attive
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Articoli in Stock</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.totalItems || 0}</div>
              <p className="text-xs text-muted-foreground">
                Valore: €{stats?.totalValue?.toLocaleString() || 0}
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Sotto Scorta</CardTitle>
              <AlertTriangle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{reorderSuggestions?.length || stats?.lowStockCount || 0}</div>
              <p className="text-xs text-muted-foreground">
                Da riordinare
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Lotti in Scadenza</CardTitle>
              <Calendar className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{expiringLots?.length || 0}</div>
              <p className="text-xs text-muted-foreground">
                Prossimi 30 giorni
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Prenotazioni</CardTitle>
              <Lock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{activeReservations?.length || 0}</div>
              <p className="text-xs text-muted-foreground">
                Stock riservato
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="dashboard">
                <BarChart3 className="h-4 w-4 mr-2" />
                Dashboard
              </TabsTrigger>
              <TabsTrigger value="magazzini">
                <Warehouse className="h-4 w-4 mr-2" />
                Magazzini
              </TabsTrigger>
              <TabsTrigger value="zone">
                <MapPin className="h-4 w-4 mr-2" />
                Zone
              </TabsTrigger>
              <TabsTrigger value="inventario">
                <Package className="h-4 w-4 mr-2" />
                Inventario
              </TabsTrigger>
              <TabsTrigger value="lotti">
                <Layers className="h-4 w-4 mr-2" />
                Lotti
              </TabsTrigger>
              <TabsTrigger value="movimenti">
                <ArrowLeftRight className="h-4 w-4 mr-2" />
                Movimenti
              </TabsTrigger>
              <TabsTrigger value="inventari">
                <ClipboardCheck className="h-4 w-4 mr-2" />
                Inventari
              </TabsTrigger>
              <TabsTrigger value="riordini">
                <ShoppingCart className="h-4 w-4 mr-2" />
                Riordini
              </TabsTrigger>
            </TabsList>
            
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca articoli, magazzini..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <TabsContent value="dashboard" className="mt-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                    Articoli Sotto Scorta
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {stats?.lowStockCount === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      Nessun articolo sotto scorta
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {inventory?.filter(i => i.quantity <= (i.min_quantity || 0)).slice(0, 5).map((item) => (
                        <div key={item.id} className="flex items-center justify-between p-3 bg-destructive/10 rounded-lg">
                          <div>
                            <p className="font-medium">{item.consumable?.name}</p>
                            <p className="text-sm text-muted-foreground">{item.warehouse?.name}</p>
                          </div>
                          <Badge variant="destructive">
                            {item.quantity} / {item.min_quantity}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-yellow-600" />
                    Lotti in Scadenza
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {(!expiringLots || expiringLots.length === 0) ? (
                    <p className="text-muted-foreground text-center py-8">
                      Nessun lotto in scadenza
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {expiringLots.slice(0, 5).map((lot) => (
                        <div key={lot.id} className="flex items-center justify-between p-3 bg-yellow-500/10 rounded-lg">
                          <div>
                            <p className="font-medium">{lot.lot_number}</p>
                            <p className="text-sm text-muted-foreground">
                              Scade: {new Date(lot.expiry_date!).toLocaleDateString('it-IT')}
                            </p>
                          </div>
                          <Badge variant="outline" className="text-yellow-600 border-yellow-600">
                            Qtà: {lot.quantity_remaining}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ArrowLeftRight className="h-5 w-5" />
                    Ultimi Movimenti
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {movements?.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      Nessun movimento registrato
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {movements?.slice(0, 5).map((mov) => (
                        <div key={mov.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                          <div className="flex items-center gap-3">
                            {mov.movement_type === 'in' ? (
                              <TrendingUp className="h-4 w-4 text-green-600" />
                            ) : (
                              <TrendingDown className="h-4 w-4 text-red-600" />
                            )}
                            <div>
                              <p className="font-medium">{mov.consumable?.name}</p>
                              <p className="text-sm text-muted-foreground">{mov.warehouse?.name}</p>
                            </div>
                          </div>
                          <Badge variant={mov.movement_type === 'in' ? 'default' : 'secondary'}>
                            {mov.movement_type === 'in' ? '+' : '-'}{mov.quantity}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <StockReservationsCard />
            </div>
          </TabsContent>

          <TabsContent value="magazzini" className="mt-6">
            <WarehouseList 
              warehouses={warehouses || []} 
              isLoading={isLoading}
              searchQuery={searchQuery}
            />
          </TabsContent>

          <TabsContent value="zone" className="mt-6">
            <ZonesList />
          </TabsContent>

          <TabsContent value="inventario" className="mt-6">
            <InventoryTable 
              inventory={inventory || []} 
              isLoading={isLoading}
              searchQuery={searchQuery}
            />
          </TabsContent>

          <TabsContent value="lotti" className="mt-6">
            <LotsList />
          </TabsContent>

          <TabsContent value="movimenti" className="mt-6">
            <StockMovementsTable 
              movements={movements || []} 
              isLoading={isLoading}
              searchQuery={searchQuery}
            />
          </TabsContent>

          <TabsContent value="inventari" className="mt-6">
            <InventoryCountCard />
          </TabsContent>

          <TabsContent value="riordini" className="mt-6">
            <ReorderSuggestionsCard />
          </TabsContent>
        </Tabs>
      </div>

      <WarehouseDialog 
        open={isWarehouseDialogOpen} 
        onOpenChange={setIsWarehouseDialogOpen}
      />
      
      <MovementDialog 
        open={isMovementDialogOpen} 
        onOpenChange={setIsMovementDialogOpen}
      />
      
      <ImportMovementsDialog
        open={isImportDialogOpen}
        onOpenChange={setIsImportDialogOpen}
        onImport={handleImportMovements}
      />

      <BarcodeScannerDialog
        open={isScannerOpen}
        onOpenChange={setIsScannerOpen}
        onScan={handleBarcodeResult}
      />
    </AppLayout>
  );
}
