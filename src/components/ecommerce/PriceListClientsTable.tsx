import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useClientsWithPriceList, useBulkAssignPriceList } from '@/hooks/useSalesPriceLists';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Search, Loader2, Building2, UserPlus, CheckSquare } from 'lucide-react';
import { Link } from 'react-router-dom';

interface PriceListClientsTableProps {
  priceListId: string;
  priceListName: string;
}

export function PriceListClientsTable({ priceListId, priceListName }: PriceListClientsTableProps) {
  const { currentCompany } = useCompanyContext();
  const { data: clients, isLoading } = useClientsWithPriceList(priceListId);
  const bulkAssignMutation = useBulkAssignPriceList();

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClients, setSelectedClients] = useState<string[]>([]);

  // Query per cercare TUTTI i clienti non già associati a questo listino
  const { data: allClients, isLoading: loadingAvailable } = useQuery({
    queryKey: ['all-clients-for-pricelist', currentCompany?.id, priceListId, searchTerm],
    queryFn: async () => {
      // Dobbiamo usare una query che includa:
      // - clienti con sales_price_list_id diverso da questo listino
      // - clienti con sales_price_list_id NULL (nessun listino assegnato)
      let query = supabase
        .from('clients')
        .select('id, company_name, vat_number, sales_price_list_id')
        .eq('company_id', currentCompany?.id)
        .order('company_name');

      if (searchTerm) {
        query = query.or(`company_name.ilike.%${searchTerm}%,vat_number.ilike.%${searchTerm}%,business_sign.ilike.%${searchTerm}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      
      // Filtra lato client per escludere quelli già in questo listino
      // (neq non funziona con NULL in Supabase)
      const filteredClients = data?.filter(client => 
        client.sales_price_list_id !== priceListId
      ) || [];
      
      return filteredClients;
    },
    enabled: addDialogOpen && !!currentCompany?.id,
  });

  // Clienti filtrati e deduplicati (disponibili per selezione)
  // Alcuni archivi possono avere più anagrafiche duplicate (stessa P.IVA / stesso nome).
  // Qui ne mostriamo una sola per non confondere l'utente.
  const availableClients = useMemo(() => {
    const list = allClients || [];

    const seen = new Set<string>();
    const deduped: typeof list = [];

    for (const c of list) {
      const vat = (c.vat_number || '').replace(/\s+/g, '').toLowerCase();
      const name = (c.company_name || '').trim().replace(/\s+/g, ' ').toLowerCase();
      const key = vat || name;

      // se non ho né P.IVA né nome, uso id (caso limite)
      const stableKey = key || c.id;

      if (seen.has(stableKey)) continue;
      seen.add(stableKey);
      deduped.push(c);
    }

    return deduped;
  }, [allClients]);

  const handleToggleClient = (clientId: string) => {
    setSelectedClients((prev) =>
      prev.includes(clientId) ? prev.filter((id) => id !== clientId) : [...prev, clientId]
    );
  };

  const handleSelectAll = () => {
    if (!availableClients) return;
    
    const allIds = availableClients.map(c => c.id);
    const allSelected = allIds.every(id => selectedClients.includes(id));
    
    if (allSelected) {
      // Deseleziona tutti
      setSelectedClients([]);
    } else {
      // Seleziona tutti
      setSelectedClients(allIds);
    }
  };

  const allSelected = availableClients && availableClients.length > 0 && 
    availableClients.every(c => selectedClients.includes(c.id));

  const handleAssignClients = async () => {
    if (selectedClients.length === 0) return;
    await bulkAssignMutation.mutateAsync({ clientIds: selectedClients, priceListId });
    setSelectedClients([]);
    setAddDialogOpen(false);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {clients?.length || 0} clienti associati a questo listino
        </p>
        <Button onClick={() => setAddDialogOpen(true)} size="sm">
          <UserPlus className="h-4 w-4 mr-2" />
          Aggiungi Clienti
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Azienda</TableHead>
            <TableHead>P.IVA</TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients?.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">
                Nessun cliente associato a questo listino.
              </TableCell>
            </TableRow>
          ) : (
            clients?.map((client) => (
              <TableRow key={client.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{client.company_name}</span>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-muted-foreground">
                  {client.vat_number || '-'}
                </TableCell>
                <TableCell>
                  <Link to={`/clienti/${client.id}`}>
                    <Button variant="ghost" size="sm">
                      Dettaglio
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* Dialog per aggiungere clienti */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Aggiungi Clienti al Listino "{priceListName}"</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cerca per nome azienda o P.IVA..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              {availableClients && availableClients.length > 0 && (
                <Button 
                  variant="outline" 
                  onClick={handleSelectAll}
                  className="shrink-0"
                >
                  <CheckSquare className="h-4 w-4 mr-2" />
                  {allSelected ? 'Deseleziona tutti' : 'Seleziona tutti'}
                </Button>
              )}
            </div>

            <ScrollArea className="border rounded-md h-80">
              {loadingAvailable ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : availableClients?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {searchTerm
                    ? 'Nessun cliente trovato con questo filtro'
                    : 'Tutti i clienti sono già associati a questo listino'}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={allSelected}
                          onCheckedChange={handleSelectAll}
                        />
                      </TableHead>
                      <TableHead>Azienda</TableHead>
                      <TableHead>P.IVA</TableHead>
                      <TableHead>Listino Attuale</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {availableClients?.map((client) => (
                      <TableRow
                        key={client.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleToggleClient(client.id)}
                      >
                        <TableCell className="w-10">
                          <Checkbox
                            checked={selectedClients.includes(client.id)}
                            onCheckedChange={() => handleToggleClient(client.id)}
                          />
                        </TableCell>
                        <TableCell className="font-medium">{client.company_name}</TableCell>
                        <TableCell className="font-mono text-muted-foreground">
                          {client.vat_number || '-'}
                        </TableCell>
                        <TableCell>
                          {client.sales_price_list_id ? (
                            <Badge variant="outline" className="text-xs">Altro listino</Badge>
                          ) : (
                            <span className="text-muted-foreground text-sm">Nessuno</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>

            {selectedClients.length > 0 && (
              <Badge variant="secondary">
                {selectedClients.length} clienti selezionati
              </Badge>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleAssignClients}
              disabled={selectedClients.length === 0 || bulkAssignMutation.isPending}
            >
              {bulkAssignMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Assegna ({selectedClients.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
