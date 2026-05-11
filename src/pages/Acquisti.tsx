import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, FileText, Truck, Receipt, TrendingDown, Package, Euro } from "lucide-react";
import { usePurchaseDocuments, PurchaseDocumentType } from "@/hooks/usePurchaseDocuments";
import { PurchaseDocumentsList } from "@/components/acquisti/PurchaseDocumentsList";
import { PurchaseDocumentDialog } from "@/components/acquisti/PurchaseDocumentDialog";

export default function Acquisti() {
  const [activeTab, setActiveTab] = useState<PurchaseDocumentType | 'tutti'>('tutti');
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newDocType, setNewDocType] = useState<PurchaseDocumentType>('ordine');

  const { data: allDocs = [] } = usePurchaseDocuments();
  const { data: ordini = [] } = usePurchaseDocuments('ordine');
  const { data: ddtCarico = [] } = usePurchaseDocuments('ddt_carico');
  const { data: fatture = [] } = usePurchaseDocuments('fattura');

  const getDocuments = () => {
    switch (activeTab) {
      case 'ordine': return ordini;
      case 'ddt_carico': return ddtCarico;
      case 'fattura': return fatture;
      default: return allDocs;
    }
  };

  const filteredDocs = getDocuments().filter(doc => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      doc.document_number?.toLowerCase().includes(query) ||
      doc.supplier?.name?.toLowerCase().includes(query) ||
      doc.supplier_document_number?.toLowerCase().includes(query)
    );
  });

  const stats = {
    ordiniAperti: ordini.filter(d => d.status === 'confermato' || d.status === 'parziale').length,
    ddtDaFatturare: ddtCarico.filter(d => d.status !== 'evaso').length,
    totaleOrdini: ordini.reduce((sum, d) => sum + d.total_amount, 0),
    totaleFatture: fatture.reduce((sum, d) => sum + d.total_amount, 0),
  };

  const handleNewDocument = (type: PurchaseDocumentType) => {
    setNewDocType(type);
    setIsDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Acquisti</h1>
          <p className="text-muted-foreground text-sm">
            Gestione ordini fornitori, DDT di carico e fatture passive
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button onClick={() => handleNewDocument('ordine')}>
            <Plus className="w-4 h-4 mr-2" />
            Nuovo Ordine
          </Button>
          <Button variant="outline" onClick={() => handleNewDocument('ddt_carico')}>
            <Truck className="w-4 h-4 mr-2" />
            DDT Carico
          </Button>
          <Button variant="outline" onClick={() => handleNewDocument('fattura')}>
            <Receipt className="w-4 h-4 mr-2" />
            Fattura
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ordini Aperti</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.ordiniAperti}</div>
            <p className="text-xs text-muted-foreground">da evadere</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">DDT da Fatturare</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.ddtDaFatturare}</div>
            <p className="text-xs text-muted-foreground">in attesa</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Totale Ordini</CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              € {stats.totaleOrdini.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-muted-foreground">questo mese</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Totale Fatture</CardTitle>
            <Euro className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              € {stats.totaleFatture.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-muted-foreground">questo mese</p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Tabs */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Cerca per numero, fornitore..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="flex w-full overflow-x-auto h-auto gap-1 p-1">
          <TabsTrigger value="tutti">
            Tutti ({allDocs.length})
          </TabsTrigger>
          <TabsTrigger value="ordine">
            <FileText className="w-4 h-4 mr-1" />
            Ordini ({ordini.length})
          </TabsTrigger>
          <TabsTrigger value="ddt_carico">
            <Truck className="w-4 h-4 mr-1" />
            DDT Carico ({ddtCarico.length})
          </TabsTrigger>
          <TabsTrigger value="fattura">
            <Receipt className="w-4 h-4 mr-1" />
            Fatture ({fatture.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-4">
          <PurchaseDocumentsList documents={filteredDocs} />
        </TabsContent>
      </Tabs>

      <PurchaseDocumentDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        documentType={newDocType}
      />
    </div>
  );
}
