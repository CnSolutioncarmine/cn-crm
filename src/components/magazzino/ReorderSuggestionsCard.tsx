import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { ShoppingCart, AlertTriangle, CheckCircle, X } from "lucide-react";
import { 
  useReorderSuggestions, useUpdateReorderSuggestion, ReorderSuggestion 
} from "@/hooks/useWarehouseAdvanced";

const PRIORITY_BADGES: Record<string, { label: string; variant: any; icon: any }> = {
  urgent: { label: 'Urgente', variant: 'destructive', icon: AlertTriangle },
  high: { label: 'Alta', variant: 'destructive', icon: null },
  normal: { label: 'Normale', variant: 'secondary', icon: null },
  low: { label: 'Bassa', variant: 'outline', icon: null },
};

export function ReorderSuggestionsCard() {
  const { data: suggestions = [], isLoading } = useReorderSuggestions();
  const updateSuggestion = useUpdateReorderSuggestion();

  const handleAction = (id: string, status: 'ordered' | 'ignored') => {
    updateSuggestion.mutate({ id, status });
  };

  if (isLoading) {
    return <div className="animate-pulse h-48 bg-muted rounded-lg" />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5" />
          Suggerimenti Riordino
          {suggestions.length > 0 && (
            <Badge variant="secondary" className="ml-2">
              {suggestions.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {suggestions.length === 0 ? (
          <div className="text-center py-8">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-3" />
            <p className="text-muted-foreground">
              Tutti gli articoli hanno scorte adeguate
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Articolo</TableHead>
                <TableHead>Magazzino</TableHead>
                <TableHead className="text-right">Attuale</TableHead>
                <TableHead className="text-right">Min</TableHead>
                <TableHead className="text-right">Suggerito</TableHead>
                <TableHead>Priorità</TableHead>
                <TableHead>Giorni Stock</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {suggestions.map((suggestion) => {
                const priority = PRIORITY_BADGES[suggestion.priority];
                const PriorityIcon = priority?.icon;
                
                return (
                  <TableRow key={suggestion.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{suggestion.consumable?.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {suggestion.consumable?.sku}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>{suggestion.warehouse?.name || 'Tutti'}</TableCell>
                    <TableCell className="text-right font-medium">
                      <span className={suggestion.current_quantity <= 0 ? 'text-destructive' : ''}>
                        {suggestion.current_quantity}
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {suggestion.min_quantity}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-primary">
                      +{suggestion.suggested_quantity}
                    </TableCell>
                    <TableCell>
                      <Badge variant={priority?.variant || 'outline'} className="flex items-center gap-1 w-fit">
                        {PriorityIcon && <PriorityIcon className="h-3 w-3" />}
                        {priority?.label || suggestion.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {suggestion.days_of_stock !== undefined ? (
                        <span className={suggestion.days_of_stock < 7 ? 'text-destructive font-medium' : ''}>
                          {Math.round(suggestion.days_of_stock)}g
                        </span>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
                          onClick={() => handleAction(suggestion.id, 'ordered')}
                          disabled={updateSuggestion.isPending}
                          title="Segna come ordinato"
                        >
                          <CheckCircle className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleAction(suggestion.id, 'ignored')}
                          disabled={updateSuggestion.isPending}
                          title="Ignora suggerimento"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
