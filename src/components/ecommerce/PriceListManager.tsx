import { useState } from 'react';
import {
  useSalesPriceLists,
  useCreateSalesPriceList,
  useUpdateSalesPriceList,
  useDeleteSalesPriceList,
  SalesPriceList,
} from '@/hooks/useSalesPriceLists';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Plus, MoreHorizontal, Pencil, Trash2, Loader2, Star, ShoppingCart } from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

export function PriceListManager() {
  const { data: priceLists, isLoading } = useSalesPriceLists();
  const createMutation = useCreateSalesPriceList();
  const updateMutation = useUpdateSalesPriceList();
  const deleteMutation = useDeleteSalesPriceList();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingList, setEditingList] = useState<SalesPriceList | null>(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    currency: 'EUR',
    is_default: false,
    applies_to_ecommerce: true,
    auto_assign_to_new_clients: false,
  });

  const handleOpenCreate = () => {
    setEditingList(null);
    setFormData({
      code: '',
      name: '',
      description: '',
      currency: 'EUR',
      is_default: false,
      applies_to_ecommerce: true,
      auto_assign_to_new_clients: false,
    });
    setDialogOpen(true);
  };

  const handleOpenEdit = (list: SalesPriceList) => {
    setEditingList(list);
    setFormData({
      code: list.code,
      name: list.name,
      description: list.description || '',
      currency: list.currency,
      is_default: list.is_default,
      applies_to_ecommerce: list.applies_to_ecommerce ?? true,
      auto_assign_to_new_clients: list.auto_assign_to_new_clients ?? false,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (editingList) {
      await updateMutation.mutateAsync({ id: editingList.id, ...formData });
    } else {
      await createMutation.mutateAsync(formData);
    }
    setDialogOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Sei sicuro di voler eliminare questo listino?')) {
      await deleteMutation.mutateAsync(id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={handleOpenCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Listino
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Codice</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Descrizione</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Creato</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {priceLists?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nessun listino vendita. Crea il primo listino per iniziare.
                  </TableCell>
                </TableRow>
              ) : (
                priceLists?.map((list) => (
                  <TableRow key={list.id}>
                    <TableCell className="font-mono">{list.code}</TableCell>
                    <TableCell className="font-medium">{list.name}</TableCell>
                    <TableCell className="text-muted-foreground max-w-xs truncate">
                      {list.description || '-'}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {list.is_default && (
                          <Badge variant="default" className="gap-1">
                            <Star className="h-3 w-3" />
                            Default
                          </Badge>
                        )}
                        {list.applies_to_ecommerce && (
                          <Badge variant="secondary" className="gap-1">
                            <ShoppingCart className="h-3 w-3" />
                            E-commerce
                          </Badge>
                        )}
                        {list.auto_assign_to_new_clients && (
                          <Badge variant="outline">Auto-assegna</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(list.created_at), 'dd MMM yyyy', { locale: it })}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleOpenEdit(list)}>
                            <Pencil className="h-4 w-4 mr-2" />
                            Modifica
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleDelete(list.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Elimina
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingList ? 'Modifica Listino' : 'Nuovo Listino Vendita'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="code">Codice *</Label>
                <Input
                  id="code"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="LST001"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Nome *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Listino Standard"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descrizione</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descrizione del listino..."
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Listino Default</Label>
                <p className="text-sm text-muted-foreground">
                  Usa come listino predefinito
                </p>
              </div>
              <Switch
                checked={formData.is_default}
                onCheckedChange={(checked) => setFormData({ ...formData, is_default: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Disponibile su E-commerce</Label>
                <p className="text-sm text-muted-foreground">
                  Utilizzabile per prezzi storefront
                </p>
              </div>
              <Switch
                checked={formData.applies_to_ecommerce}
                onCheckedChange={(checked) => setFormData({ ...formData, applies_to_ecommerce: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Auto-assegna nuovi clienti</Label>
                <p className="text-sm text-muted-foreground">
                  Assegna automaticamente ai nuovi clienti registrati
                </p>
              </div>
              <Switch
                checked={formData.auto_assign_to_new_clients}
                onCheckedChange={(checked) => setFormData({ ...formData, auto_assign_to_new_clients: checked })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.code || !formData.name || createMutation.isPending || updateMutation.isPending}
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingList ? 'Salva' : 'Crea'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
