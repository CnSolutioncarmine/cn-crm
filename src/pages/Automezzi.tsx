import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Car, Plus, Fuel, Wrench, Calendar, AlertTriangle, 
  MoreVertical, Edit, Trash2, Gauge, User, FileText, MapPin, BarChart3, MapPinned,
  Trophy, Calculator, Navigation, LayoutDashboard
} from 'lucide-react';
import { format, isBefore, addDays } from 'date-fns';
import { it } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
} from '@/components/ui/dropdown-menu';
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
import { VehicleDetailSheet } from '@/components/vehicles/VehicleDetailSheet';
import { VerizonGPSTab } from '@/components/vehicles/VerizonGPSTab';
import { FleetCostDashboard } from '@/components/fleet/FleetCostDashboard';
import { FleetHistoricalMap } from '@/components/fleet/FleetHistoricalMap';
import { FleetMonthlyPDFReport } from '@/components/fleet/FleetMonthlyPDFReport';
import { TechnicianLeaderboard } from '@/components/fleet/TechnicianLeaderboard';
import { PredictiveMaintenanceAlerts } from '@/components/fleet/PredictiveMaintenanceAlerts';
import { FleetTCODashboard } from '@/components/fleet/FleetTCODashboard';
import { FleetRouteOptimizer } from '@/components/fleet/FleetRouteOptimizer';
import { FleetManagerKPIDashboard } from '@/components/fleet/FleetManagerKPIDashboard';
import { FuelRefillLog } from '@/components/fleet/FuelRefillLog';
import { useVehicles, useDeleteVehicle, Vehicle } from '@/hooks/useVehicles';

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  attivo: { label: 'Attivo', variant: 'default' },
  manutenzione: { label: 'In Manutenzione', variant: 'secondary' },
  dismesso: { label: 'Dismesso', variant: 'destructive' },
};

const fuelTypeLabels: Record<string, string> = {
  benzina: 'Benzina',
  diesel: 'Diesel',
  gpl: 'GPL',
  metano: 'Metano',
  elettrico: 'Elettrico',
  ibrido: 'Ibrido',
};

