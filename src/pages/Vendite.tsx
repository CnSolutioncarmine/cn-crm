import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useIsCompact } from '@/hooks/use-tablet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  ShoppingCart, 
  Truck, 
  Receipt, 
  Plus, 
  Search,
  TrendingUp,
  Euro,
  Users,
  Package
} from 'lucide-react';
import { useSalesDocuments, DocumentType } from '@/hooks/useSalesDocuments';
import { SalesDocumentsList } from '@/components/vendite/SalesDocumentsList';
import { SalesDocumentDialog } from '@/components/vendite/SalesDocumentDialog';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

const documentTabs: { type: DocumentType; label: string; icon: React.ReactNode }[] = [
  { type: 'preventivo', label: 'Preventivi', icon: <FileText className="h-4 w-4" /> },
  { type: 'ordine', label: 'Ordini', icon: <ShoppingCart className="h-4 w-4" /> },
  { type: 'ddt', label: 'DDT', icon: <Truck className="h-4 w-4" /> },
  { type: 'fattura', label: 'Fatture', icon: <Receipt className="h-4 w-4" /> },
];

export default function Vendite() {
  const [activeTab, setActiveTab] = useState<DocumentType>('preventivo');
  const [searchQuery, setSearchQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const isCompact = useIsCompact();

  const { data: documents = [], isLoading } = useSalesDocuments(activeTab);
  const { data: allPreventivi = [] } = useSalesDocuments('preventivo');
  const { data: allOrdini = [] } = useSalesDocuments('ordine');
  const { data: allFatture = [] } = useSalesDocuments('fattura');

  // Statistiche
  const preventiviAperti = allPreventivi.filter(d => d.status === 'bozza' || d.status === 'confermato').length;
  const ordiniInCorso = allOrdini.filter(d => d.status === 'confermato' || d.status === 'parziale').length;
  const fatturatoMese = allFatture
    .filter(d => {
      const docDate = new Date(d.document_date);
      const now = new Date();
      return docDate.getMonth() === now.getMonth() && docDate.getFullYear() === now.getFullYear();
    })
    .reduce((sum, d) => sum + (d.total_amount || 0), 0);

  const filteredDocuments = documents.filter(doc =>
    doc.document_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doc.client?.company_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (doc.client as any)?.business_sign?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatCurrency = (amount: number) => 
    new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount);

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Ciclo Attivo Vendite</h1>
            <p className="text-muted-foreground">
              Gestione preventivi, ordini, DDT e fatture
            </p>
          </div>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuovo {activeTab === 'preventivo' ? 'Preventivo' : 
                   activeTab === 'ordine' ? 'Ordine' :
                   activeTab === 'ddt' ? 'DDT' : 'Fattura'}
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Preventivi Aperti</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{preventiviAperti}</div>
              <p className="text-xs text-muted-foreground">In attesa di conferma</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ordini in Corso</CardTitle>
              <ShoppingCart className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{ordiniInCorso}</div>
              <p className="text-xs text-muted-foreground">Da evadere</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Fatturato Mese</CardTitle>
              <Euro className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(fatturatoMese)}</div>
              <p className="text-xs text-muted-foreground">
                {format(new Date(), 'MMMM yyyy', { locale: it })}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Documenti Oggi</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {documents.filter(d => 
                  format(new Date(d.document_date), 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd')
                ).length}
              </div>
              <p className="text-xs text-muted-foreground">Creati oggi</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as DocumentType)}>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <TabsList>
              {documentTabs.map(tab => (
                <TabsTrigger key={tab.type} value={tab.type} className="gap-2">
                  {tab.icon}
                  {tab.label}
                  <Badge variant="secondary" className="ml-1">
                    {tab.type === activeTab ? filteredDocuments.length : 
                      tab.type === 'preventivo' ? allPreventivi.length :
                      tab.type === 'ordine' ? allOrdini.length :
                      tab.type === 'fattura' ? allFatture.length : 0}
                  </Badge>
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca documento o cliente..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-[300px]"
              />
            </div>
          </div>

          {documentTabs.map(tab => (
            <TabsContent key={tab.type} value={tab.type}>
              <SalesDocumentsList
                documents={filteredDocuments}
                documentType={tab.type}
                isLoading={isLoading}
              />
            </TabsContent>
          ))}
        </Tabs>

        {/* Dialog */}
        <SalesDocumentDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          documentType={activeTab}
        />
      </div>
    </AppLayout>
  );
}
