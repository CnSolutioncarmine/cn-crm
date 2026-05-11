import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PriceListManager } from '@/components/ecommerce/PriceListManager';
import { PriceListRulesTable } from '@/components/ecommerce/PriceListRulesTable';
import { PriceListClientsTable } from '@/components/ecommerce/PriceListClientsTable';
import { useSalesPriceLists, SalesPriceList } from '@/hooks/useSalesPriceLists';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tags, Percent, Users, Loader2 } from 'lucide-react';

export default function ListiniVendita() {
  const { currentCompany } = useCompanyContext();
  const { data: priceLists, isLoading } = useSalesPriceLists();
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  
  const selectedList = priceLists?.find(l => l.id === selectedListId);

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Listini Vendita</h1>
          <p className="text-muted-foreground">
            Gestisci i listini prezzi per i clienti e-commerce
          </p>
        </div>
      </div>

      <Tabs defaultValue="listini" className="space-y-6">
        <TabsList>
          <TabsTrigger value="listini" className="gap-2">
            <Tags className="h-4 w-4" />
            Listini
          </TabsTrigger>
          <TabsTrigger value="regole" className="gap-2">
            <Percent className="h-4 w-4" />
            Regole Prezzi
          </TabsTrigger>
          <TabsTrigger value="clienti" className="gap-2">
            <Users className="h-4 w-4" />
            Clienti Associati
          </TabsTrigger>
        </TabsList>

        <TabsContent value="listini">
          <PriceListManager />
        </TabsContent>

        <TabsContent value="regole" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Regole Markup per Listino</span>
                <Select
                  value={selectedListId || ''}
                  onValueChange={(v) => setSelectedListId(v || null)}
                >
                  <SelectTrigger className="w-64">
                    <SelectValue placeholder="Seleziona listino" />
                  </SelectTrigger>
                  <SelectContent>
                    {isLoading ? (
                      <div className="flex items-center justify-center p-4">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : (
                      priceLists?.map(list => (
                        <SelectItem key={list.id} value={list.id}>
                          {list.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedListId ? (
                <PriceListRulesTable priceListId={selectedListId} companyId={currentCompany?.id} />
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  Seleziona un listino per visualizzare e gestire le regole di prezzo
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="clienti" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Clienti per Listino</span>
                <Select
                  value={selectedListId || ''}
                  onValueChange={(v) => setSelectedListId(v || null)}
                >
                  <SelectTrigger className="w-64">
                    <SelectValue placeholder="Seleziona listino" />
                  </SelectTrigger>
                  <SelectContent>
                    {isLoading ? (
                      <div className="flex items-center justify-center p-4">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : (
                      priceLists?.map(list => (
                        <SelectItem key={list.id} value={list.id}>
                          {list.name} ({list.code})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedListId ? (
                <PriceListClientsTable priceListId={selectedListId} priceListName={selectedList?.name || ''} />
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  Seleziona un listino per visualizzare i clienti associati
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
