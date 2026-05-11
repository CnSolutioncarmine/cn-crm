import { useEcommercePriceLists, useClientPriceList, useAssignPriceListToClient } from '@/hooks/useSalesPriceLists';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, ShoppingCart } from 'lucide-react';

interface ClientPriceListSelectorProps {
  clientId: string;
  showLabel?: boolean;
}

export function ClientPriceListSelector({ clientId, showLabel = true }: ClientPriceListSelectorProps) {
  const { data: priceLists, isLoading: loadingLists } = useEcommercePriceLists();
  const { data: currentList, isLoading: loadingCurrent } = useClientPriceList(clientId);
  const assignMutation = useAssignPriceListToClient();

  const handleChange = async (priceListId: string) => {
    const value = priceListId === 'none' ? null : priceListId;
    await assignMutation.mutateAsync({ clientId, priceListId: value });
  };

  const isLoading = loadingLists || loadingCurrent;

  return (
    <div className="space-y-2">
      {showLabel && (
        <Label className="flex items-center gap-2">
          <ShoppingCart className="h-4 w-4" />
          Listino Vendita E-commerce
        </Label>
      )}
      <div className="flex items-center gap-2">
        <Select
          value={currentList?.id || 'none'}
          onValueChange={handleChange}
          disabled={isLoading || assignMutation.isPending}
        >
          <SelectTrigger className="w-64">
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <SelectValue placeholder="Nessun listino" />
            )}
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Nessun listino (usa default)</SelectItem>
            {priceLists?.map((list) => (
              <SelectItem key={list.id} value={list.id}>
                {list.name} ({list.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {assignMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
      </div>
      {currentList && (
        <p className="text-sm text-muted-foreground">
          Il cliente vede prezzi dal listino "{currentList.name}"
        </p>
      )}
    </div>
  );
}
