import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { 
  useSalesPriceLists, 
  useClientPriceList, 
  useAssignPriceListToClient,
  usePriceListMarkupRules 
} from '@/hooks/useSalesPriceLists';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Loader2, Tag, Percent, Check, AlertCircle } from 'lucide-react';
import { getCategoryLabel } from '@/lib/productCategoryLabels';

interface ClientPriceListTabProps {
  clientId: string;
}

const RULE_TYPE_LABELS: Record<string, string> = {
  macro_category: 'Macro-Categoria',
  category: 'Categoria',
  subgroup: 'Sottogruppo',
  brand: 'Marca',
  sku: 'SKU',
};

export function ClientPriceListTab({ clientId }: ClientPriceListTabProps) {
  const { currentCompany } = useCompanyContext();
  const { data: priceLists, isLoading: listsLoading } = useSalesPriceLists();
  const { data: clientPriceList, isLoading: clientListLoading } = useClientPriceList(clientId);
  const { data: rules, isLoading: rulesLoading } = usePriceListMarkupRules(clientPriceList?.id || null);
  const assignMutation = useAssignPriceListToClient();

  const [selectedListId, setSelectedListId] = useState<string | null>(null);

  const isLoading = listsLoading || clientListLoading;

  const handleAssign = async () => {
    if (!selectedListId) return;
    await assignMutation.mutateAsync({ clientId, priceListId: selectedListId });
    setSelectedListId(null);
  };

  const handleRemove = async () => {
    await assignMutation.mutateAsync({ clientId, priceListId: null });
  };

  const getDisplayValue = (ruleType: string, ruleValue: string) => {
    if (ruleValue === '__ALL__') {
      return ruleType === 'macro_category' ? 'Tutte le Macro-Categorie' : 'Tutte le Categorie';
    }
    if (ruleType === 'macro_category') {
      return getCategoryLabel(ruleValue);
    }
    return ruleValue;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Card Listino Attivo */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5" />
            Listino Vendita Applicato
          </CardTitle>
          <CardDescription>
            Il listino determina i prezzi e-commerce per questo cliente
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {clientPriceList ? (
            <div className="flex items-center justify-between p-4 rounded-lg border bg-primary/5 border-primary/20">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                  <Check className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-lg">{clientPriceList.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Codice: {clientPriceList.code} • {clientPriceList.currency}
                  </p>
                </div>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleRemove}
                disabled={assignMutation.isPending}
              >
                Rimuovi
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-4 rounded-lg border border-dashed bg-muted/50">
              <AlertCircle className="h-5 w-5 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-muted-foreground">
                  Nessun listino assegnato. Verrà applicato il listino standard.
                </p>
              </div>
            </div>
          )}

          {/* Cambio listino */}
          <div className="flex gap-3 items-end">
            <div className="flex-1 space-y-2">
              <label className="text-sm font-medium">
                {clientPriceList ? 'Cambia listino' : 'Assegna listino'}
              </label>
              <Select
                value={selectedListId || ''}
                onValueChange={(v) => setSelectedListId(v || null)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona un listino..." />
                </SelectTrigger>
                <SelectContent>
                  {priceLists?.filter(l => l.id !== clientPriceList?.id).map(list => (
                    <SelectItem key={list.id} value={list.id}>
                      {list.name} ({list.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button 
              onClick={handleAssign} 
              disabled={!selectedListId || assignMutation.isPending}
            >
              {assignMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Applica
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Regole Markup del listino */}
      {clientPriceList && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Percent className="h-5 w-5" />
              Regole Markup del Listino
            </CardTitle>
            <CardDescription>
              Markup applicati ai prodotti per questo cliente
            </CardDescription>
          </CardHeader>
          <CardContent>
            {rulesLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : rules?.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                Nessuna regola di markup configurata per questo listino.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Valore</TableHead>
                    <TableHead className="text-right">Markup %</TableHead>
                    <TableHead className="text-right">Sconto %</TableHead>
                    <TableHead className="text-right">Priorità</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rules?.map((rule) => (
                    <TableRow key={rule.id}>
                      <TableCell>
                        <Badge variant="outline">
                          {RULE_TYPE_LABELS[rule.rule_type] || rule.rule_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">
                        {getDisplayValue(rule.rule_type, rule.rule_value)}
                      </TableCell>
                      <TableCell className="text-right">
                        {rule.markup_percent > 0 ? (
                          <span className="text-primary font-medium">+{rule.markup_percent}%</span>
                        ) : (
                          <span>{rule.markup_percent}%</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {rule.discount_percent > 0 ? (
                          <span className="text-destructive">-{rule.discount_percent}%</span>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {rule.priority}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