export default function Automezzi() {
  const navigate = useNavigate();
  const { data: vehicles, isLoading } = useVehicles();
  const deleteVehicle = useDeleteVehicle();
  
  const [detailVehicle, setDetailVehicle] = useState<Vehicle | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [vehicleToDelete, setVehicleToDelete] = useState<string | null>(null);

  const handleEdit = (vehicle: Vehicle) => {
    navigate(`/assistenza/automezzi/${vehicle.id}/modifica`);
  };

  const handleDelete = async () => {
    if (vehicleToDelete) {
      await deleteVehicle.mutateAsync(vehicleToDelete);
      setDeleteDialogOpen(false);
      setVehicleToDelete(null);
    }
  };

  const isExpiringSoon = (date: string | null) => {
    if (!date) return false;
    return isBefore(new Date(date), addDays(new Date(), 30));
  };

  const activeVehicles = vehicles?.filter(v => v.status === 'attivo') || [];
  const totalKm = vehicles?.reduce((acc, v) => acc + (v.current_km || 0), 0) || 0;
  const expiringDocs = vehicles?.filter(v => 
    isExpiringSoon(v.insurance_expiry) || 
    isExpiringSoon(v.tax_expiry) || 
    isExpiringSoon(v.revision_expiry)
  ).length || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Automezzi</h1>
          <p className="text-muted-foreground text-sm">Gestione flotta aziendale</p>
        </div>
        <Button onClick={() => navigate("/assistenza/automezzi/nuovo")}>
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Veicolo
        </Button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="flotta" className="space-y-4">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="flotta">
            <Car className="h-4 w-4 mr-1" />
            Flotta
          </TabsTrigger>
          <TabsTrigger value="gps">
            <MapPin className="h-4 w-4 mr-1" />
            GPS Live
          </TabsTrigger>
          <TabsTrigger value="costi">
            <BarChart3 className="h-4 w-4 mr-1" />
            Costi & Alert
          </TabsTrigger>
          <TabsTrigger value="tco">
            <Calculator className="h-4 w-4 mr-1" />
            TCO
          </TabsTrigger>
          <TabsTrigger value="kpi">
            <LayoutDashboard className="h-4 w-4 mr-1" />
            KPI Manager
          </TabsTrigger>
          <TabsTrigger value="rifornimenti">
            <Fuel className="h-4 w-4 mr-1" />
            Rifornimenti
          </TabsTrigger>
          <TabsTrigger value="percorsi">
            <Navigation className="h-4 w-4 mr-1" />
            Percorsi
          </TabsTrigger>
          <TabsTrigger value="storico">
            <MapPinned className="h-4 w-4 mr-1" />
            Mappa Storica
          </TabsTrigger>
        </TabsList>

        <TabsContent value="flotta" className="space-y-6">
          {/* Stats */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Veicoli Attivi</CardTitle>
                <Car className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{activeVehicles.length}</div>
                <p className="text-xs text-muted-foreground">su {vehicles?.length || 0} totali</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Km Totali</CardTitle>
                <Gauge className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalKm.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">km percorsi</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Scadenze Prossime</CardTitle>
                <AlertTriangle className="h-4 w-4 text-orange-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-500">{expiringDocs}</div>
                <p className="text-xs text-muted-foreground">documenti in scadenza</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">In Manutenzione</CardTitle>
                <Wrench className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {vehicles?.filter(v => v.status === 'manutenzione').length || 0}
                </div>
                <p className="text-xs text-muted-foreground">veicoli</p>
              </CardContent>
            </Card>
          </div>

          {/* Vehicles Table */}
          <Card>
            <CardHeader>
              <CardTitle>Flotta Aziendale</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              ) : vehicles?.length === 0 ? (
                <div className="text-center py-12">
                  <Car className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium">Nessun veicolo</h3>
                  <p className="text-muted-foreground mb-4">Aggiungi il primo veicolo della flotta</p>
                  <Button onClick={() => navigate("/assistenza/automezzi/nuovo")}>
                    <Plus className="h-4 w-4 mr-2" />
                    Nuovo Veicolo
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Targa</TableHead>
                      <TableHead>Veicolo</TableHead>
                      <TableHead>Carburante</TableHead>
                      <TableHead>Km</TableHead>
                      <TableHead>Costo/km</TableHead>
                      <TableHead>Assegnato a</TableHead>
                      <TableHead>Scadenze</TableHead>
                      <TableHead>Stato</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vehicles?.map((vehicle) => (
                      <TableRow 
                        key={vehicle.id} 
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => setDetailVehicle(vehicle)}
                      >
                        <TableCell className="font-mono font-medium">
                          {vehicle.license_plate}
                        </TableCell>
                        <TableCell>
                          <div>
                            <span className="font-medium">{vehicle.brand}</span>
                            <span className="text-muted-foreground"> {vehicle.model}</span>
                          </div>
                          {vehicle.year && (
                            <span className="text-xs text-muted-foreground">{vehicle.year}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Fuel className="h-3 w-3 text-muted-foreground" />
                            <span className="text-sm">{fuelTypeLabels[vehicle.fuel_type] || vehicle.fuel_type}</span>
                          </div>
                        </TableCell>
                        <TableCell>{(vehicle.current_km || 0).toLocaleString()}</TableCell>
                        <TableCell>
                          {vehicle.km_cost ? `€${vehicle.km_cost.toFixed(2)}` : '-'}
                        </TableCell>
                        <TableCell>
                          {vehicle.assigned_employee ? (
                            <div className="flex items-center gap-1">
                              <User className="h-3 w-3 text-muted-foreground" />
                              <span className="text-sm">
                                {vehicle.assigned_employee.first_name} {vehicle.assigned_employee.last_name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-sm">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {isExpiringSoon(vehicle.revision_expiry) && (
                              <Badge variant="outline" className="text-orange-600 border-orange-300 text-xs">
                                Rev.
                              </Badge>
                            )}
                            {isExpiringSoon(vehicle.insurance_expiry) && (
                              <Badge variant="outline" className="text-orange-600 border-orange-300 text-xs">
                                Ass.
                              </Badge>
                            )}
                            {isExpiringSoon(vehicle.tax_expiry) && (
                              <Badge variant="outline" className="text-orange-600 border-orange-300 text-xs">
                                Bollo
                              </Badge>
                            )}
                            {!isExpiringSoon(vehicle.revision_expiry) && 
                             !isExpiringSoon(vehicle.insurance_expiry) && 
                             !isExpiringSoon(vehicle.tax_expiry) && (
                              <span className="text-xs text-muted-foreground">OK</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusConfig[vehicle.status]?.variant || 'outline'}>
                            {statusConfig[vehicle.status]?.label || vehicle.status}
                          </Badge>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleEdit(vehicle)}>
                                <Edit className="h-4 w-4 mr-2" />
                                Modifica
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => {
                                  setVehicleToDelete(vehicle.id);
                                  setDeleteDialogOpen(true);
                                }}
                                className="text-destructive"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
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
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gps">
          <VerizonGPSTab />
        </TabsContent>

        <TabsContent value="costi">
          <FleetCostDashboard />
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <FleetMonthlyPDFReport />
            <PredictiveMaintenanceAlerts />
          </div>
          <div className="mt-6">
            <TechnicianLeaderboard />
          </div>
        </TabsContent>

        <TabsContent value="tco">
          <FleetTCODashboard />
        </TabsContent>

        <TabsContent value="kpi">
          <FleetManagerKPIDashboard />
        </TabsContent>

        <TabsContent value="rifornimenti">
          <FuelRefillLog />
        </TabsContent>

        <TabsContent value="percorsi">
          <FleetRouteOptimizer />
        </TabsContent>

        <TabsContent value="storico">
          <FleetHistoricalMap />
        </TabsContent>
      </Tabs>

      {/* Detail Sheet */}
      <VehicleDetailSheet
        vehicle={detailVehicle}
        onClose={() => setDetailVehicle(null)}
        onEdit={handleEdit}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare il veicolo?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. Tutti i dati relativi al veicolo verranno eliminati.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
