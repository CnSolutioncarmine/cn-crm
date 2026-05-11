import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Printer, 
  RefreshCw, 
  Map,
  LayoutGrid,
  List,
  Download,
  Bell,
  ShoppingCart,
  BarChart3,
  TrendingUp,
  Plus,
  Settings,
  Shield,
  DollarSign,
  Lightbulb,
  Calendar,
  Target,
  Cog,
  FileDown,
  MapPin
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useMPSFleetStats, useMPSFleetDevicesWithLocation, FleetDevice } from "@/hooks/useMPSFleetStats";
import { FleetKPICards } from "@/components/mps/FleetKPICards";
import { FleetDeviceFilters, FleetFilters, applyFleetFilters } from "@/components/mps/FleetDeviceFilters";
import { FleetMap } from "@/components/mps/FleetMap";
import { FleetDeviceTable } from "@/components/mps/FleetDeviceTable";
import { TonerOrdersTab } from "@/components/mps/TonerOrdersTab";
import { AlertCenterTab } from "@/components/mps/AlertCenterTab";
import { FleetPredictiveAnalytics } from "@/components/mps/FleetPredictiveAnalytics";
import { FleetReportsTab } from "@/components/mps/FleetReportsTab";
import { FleetQuickActions } from "@/components/mps/FleetQuickActions";
import { FleetReportTab } from "@/components/mps/FleetReportTab";
import { FleetBenchmarkTab } from "@/components/mps/FleetBenchmarkTab";
import { FleetBulkActions } from "@/components/mps/FleetBulkActions";
import { CreateTonerOrderDialog } from "@/components/mps/CreateTonerOrderDialog";
import { AlertConfigPanel } from "@/components/mps/AlertConfigPanel";
import { FleetSLAMonitoring } from "@/components/mps/FleetSLAMonitoring";
import { FleetCostAnalysis } from "@/components/mps/FleetCostAnalysis";
import { FleetOptimizationTab } from "@/components/mps/FleetOptimizationTab";
import { FleetExportDialog } from "@/components/mps/FleetExportDialog";
import { FleetLifecycleTab } from "@/components/mps/FleetLifecycleTab";
import { FleetNotificationsPanel } from "@/components/mps/FleetNotificationsPanel";
import { FleetSettingsPanel } from "@/components/mps/FleetSettingsPanel";
import { FleetExportImportPanel } from "@/components/mps/FleetExportImportPanel";
import { FleetMapTab } from "@/components/mps/FleetMapTab";
import { useQueryClient } from "@tanstack/react-query";

