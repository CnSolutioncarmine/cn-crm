import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useIsCompact } from "@/hooks/use-tablet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  FileText, 
  Search, 
  Plus, 
  Clock,
  CheckCircle,
  XCircle,
  Truck,
  Package
} from "lucide-react";
import { useFornitoriData } from "@/hooks/useFornitoriData";
import { PurchaseOrderTable } from "@/components/fornitori/PurchaseOrderTable";
import { PurchaseOrderDialog } from "@/components/fornitori/PurchaseOrderDialog";
import { ExportOrdersButton } from "@/components/fornitori/ExportOrdersButton";

export default function OrdiniAcquisto() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("tutti");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const isCompact = useIsCompact();
  
  const { purchaseOrders, isLoading } = useFornitoriData();

  const getFilteredOrders = () => {
    let filtered = purchaseOrders || [];
    
    if (activeTab !== "tutti") {
      filtered = filtered.filter(order => order.status === activeTab);
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(order => 
        order.order_number?.toLowerCase().includes(query) ||
        order.supplier?.name?.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  };

  const orderCounts = {
    tutti: purchaseOrders?.length || 0,
    bozza: purchaseOrders?.filter(o => o.status === 'bozza').length || 0,
    inviato: purchaseOrders?.filter(o => o.status === 'inviato').length || 0,
    parziale: purchaseOrders?.filter(o => o.status === 'parziale').length || 0,
    ricevuto: purchaseOrders?.filter(o => o.status === 'ricevuto').length || 0,
    annullato: purchaseOrders?.filter(o => o.status === 'annullato').length || 0,
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Ordini di Acquisto</h1>
            <p className="text-muted-foreground">
              Gestisci ordini fornitori e ricevimenti merce
            </p>
          </div>
          <div className="flex gap-2">
            <ExportOrdersButton orders={purchaseOrders || []} />
            <Button onClick={() => setIsDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Nuovo Ordine
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Attesa</CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{orderCounts.inviato}</div>
              <p className="text-xs text-muted-foreground">
                Ordini in attesa di consegna
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Parzialmente Ricevuti</CardTitle>
              <Package className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{orderCounts.parziale}</div>
              <p className="text-xs text-muted-foreground">
                Consegne parziali
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completati</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{orderCounts.ricevuto}</div>
              <p className="text-xs text-muted-foreground">
                Ordini ricevuti completamente
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Bozze</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{orderCounts.bozza}</div>
              <p className="text-xs text-muted-foreground">
                Da inviare
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="tutti">
                Tutti ({orderCounts.tutti})
              </TabsTrigger>
              <TabsTrigger value="bozza">
                Bozze ({orderCounts.bozza})
              </TabsTrigger>
              <TabsTrigger value="inviato">
                In Attesa ({orderCounts.inviato})
              </TabsTrigger>
              <TabsTrigger value="parziale">
                Parziali ({orderCounts.parziale})
              </TabsTrigger>
              <TabsTrigger value="ricevuto">
                Ricevuti ({orderCounts.ricevuto})
              </TabsTrigger>
            </TabsList>
          </Tabs>
          
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca ordini..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Orders Table */}
        <PurchaseOrderTable 
          orders={getFilteredOrders()}
          isLoading={isLoading}
        />
      </div>

      <PurchaseOrderDialog 
        open={isDialogOpen} 
        onOpenChange={setIsDialogOpen}
      />
    </AppLayout>
  );
}
