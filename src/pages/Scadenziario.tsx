import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useIsCompact } from "@/hooks/use-tablet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Calendar, 
  Search, 
  Plus, 
  AlertTriangle,
  Clock,
  Euro,
  TrendingUp,
  FileText,
  Send,
  Settings,
  History
} from "lucide-react";
import { useContabilitaData } from "@/hooks/useContabilitaData";
import { CustomerLedgerTable } from "@/components/contabilita/CustomerLedgerTable";
import { AgingAnalysis } from "@/components/contabilita/AgingAnalysis";
import { PaymentDialog } from "@/components/contabilita/PaymentDialog";
import { ReminderSettingsCard } from "@/components/contabilita/ReminderSettingsCard";
import { ReminderLogsTable } from "@/components/contabilita/ReminderLogsTable";
import { useSendReminders } from "@/hooks/useReminderSettings";

export default function Scadenziario() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("scadenze");
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const isCompact = useIsCompact();
  
  const { ledgerEntries, agingData, stats, isLoading } = useContabilitaData();
  const sendReminders = useSendReminders();

  const handleSendReminders = () => {
    if (confirm('Vuoi inviare i solleciti per le fatture scadute?')) {
      sendReminders.mutate({ dryRun: false });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Scadenziario Clienti</h1>
            <p className="text-muted-foreground">
              Gestisci crediti, scadenze, incassi e solleciti automatici
            </p>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              onClick={handleSendReminders}
              disabled={sendReminders.isPending}
            >
              <Send className="mr-2 h-4 w-4" />
              Invia Solleciti
            </Button>
            <Button onClick={() => setIsPaymentDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Registra Incasso
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Totale Crediti</CardTitle>
              <Euro className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">€{stats?.totalReceivables?.toLocaleString() || 0}</div>
              <p className="text-xs text-muted-foreground">
                {stats?.totalEntries || 0} fatture aperte
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Scaduto</CardTitle>
              <AlertTriangle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">
                €{stats?.overdueAmount?.toLocaleString() || 0}
              </div>
              <p className="text-xs text-muted-foreground">
                {stats?.overdueCount || 0} fatture scadute
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Scadenza (7gg)</CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">
                €{(stats?.totalReceivables || 0) - (stats?.overdueAmount || 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                Non scaduto
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Incassato Mese</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                €0
              </div>
              <p className="text-xs text-muted-foreground">
                0 pagamenti
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="scadenze">
                <Calendar className="h-4 w-4 mr-2" />
                Scadenze
              </TabsTrigger>
              <TabsTrigger value="aging">
                <FileText className="h-4 w-4 mr-2" />
                Aging
              </TabsTrigger>
              <TabsTrigger value="solleciti">
                <Settings className="h-4 w-4 mr-2" />
                Config. Solleciti
              </TabsTrigger>
              <TabsTrigger value="storico">
                <History className="h-4 w-4 mr-2" />
                Storico Invii
              </TabsTrigger>
            </TabsList>
            
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca cliente, fattura..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <TabsContent value="scadenze" className="mt-6">
            <CustomerLedgerTable 
              entries={ledgerEntries || []}
              isLoading={isLoading}
              searchQuery={searchQuery}
            />
          </TabsContent>

          <TabsContent value="aging" className="mt-6">
            <AgingAnalysis data={agingData} isLoading={isLoading} />
          </TabsContent>

          <TabsContent value="solleciti" className="mt-6">
            <ReminderSettingsCard />
          </TabsContent>

          <TabsContent value="storico" className="mt-6">
            <ReminderLogsTable />
          </TabsContent>
        </Tabs>
      </div>

      <PaymentDialog 
        open={isPaymentDialogOpen} 
        onOpenChange={setIsPaymentDialogOpen}
      />
    </AppLayout>
  );
}
