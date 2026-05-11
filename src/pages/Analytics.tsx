import { useState } from "react";
import { LineChart, ArrowDownCircle, ArrowUpCircle, FileSpreadsheet, Calendar, Bot, TrendingUp } from "lucide-react";
import { CashFlowSummary } from "@/components/analytics/CashFlowSummary";
import { RevenueChart } from "@/components/analytics/RevenueChart";
import { ContractMetrics } from "@/components/analytics/ContractMetrics";
import { ForecastWidget } from "@/components/analytics/ForecastWidget";
import { TopClientsTable } from "@/components/analytics/TopClientsTable";
import { CashFlowTimeline } from "@/components/analytics/CashFlowTimeline";
import { AnalyticsFilters } from "@/components/analytics/AnalyticsFilters";
import { CostsSummaryWidget } from "@/components/analytics/CostsSummaryWidget";
import { CashFlowEntriesTable } from "@/components/analytics/CashFlowEntriesTable";
import { CashFlowEntryDialog } from "@/components/analytics/CashFlowEntryDialog";
import { IncomeStatementTable } from "@/components/analytics/IncomeStatementTable";
import { IncomeStatementChart } from "@/components/analytics/IncomeStatementChart";
import { EBITDAWidget } from "@/components/analytics/EBITDAWidget";
import { CoachingSessionsList } from "@/components/analytics/CoachingSessionsList";
import { CoachingSessionForm } from "@/components/analytics/CoachingSessionForm";
import { ObjectivesTracker } from "@/components/analytics/ObjectivesTracker";
import { ExcelImportDialog } from "@/components/analytics/ExcelImportDialog";
import { CoachingGuide } from "@/components/analytics/CoachingGuide";
import { AIChatAnalytics } from "@/components/analytics/AIChatAnalytics";
import { PricingAnalyticsDashboard } from "@/components/analytics/PricingAnalyticsDashboard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function Analytics() {
  const [period, setPeriod] = useState("year");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<"income" | "expense">("expense");
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [showBudget, setShowBudget] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [sessionFormOpen, setSessionFormOpen] = useState(false);
  const { toast } = useToast();

  const currentYear = new Date().getFullYear();
  const years = [currentYear + 1, currentYear, currentYear - 1, currentYear - 2, currentYear - 3];

  const handleExport = () => {
    toast({
      title: "Export in corso",
      description: "Il report PDF verrà generato a breve.",
    });
    // TODO: Implement PDF export with jsPDF
  };

  const openAddDialog = (type: "income" | "expense") => {
    setDialogType(type);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <LineChart className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Cash Flow & Analytics</h1>
            <p className="text-sm text-muted-foreground">
              Analisi finanziaria e metriche business
            </p>
          </div>
        </div>
        <AnalyticsFilters
          period={period}
          onPeriodChange={setPeriod}
          onExport={handleExport}
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="dashboard" className="space-y-6">
        <TabsList className="flex w-full overflow-x-auto h-auto gap-1 p-1">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="costs">Gestione Costi</TabsTrigger>
          <TabsTrigger value="income-statement">Conto Economico</TabsTrigger>
          <TabsTrigger value="pricing" className="flex items-center gap-1">
            <TrendingUp className="h-4 w-4" />
            Pricing Intelligence
          </TabsTrigger>
          <TabsTrigger value="ai-chat" className="flex items-center gap-1">
            <Bot className="h-4 w-4" />
            AI Chat
          </TabsTrigger>
          <TabsTrigger value="coaching">Business Coaching</TabsTrigger>
          <TabsTrigger value="guide">Guida</TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard" className="space-y-6">
          {/* KPI Summary Cards */}
          <CashFlowSummary />

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <RevenueChart />
            <ContractMetrics />
          </div>

          {/* Forecast and Top Clients Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ForecastWidget />
            <TopClientsTable />
          </div>

          {/* Timeline */}
          <CashFlowTimeline />
        </TabsContent>

        {/* Costs Management Tab */}
        <TabsContent value="costs" className="space-y-6">
          {/* Costs Summary */}
          <CostsSummaryWidget />

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => openAddDialog("expense")} variant="destructive">
              <ArrowDownCircle className="w-4 h-4 mr-2" />
              Aggiungi Costo
            </Button>
            <Button onClick={() => openAddDialog("income")} className="bg-emerald-600 hover:bg-emerald-700">
              <ArrowUpCircle className="w-4 h-4 mr-2" />
              Aggiungi Entrata
            </Button>
          </div>

          {/* Entries Table */}
          <CashFlowEntriesTable />
        </TabsContent>

        {/* Income Statement Tab */}
        <TabsContent value="income-statement" className="space-y-6">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <Select
                value={selectedYear.toString()}
                onValueChange={(v) => setSelectedYear(parseInt(v))}
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year} value={year.toString()}>
                      {year} {year === currentYear + 1 ? "(Budget)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant={showBudget ? "default" : "outline"}
              size="sm"
              onClick={() => setShowBudget(!showBudget)}
            >
              {showBudget ? "Consuntivo" : "Budget"}
            </Button>
            <div className="flex-1" />
            <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              Importa Excel
            </Button>
          </div>

          {/* EBITDA Widget */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <EBITDAWidget year={selectedYear} isBudget={showBudget} />
            <div className="lg:col-span-2">
              <IncomeStatementChart year={selectedYear} isBudget={showBudget} />
            </div>
          </div>

          {/* Income Statement Table */}
          <IncomeStatementTable year={selectedYear} isBudget={showBudget} />
        </TabsContent>

        {/* Pricing Intelligence Tab */}
        <TabsContent value="pricing" className="space-y-6">
          <PricingAnalyticsDashboard />
        </TabsContent>

        {/* Business Coaching Tab */}
        <TabsContent value="coaching" className="space-y-6">
          {/* Objectives Tracker */}
          <ObjectivesTracker />

          {/* Coaching Sessions */}
          <CoachingSessionsList onAddSession={() => setSessionFormOpen(true)} />
        </TabsContent>

        {/* AI Chat Analytics Tab */}
        <TabsContent value="ai-chat" className="space-y-6">
          <AIChatAnalytics />
        </TabsContent>

        {/* Guide Tab */}
        <TabsContent value="guide" className="space-y-6">
          <CoachingGuide />
        </TabsContent>
      </Tabs>

      {/* Entry Dialog */}
      <CashFlowEntryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        defaultType={dialogType}
      />

      {/* Excel Import Dialog */}
      <ExcelImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
      />

      {/* Coaching Session Form */}
      <CoachingSessionForm
        open={sessionFormOpen}
        onOpenChange={setSessionFormOpen}
      />
    </div>
  );
}
