import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { 
  Download, 
  Upload, 
  FileSpreadsheet, 
  FileText, 
  Database,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileJson,
  Printer,
  BarChart3,
  Package,
  History
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";

interface FleetExportImportPanelProps {
  devices: FleetDevice[];
  isLoading?: boolean;
}

type ExportFormat = "xlsx" | "csv" | "pdf" | "json";
type DataScope = "devices" | "counters" | "supplies" | "alerts" | "all";

interface ExportJob {
  id: string;
  name: string;
  format: ExportFormat;
  scope: DataScope;
  status: "pending" | "processing" | "completed" | "error";
  progress: number;
  createdAt: Date;
  completedAt?: Date;
  downloadUrl?: string;
}

export function FleetExportImportPanel({ devices, isLoading }: FleetExportImportPanelProps) {
  const [exportFormat, setExportFormat] = useState<ExportFormat>("xlsx");
  const [dataScope, setDataScope] = useState<DataScope>("all");
  const [includeHistory, setIncludeHistory] = useState(false);
  const [dateRange, setDateRange] = useState("last30");
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  
  const [exportJobs, setExportJobs] = useState<ExportJob[]>([
    {
      id: "1",
      name: "Export Completo Fleet",
      format: "xlsx",
      scope: "all",
      status: "completed",
      progress: 100,
      createdAt: new Date(Date.now() - 86400000),
      completedAt: new Date(Date.now() - 86400000 + 30000),
    },
    {
      id: "2",
      name: "Report Consumabili",
      format: "pdf",
      scope: "supplies",
      status: "completed",
      progress: 100,
      createdAt: new Date(Date.now() - 172800000),
      completedAt: new Date(Date.now() - 172800000 + 45000),
    },
  ]);

  const scopeOptions = [
    { value: "all", label: "Tutti i Dati", icon: Database, description: "Dispositivi, contatori, consumabili e alert" },
    { value: "devices", label: "Dispositivi", icon: Printer, description: "Anagrafica e stato dispositivi" },
    { value: "counters", label: "Contatori", icon: BarChart3, description: "Storico letture contatori" },
    { value: "supplies", label: "Consumabili", icon: Package, description: "Livelli toner e consumabili" },
    { value: "alerts", label: "Alert", icon: AlertCircle, description: "Storico notifiche e alert" },
  ];

  const formatOptions = [
    { value: "xlsx", label: "Excel (.xlsx)", icon: FileSpreadsheet },
    { value: "csv", label: "CSV (.csv)", icon: FileText },
    { value: "pdf", label: "PDF (.pdf)", icon: FileText },
    { value: "json", label: "JSON (.json)", icon: FileJson },
  ];

  const handleExport = async () => {
    setIsExporting(true);
    setExportProgress(0);

    try {
      // Simulate export progress
      for (let i = 0; i <= 100; i += 10) {
        await new Promise(resolve => setTimeout(resolve, 200));
        setExportProgress(i);
      }

      const data = devices.map(device => ({
        "Seriale": device.serial_number,
        "Modello": device.product_model,
        "Cliente": device.customer_description,
        "Indirizzo": device.address || "-",
        "Stato": device.is_offline ? "Offline" : "Online",
        "Toner Nero": `${device.toner_black || 0}%`,
        "Toner Ciano": `${device.toner_cyan || 0}%`,
        "Toner Magenta": `${device.toner_magenta || 0}%`,
        "Toner Giallo": `${device.toner_yellow || 0}%`,
        "Copie B/N": device.counter_mono || 0,
        "Copie Colore": device.counter_color || 0,
        "Contatore Totale": (device.counter_mono || 0) + (device.counter_color || 0),
        "Ultimo Contatto": device.last_update || "-",
      }));

      if (exportFormat === "xlsx") {
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Fleet Devices");
        XLSX.writeFile(wb, `fleet_export_${new Date().toISOString().split('T')[0]}.xlsx`);
      } else if (exportFormat === "csv") {
        const ws = XLSX.utils.json_to_sheet(data);
        const csv = XLSX.utils.sheet_to_csv(ws);
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `fleet_export_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else if (exportFormat === "json") {
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `fleet_export_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else if (exportFormat === "pdf") {
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text("Report Fleet MPS", 20, 20);
        doc.setFontSize(10);
        doc.text(`Data: ${new Date().toLocaleDateString('it-IT')}`, 20, 30);
        doc.text(`Totale dispositivi: ${devices.length}`, 20, 40);
        
        let y = 55;
        devices.slice(0, 20).forEach((device, index) => {
          if (y > 270) {
            doc.addPage();
            y = 20;
          }
          doc.text(`${index + 1}. ${device.serial_number} - ${device.product_model} - ${device.customer_description}`, 20, y);
          y += 8;
        });
        
        doc.save(`fleet_export_${new Date().toISOString().split('T')[0]}.pdf`);
      }

      // Add to job history
      const newJob: ExportJob = {
        id: Date.now().toString(),
        name: `Export ${scopeOptions.find(s => s.value === dataScope)?.label}`,
        format: exportFormat,
        scope: dataScope,
        status: "completed",
        progress: 100,
        createdAt: new Date(),
        completedAt: new Date(),
      };
      setExportJobs(prev => [newJob, ...prev]);
      
      toast.success("Export completato con successo!");
    } catch (error) {
      toast.error("Errore durante l'export");
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  const getStatusBadge = (status: ExportJob["status"]) => {
    switch (status) {
      case "completed":
        return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Completato</Badge>;
      case "processing":
        return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">In corso</Badge>;
      case "error":
        return <Badge variant="destructive">Errore</Badge>;
      default:
        return <Badge variant="secondary">In attesa</Badge>;
    }
  };

  const getFormatIcon = (format: ExportFormat) => {
    switch (format) {
      case "xlsx":
        return <FileSpreadsheet className="h-4 w-4 text-green-500" />;
      case "csv":
        return <FileText className="h-4 w-4 text-blue-500" />;
      case "pdf":
        return <FileText className="h-4 w-4 text-red-500" />;
      case "json":
        return <FileJson className="h-4 w-4 text-yellow-500" />;
    }
  };

  if (isLoading) {
    return (
      <Card className="border-border/50 bg-card/50 backdrop-blur">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">Caricamento...</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="export" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="export" className="flex items-center gap-2">
            <Download className="h-4 w-4" />
            Export
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Cronologia
          </TabsTrigger>
        </TabsList>

        <TabsContent value="export" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Export Configuration */}
            <Card className="border-border/50 bg-card/50 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5 text-primary" />
                  Configura Export
                </CardTitle>
                <CardDescription>
                  Seleziona i dati da esportare e il formato desiderato
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Data Scope */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Dati da Esportare</Label>
                  <div className="grid gap-2">
                    {scopeOptions.map((option) => {
                      const Icon = option.icon;
                      return (
                        <div
                          key={option.value}
                          className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                            dataScope === option.value
                              ? "border-primary bg-primary/10"
                              : "border-border/50 hover:border-border"
                          }`}
                          onClick={() => setDataScope(option.value as DataScope)}
                        >
                          <Icon className={`h-5 w-5 ${dataScope === option.value ? "text-primary" : "text-muted-foreground"}`} />
                          <div className="flex-1">
                            <p className="text-sm font-medium">{option.label}</p>
                            <p className="text-xs text-muted-foreground">{option.description}</p>
                          </div>
                          {dataScope === option.value && (
                            <CheckCircle2 className="h-5 w-5 text-primary" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <Separator />

                {/* Format Selection */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Formato File</Label>
                  <Select value={exportFormat} onValueChange={(v) => setExportFormat(v as ExportFormat)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {formatOptions.map((option) => {
                        const Icon = option.icon;
                        return (
                          <SelectItem key={option.value} value={option.value}>
                            <div className="flex items-center gap-2">
                              <Icon className="h-4 w-4" />
                              {option.label}
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                {/* Date Range */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Periodo Dati</Label>
                  <Select value={dateRange} onValueChange={setDateRange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="last7">Ultimi 7 giorni</SelectItem>
                      <SelectItem value="last30">Ultimi 30 giorni</SelectItem>
                      <SelectItem value="last90">Ultimi 90 giorni</SelectItem>
                      <SelectItem value="last365">Ultimo anno</SelectItem>
                      <SelectItem value="all">Tutti i dati</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Options */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Opzioni</Label>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="includeHistory"
                      checked={includeHistory}
                      onCheckedChange={(checked) => setIncludeHistory(checked as boolean)}
                    />
                    <Label htmlFor="includeHistory" className="text-sm">
                      Includi storico letture contatori
                    </Label>
                  </div>
                </div>

                <Separator />

                {/* Export Button */}
                {isExporting ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span>Esportazione in corso...</span>
                      <span>{exportProgress}%</span>
                    </div>
                    <Progress value={exportProgress} className="h-2" />
                  </div>
                ) : (
                  <Button onClick={handleExport} className="w-full" size="lg">
                    <Download className="h-4 w-4 mr-2" />
                    Esporta Dati ({devices.length} dispositivi)
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <div className="space-y-6">
              <Card className="border-border/50 bg-card/50 backdrop-blur">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Database className="h-5 w-5 text-primary" />
                    Riepilogo Dati
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-2">
                        <Printer className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">Dispositivi</span>
                      </div>
                      <Badge variant="secondary">{devices.length}</Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">Letture Contatori</span>
                      </div>
                      <Badge variant="secondary">{devices.length * 12}</Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">Record Consumabili</span>
                      </div>
                      <Badge variant="secondary">{devices.length * 4}</Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">Alert Storici</span>
                      </div>
                      <Badge variant="secondary">{Math.floor(devices.length * 2.5)}</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    Export Programmati
                  </CardTitle>
                  <CardDescription>
                    Configura export automatici periodici
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-6 text-muted-foreground">
                    <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p className="text-sm">Nessun export programmato</p>
                    <Button variant="outline" size="sm" className="mt-3">
                      Programma Export
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-6">
          <Card className="border-border/50 bg-card/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-primary" />
                Cronologia Export
              </CardTitle>
              <CardDescription>
                Visualizza e scarica gli export precedenti
              </CardDescription>
            </CardHeader>
            <CardContent>
              {exportJobs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <FileSpreadsheet className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Nessun export effettuato</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {exportJobs.map((job) => (
                    <div
                      key={job.id}
                      className="flex items-center justify-between p-4 rounded-lg border border-border/50 bg-muted/20"
                    >
                      <div className="flex items-center gap-3">
                        {getFormatIcon(job.format)}
                        <div>
                          <p className="text-sm font-medium">{job.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {job.createdAt.toLocaleDateString('it-IT')} alle{" "}
                            {job.createdAt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {getStatusBadge(job.status)}
                        {job.status === "completed" && (
                          <Button variant="ghost" size="sm">
                            <Download className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