export default function MPSFleetDashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [viewMode, setViewMode] = useState<"map" | "grid" | "list">("map");
  const [filters, setFilters] = useState<FleetFilters>({
    search: "",
    status: "all",
    tonerLevel: "all",
    client: "all",
    model: "all",
  });
  const [selectedDevices, setSelectedDevices] = useState<FleetDevice[]>([]);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [alertConfigOpen, setAlertConfigOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const queryClient = useQueryClient();
  const { stats, devices: rawDevices, isLoading: isLoadingStats } = useMPSFleetStats();
  const { devices, isLoading: isLoadingDevices } = useMPSFleetDevicesWithLocation();

  const isLoading = isLoadingStats || isLoadingDevices;

  // Apply filters using the helper function
  const filteredDevices = applyFleetFilters(devices, filters);

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["mps-devices"] });
    queryClient.invalidateQueries({ queryKey: ["mps-fleet-devices"] });
    queryClient.invalidateQueries({ queryKey: ["all-mps-devices-cache"] });
    queryClient.invalidateQueries({ queryKey: ["toner-orders"] });
    queryClient.invalidateQueries({ queryKey: ["mps-alert-logs"] });
  };

  const handleExport = () => {
    setExportOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Printer className="h-6 w-6 text-primary" />
            Fleet Dashboard
          </h1>
          <p className="text-muted-foreground">
            Gestione centralizzata flotta stampanti MPS
          </p>
        </div>
        <div className="flex items-center gap-2">
          <FleetNotificationsPanel devices={devices} />
          <Button variant="outline" size="sm" onClick={() => setCreateOrderOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Ordine
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAlertConfigOpen(true)}>
            <Settings className="h-4 w-4 mr-2" />
            Alert
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-2" />
            Esporta
          </Button>
          <Button onClick={handleRefresh} disabled={isLoading}>
            <RefreshCw className={cn("h-4 w-4 mr-2", isLoading && "animate-spin")} />
            Aggiorna
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-13 lg:w-auto lg:inline-flex">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4" />
            <span className="hidden sm:inline">Panoramica</span>
          </TabsTrigger>
          <TabsTrigger value="map" className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            <span className="hidden sm:inline">Mappa</span>
          </TabsTrigger>
          <TabsTrigger value="orders" className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Ordini</span>
          </TabsTrigger>
          <TabsTrigger value="alerts" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            <span className="hidden sm:inline">Alert</span>
          </TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            <span className="hidden sm:inline">Predittivo</span>
          </TabsTrigger>
          <TabsTrigger value="sla" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">SLA</span>
          </TabsTrigger>
          <TabsTrigger value="costs" className="flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            <span className="hidden sm:inline">Costi</span>
          </TabsTrigger>
          <TabsTrigger value="optimize" className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4" />
            <span className="hidden sm:inline">Ottimizza</span>
          </TabsTrigger>
          <TabsTrigger value="lifecycle" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            <span className="hidden sm:inline">Ciclo Vita</span>
          </TabsTrigger>
          <TabsTrigger value="benchmark" className="flex items-center gap-2">
            <Target className="h-4 w-4" />
            <span className="hidden sm:inline">Benchmark</span>
          </TabsTrigger>
          <TabsTrigger value="reports" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Report</span>
          </TabsTrigger>
          <TabsTrigger value="export" className="flex items-center gap-2">
            <FileDown className="h-4 w-4" />
            <span className="hidden sm:inline">Export</span>
          </TabsTrigger>
          <TabsTrigger value="settings" className="flex items-center gap-2">
            <Cog className="h-4 w-4" />
            <span className="hidden sm:inline">Config</span>
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* KPI Cards */}
          <FleetKPICards stats={stats} isLoading={isLoadingStats} />

          {/* Quick Actions */}
          <FleetQuickActions 
            devices={devices} 
            stats={stats}
            onCreateOrder={() => setCreateOrderOpen(true)}
            onConfigureAlerts={() => setAlertConfigOpen(true)}
            onExport={handleExport}
            onRefresh={handleRefresh}
          />

          {/* Bulk Actions */}
          {selectedDevices.length > 0 && (
            <FleetBulkActions
              selectedDevices={selectedDevices}
              onClearSelection={() => setSelectedDevices([])}
            />
          )}

          {/* Filters and View Toggle */}
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <FleetDeviceFilters
                filters={filters}
                onFiltersChange={setFilters}
                devices={devices}
                onExportPdf={handleExport}
                onExportExcel={handleExport}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={viewMode === "map" ? "default" : "outline"}
                size="icon"
                onClick={() => setViewMode("map")}
              >
                <Map className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "grid" ? "default" : "outline"}
                size="icon"
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "outline"}
                size="icon"
                onClick={() => setViewMode("list")}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Content based on view mode */}
          {viewMode === "map" && (
            <FleetMap devices={filteredDevices} />
          )}

          {viewMode === "grid" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredDevices.map((device) => (
                <Card key={device.id} className="hover:border-primary/50 transition-colors">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium truncate">
                        {device.product_model || device.serial_number}
                      </CardTitle>
                      <div className={cn(
                        "w-2 h-2 rounded-full",
                        device.is_offline ? "bg-red-500" : "bg-green-500"
                      )} />
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {device.customer_description || device.client_name}
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="text-xs text-muted-foreground">
                        S/N: {device.serial_number}
                      </div>
                      <div className="flex gap-1">
                        {[
                          { color: "bg-gray-800", level: device.toner_black },
                          { color: "bg-cyan-500", level: device.toner_cyan },
                          { color: "bg-pink-500", level: device.toner_magenta },
                          { color: "bg-yellow-400", level: device.toner_yellow },
                        ].map((toner, idx) => (
                          toner.level !== null && toner.level !== undefined && (
                            <div key={idx} className="flex-1">
                              <div className="h-1 bg-muted rounded-full overflow-hidden">
                                <div 
                                  className={cn(toner.color, "h-full transition-all")}
                                  style={{ width: `${toner.level}%` }}
                                />
                              </div>
                            </div>
                          )
                        ))}
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Mono: {device.counter_mono?.toLocaleString() ?? "-"}</span>
                        <span>Color: {device.counter_color?.toLocaleString() ?? "-"}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {filteredDevices.length === 0 && !isLoading && (
                <div className="col-span-full text-center py-12 text-muted-foreground">
                  Nessun dispositivo trovato con i filtri selezionati
                </div>
              )}
            </div>
          )}

          {viewMode === "list" && (
            <Card>
              <CardContent className="p-0">
                <FleetDeviceTable 
                  devices={filteredDevices}
                  selectedDevices={selectedDevices}
                  onSelectionChange={setSelectedDevices}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Map Tab */}
        <TabsContent value="map">
          <FleetMapTab devices={devices} isLoading={isLoading} />
        </TabsContent>

        {/* Toner Orders Tab */}
        <TabsContent value="orders">
          <TonerOrdersTab />
        </TabsContent>

        {/* Alerts Tab */}
        <TabsContent value="alerts">
          <AlertCenterTab />
        </TabsContent>

        {/* Predictive Analytics Tab */}
        <TabsContent value="analytics">
          <FleetPredictiveAnalytics devices={devices} isLoading={isLoading} />
        </TabsContent>

        {/* SLA Monitoring Tab */}
        <TabsContent value="sla">
          <FleetSLAMonitoring devices={devices} isLoading={isLoading} />
        </TabsContent>

        {/* Cost Analysis Tab */}
        <TabsContent value="costs">
          <FleetCostAnalysis devices={devices} stats={stats} isLoading={isLoading} />
        </TabsContent>

        {/* Optimization Tab */}
        <TabsContent value="optimize">
          <FleetOptimizationTab devices={devices} stats={stats} isLoading={isLoading} />
        </TabsContent>

        {/* Lifecycle Tab */}
        <TabsContent value="lifecycle">
          <FleetLifecycleTab devices={devices} isLoading={isLoading} />
        </TabsContent>

        {/* Benchmark Tab */}
        <TabsContent value="benchmark">
          <FleetBenchmarkTab devices={devices} stats={stats} isLoading={isLoading} />
        </TabsContent>

        {/* Reports Tab */}
        <TabsContent value="reports">
          <FleetReportsTab devices={devices} stats={stats} isLoading={isLoading} />
        </TabsContent>

        {/* Export Tab */}
        <TabsContent value="export">
          <FleetExportImportPanel devices={devices} isLoading={isLoading} />
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <FleetSettingsPanel isLoading={isLoading} />
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <CreateTonerOrderDialog
        open={createOrderOpen}
        onOpenChange={setCreateOrderOpen}
        devices={devices}
      />
      <AlertConfigPanel
        open={alertConfigOpen}
        onOpenChange={setAlertConfigOpen}
      />
      <FleetExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        devices={filteredDevices}
      />
    </div>
  );
}
