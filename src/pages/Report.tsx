import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  BarChart3, 
  Download, 
  Users,
  Printer,
  FileText,
  TrendingUp,
  Calendar,
  Loader2
} from "lucide-react";
import { useState } from "react";
import { useEmployees } from "@/hooks/useEmployees";
import { useMonthlyAttendance } from "@/hooks/useAttendance";
import { generateAttendanceReportPdf } from "@/lib/attendanceReportPdf";
import { useToast } from "@/hooks/use-toast";

const reportCategories = [
  {
    title: "Report HR",
    description: "Report relativi al personale e risorse umane",
    icon: Users,
    reports: [
      { id: "presenze_mensili", name: "Presenze Mensili", description: "Riepilogo presenze di tutti i dipendenti" },
      { id: "ore_straordinari", name: "Ore Straordinari", description: "Analisi ore straordinarie per dipendente" },
      { id: "ferie_permessi", name: "Ferie e Permessi", description: "Saldo ferie e permessi utilizzati" },
      { id: "note_spese", name: "Note Spese", description: "Riepilogo rimborsi spese per dipendente" },
    ]
  },
  {
    title: "Report Commerciali",
    description: "Analisi vendite e performance commerciali",
    icon: TrendingUp,
    reports: [
      { id: "preventivi_emessi", name: "Preventivi Emessi", description: "Elenco preventivi per periodo" },
      { id: "tasso_conversione", name: "Tasso Conversione", description: "Analisi conversione preventivi in contratti" },
      { id: "fatturato_cliente", name: "Fatturato per Cliente", description: "Revenue breakdown per cliente" },
      { id: "nuovi_clienti", name: "Nuovi Clienti", description: "Acquisizione clienti nel periodo" },
    ]
  },
  {
    title: "Report Contratti",
    description: "Stato e analisi contratti attivi",
    icon: FileText,
    reports: [
      { id: "contratti_attivi", name: "Contratti Attivi", description: "Elenco completo contratti in corso" },
      { id: "scadenze", name: "Scadenze Imminenti", description: "Contratti in scadenza nei prossimi 90gg" },
      { id: "canoni_mensili", name: "Canoni Mensili", description: "Riepilogo entrate ricorrenti" },
      { id: "rinnovi", name: "Rinnovi", description: "Storico rinnovi contratti" },
    ]
  },
  {
    title: "Report Macchine",
    description: "Analisi parco macchine e manutenzioni",
    icon: Printer,
    reports: [
      { id: "inventario", name: "Inventario Completo", description: "Lista tutte le macchine con dettagli" },
      { id: "manutenzioni", name: "Manutenzioni Programmate", description: "Piano manutenzioni prossimi 30gg" },
      { id: "utilizzo", name: "Report Utilizzo", description: "Statistiche copie e utilizzo macchine" },
      { id: "disponibilita", name: "Disponibilità", description: "Macchine disponibili per noleggio" },
    ]
  },
];

export default function Report() {
  const [periodo, setPeriodo] = useState("ultimo_mese");
  const [formato, setFormato] = useState("pdf");
  const [generating, setGenerating] = useState<string | null>(null);
  const { toast } = useToast();
  
  // Calculate year/month based on period
  const now = new Date();
  const getYearMonth = () => {
    switch (periodo) {
      case "ultimo_mese":
        const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return { year: lastMonth.getFullYear(), month: lastMonth.getMonth() + 1 };
      default:
        return { year: now.getFullYear(), month: now.getMonth() + 1 };
    }
  };
  
  const { year, month } = getYearMonth();
  const { data: employees } = useEmployees();
  const { data: attendanceData } = useMonthlyAttendance(year, month);

  const handleGenerateReport = async (reportId: string) => {
    if (reportId === "presenze_mensili") {
      if (!employees || !attendanceData) {
        toast({
          title: "Dati non disponibili",
          description: "Attendi il caricamento dei dati.",
          variant: "destructive",
        });
        return;
      }
      
      setGenerating(reportId);
      try {
        const activeEmployees = employees.filter(e => e.status === "attivo");
        const mappedEmployees = activeEmployees.map(e => ({
          id: e.id,
          first_name: e.first_name,
          last_name: e.last_name,
          department: e.department,
        }));
        
        const filename = generateAttendanceReportPdf(mappedEmployees, attendanceData, year, month);
        toast({
          title: "Report generato",
          description: `Il file ${filename} è stato scaricato.`,
        });
      } catch (error) {
        toast({
          title: "Errore",
          description: "Impossibile generare il report.",
          variant: "destructive",
        });
      } finally {
        setGenerating(null);
      }
    } else {
      toast({
        title: "In sviluppo",
        description: "Questo report sarà disponibile a breve.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div className="flex gap-4">
          <Select value={periodo} onValueChange={setPeriodo}>
            <SelectTrigger className="w-48">
              <Calendar className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Periodo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="oggi">Oggi</SelectItem>
              <SelectItem value="ultima_settimana">Ultima Settimana</SelectItem>
              <SelectItem value="ultimo_mese">Ultimo Mese</SelectItem>
              <SelectItem value="ultimo_trimestre">Ultimo Trimestre</SelectItem>
              <SelectItem value="ultimo_anno">Ultimo Anno</SelectItem>
              <SelectItem value="personalizzato">Personalizzato</SelectItem>
            </SelectContent>
          </Select>
          <Select value={formato} onValueChange={setFormato}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Formato" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pdf">PDF</SelectItem>
              <SelectItem value="excel">Excel</SelectItem>
              <SelectItem value="csv">CSV</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Report Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {reportCategories.map((category) => (
          <Card key={category.title} className="bg-card border-border">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <category.icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-lg">{category.title}</CardTitle>
                  <CardDescription>{category.description}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {category.reports.map((report) => (
                  <div 
                    key={report.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <div>
                      <p className="font-medium text-sm">{report.name}</p>
                      <p className="text-xs text-muted-foreground">{report.description}</p>
                    </div>
                    <Button 
                      size="sm" 
                      variant="ghost"
                      onClick={() => handleGenerateReport(report.id)}
                      className="gap-2"
                      disabled={generating === report.id}
                    >
                      {generating === report.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      Genera
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Stats */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Statistiche Rapide
          </CardTitle>
          <CardDescription>Panoramica generale del periodo selezionato</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-2xl font-bold text-primary">156</p>
              <p className="text-sm text-muted-foreground">Clienti Attivi</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-2xl font-bold text-emerald-500">89</p>
              <p className="text-sm text-muted-foreground">Contratti Attivi</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-2xl font-bold text-blue-500">€ 24.500</p>
              <p className="text-sm text-muted-foreground">Canoni Mensili</p>
            </div>
            <div className="text-center p-4 rounded-lg bg-muted/50">
              <p className="text-2xl font-bold text-purple-500">12</p>
              <p className="text-sm text-muted-foreground">Dipendenti</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
