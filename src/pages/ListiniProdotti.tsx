import { useState } from 'react';
import { Plus, Tags, MoreVertical, Edit, Trash2, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  usePriceLists, usePriceListItems, usePriceListCategories,
  useCreatePriceList, useUpdatePriceList, useDeletePriceList,
  useCreatePriceListItem, useDeletePriceListItem,
  PriceList,
} from '@/hooks/usePriceLists';

const DEFAULT_CATEGORIES = ['cancelleria', 'ricambi', 'noleggio', 'computer', 'antivirus', 'prodotti_digitali', 'switch'];

function categoryLabel(cat: string) {
  const map: Record<string, string> = {
    cancelleria: 'Cancelleria',
    ricambi: 'Ricambi',
    noleggio: 'Noleggio',
    computer: 'Computer',
    antivirus: 'Antivirus',
    prodotti_digitali: 'Prodotti Digitali',
    switch: 'Switch',
  };
  return map[cat] || cat.charAt(0).toUpperCase() + cat.slice(1).replace(/_/g, ' ');
}

export default function ListiniProdotti() {
  const { data: categories } = usePriceListCategories();
  const [activeCategory, setActiveCategory] = useState<string>('');
  const { data: priceLists, isLoading } = usePriceLists(activeCategory || undefined);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const { data: items } = usePriceListItems(selectedListId);
  
  const createPriceList = useCreatePriceList();
  const updatePriceList = useUpdatePriceList();
  const deletePriceList = useDeletePriceList();
  
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingList, setEditingList] = useState<PriceList | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ code: '', name: '', description: '', category: 'cancelleria' });

  const allCategories = [...new Set([...DEFAULT_CATEGORIES, ...(categories || [])])].sort();

  const openCreate = () => {
    setFormData({ code: '', name: '', description: '', category: activeCategory || 'cancelleria' });
    setEditingList(null);
    setShowCreateDialog(true);
  };

  const openEdit = (pl: PriceList) => {
    setFormData({ code: pl.code, name: pl.name, description: pl.description || '', category: pl.category || 'cancelleria' });
    setEditingList(pl);
    setShowCreateDialog(true);
  };

  const handleSave = async () => {
    if (editingList) {
      await updatePriceList.mutateAsync({ id: editingList.id, ...formData });
    } else {
      await createPriceList.mutateAsync(formData);
    }
    setShowCreateDialog(false);
  };

  const handleDelete = async () => {
    if (deleteId) {
      await deletePriceList.mutateAsync(deleteId);
      setDeleteId(null);
      if (selectedListId === deleteId) setSelectedListId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Listini Prodotti</h1>
          <p className="text-muted-foreground">Gestione listini per categorie: ricambi, cancelleria, computer, ecc.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Listino
        </Button>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={activeCategory === '' ? 'default' : 'outline'}
          size="sm"
          onClick={() => { setActiveCategory(''); setSelectedListId(null); }}
        >
          Tutti
        </Button>
        {allCategories.map(cat => (
          <Button
            key={cat}
            variant={activeCategory === cat ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setActiveCategory(cat); setSelectedListId(null); }}
          >
            {categoryLabel(cat)}
          </Button>
        ))}
      </div>

      {/* Price lists table */}
      <Card>
        <CardHeader>
          <CardTitle>Listini {activeCategory ? categoryLabel(activeCategory) : 'Tutti'}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : !priceLists?.length ? (
            <div className="text-center py-12">
              <Tags className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium">Nessun listino</h3>
              <p className="text-muted-foreground mb-4">Crea il primo listino per questa categoria</p>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4 mr-2" />
                Nuovo Listino
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Codice</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Prodotti</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {priceLists.map(pl => (
                  <TableRow
                    key={pl.id}
                    className={selectedListId === pl.id ? 'bg-muted/50' : 'cursor-pointer'}
                    onClick={() => setSelectedListId(pl.id)}
                  >
                    <TableCell className="font-mono text-sm">{pl.code}</TableCell>
                    <TableCell className="font-medium">{pl.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{categoryLabel(pl.category || 'cancelleria')}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        <Package className="h-3 w-3 mr-1" />
                        Vedi
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" onClick={e => e.stopPropagation()}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(pl)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Modifica
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setDeleteId(pl.id)} className="text-destructive">
                            <Trash2 className="h-4 w-4 mr-2" />
                            Elimina
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Selected list items */}
      {selectedListId && items && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Prodotti nel listino: {priceLists?.find(p => p.id === selectedListId)?.name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {items.length === 0 ? (
              <p className="text-center text-muted-foreground py-6">Nessun prodotto in questo listino</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Prodotto</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Prezzo</TableHead>
                    <TableHead>Sconto</TableHead>
                    <TableHead>Qtà min.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(item => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.product?.name || '-'}</TableCell>
                      <TableCell className="font-mono text-xs">{item.product?.sku || '-'}</TableCell>
                      <TableCell>€{item.unit_price.toFixed(2)}</TableCell>
                      <TableCell>{item.discount_percent > 0 ? `${item.discount_percent}%` : '-'}</TableCell>
                      <TableCell>{item.min_quantity > 1 ? item.min_quantity : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingList ? 'Modifica Listino' : 'Nuovo Listino'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Codice</Label>
              <Input value={formData.code} onChange={e => setFormData(f => ({ ...f, code: e.target.value }))} placeholder="ES: LST-RIC-001" />
            </div>
            <div>
              <Label>Nome</Label>
              <Input value={formData.name} onChange={e => setFormData(f => ({ ...f, name: e.target.value }))} placeholder="Nome del listino" />
            </div>
            <div>
              <Label>Categoria</Label>
              <Select value={formData.category} onValueChange={v => setFormData(f => ({ ...f, category: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {allCategories.map(cat => (
                    <SelectItem key={cat} value={cat}>{categoryLabel(cat)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Descrizione</Label>
              <Textarea value={formData.description} onChange={e => setFormData(f => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Annulla</Button>
            <Button onClick={handleSave} disabled={!formData.code || !formData.name}>
              {editingList ? 'Salva' : 'Crea'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare il listino?</AlertDialogTitle>
            <AlertDialogDescription>Il listino verrà disattivato.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">Elimina</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
