import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { 
  Plus, 
  Pencil, 
  Trash2, 
  RefreshCw,
  Code,
  Server,
  Globe,
  Search,
  Wrench,
  Megaphone,
  Target,
  Users,
  Mail,
  Palette,
  FileText,
  GraduationCap,
  CirclePlus
} from "lucide-react";
import { 
  WebsiteQuoteItem, 
  CATEGORY_CONFIG, 
  WebsiteItemCategory,
  calculateItemTotal,
  calculateQuoteTotals,
  useWebsiteQuoteItems,
  useCreateWebsiteQuoteItem,
  useUpdateWebsiteQuoteItem,
  useDeleteWebsiteQuoteItem,
} from "@/hooks/useWebsiteQuoteItems";
import { WebsiteQuoteItemForm } from "./WebsiteQuoteItemForm";

const CATEGORY_ICONS: Record<WebsiteItemCategory, React.ReactNode> = {
  sviluppo: <Code className="h-4 w-4" />,
  hosting: <Server className="h-4 w-4" />,
  dominio: <Globe className="h-4 w-4" />,
  seo: <Search className="h-4 w-4" />,
  manutenzione: <Wrench className="h-4 w-4" />,
  marketing: <Megaphone className="h-4 w-4" />,
  ads: <Target className="h-4 w-4" />,
  social: <Users className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  grafica: <Palette className="h-4 w-4" />,
  contenuti: <FileText className="h-4 w-4" />,
  formazione: <GraduationCap className="h-4 w-4" />,
  extra: <CirclePlus className="h-4 w-4" />,
};

interface Props {
  quoteId: string;
  readOnly?: boolean;
}

export function WebsiteQuoteItemsList({ quoteId, readOnly = false }: Props) {
  const { data: items = [], isLoading } = useWebsiteQuoteItems(quoteId);
  const createItem = useCreateWebsiteQuoteItem();
  const updateItem = useUpdateWebsiteQuoteItem();
  const deleteItem = useDeleteWebsiteQuoteItem();

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WebsiteQuoteItem | undefined>();
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Group items by category
  const groupedItems = items.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = [];
    }
    acc[item.category].push(item);
    return acc;
  }, {} as Record<WebsiteItemCategory, WebsiteQuoteItem[]>);

  const totals = calculateQuoteTotals(items);
  const maxSortOrder = Math.max(0, ...items.map(i => i.sort_order));

  const handleSave = (data: any) => {
    if (data.id) {
      updateItem.mutate(data);
    } else {
      createItem.mutate(data);
    }
  };

  const handleEdit = (item: WebsiteQuoteItem) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const handleDelete = (id: string) => {
    deleteItem.mutate({ id, quoteId });
    setDeleteConfirmId(null);
  };

  const openNewForm = () => {
    setEditingItem(undefined);
    setFormOpen(true);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-3">
            <div className="h-4 bg-muted rounded w-1/3"></div>
            <div className="h-20 bg-muted rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-lg">Voci Preventivo</CardTitle>
          {!readOnly && (
            <Button onClick={openNewForm} size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Aggiungi voce
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Nessuna voce nel preventivo</p>
              {!readOnly && (
                <Button variant="outline" onClick={openNewForm} className="mt-4">
                  <Plus className="h-4 w-4 mr-1" />
                  Aggiungi la prima voce
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Items grouped by category */}
              {Object.entries(groupedItems).map(([category, categoryItems]) => {
                const config = CATEGORY_CONFIG[category as WebsiteItemCategory];
                const categoryTotal = categoryItems.reduce((sum, item) => sum + calculateItemTotal(item), 0);
                
                return (
                  <div key={category} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium ${config.color}`}>
                          {CATEGORY_ICONS[category as WebsiteItemCategory]}
                          {config.label}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          ({categoryItems.length} {categoryItems.length === 1 ? 'voce' : 'voci'})
                        </span>
                      </div>
                      <span className="text-sm font-medium">€{categoryTotal.toFixed(2)}</span>
                    </div>
                    
                    {/* Desktop Table */}
                    <div className="hidden md:block">
                      <Table>
                        <TableHeader>
                          <TableRow className="text-xs">
                            <TableHead>Servizio</TableHead>
                            <TableHead className="text-center w-20">Qtà</TableHead>
                            <TableHead className="text-right w-24">Prezzo</TableHead>
                            <TableHead className="text-right w-20">Sconto</TableHead>
                            <TableHead className="text-right w-24">Totale</TableHead>
                            {!readOnly && <TableHead className="w-20"></TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {categoryItems.map(item => {
                            const itemTotal = calculateItemTotal(item);
                            
                            return (
                              <TableRow key={item.id}>
                                <TableCell>
                                  <div className="space-y-0.5">
                                    <div className="font-medium flex items-center gap-2">
                                      {item.name}
                                      {item.is_recurring && (
                                        <Badge variant="secondary" className="text-xs gap-1">
                                          <RefreshCw className="h-3 w-3" />
                                          {item.recurring_period === 'mensile' ? '/mese' : '/anno'}
                                        </Badge>
                                      )}
                                    </div>
                                    {item.description && (
                                      <p className="text-xs text-muted-foreground line-clamp-1">
                                        {item.description}
                                      </p>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="text-center">{item.quantity}</TableCell>
                                <TableCell className="text-right">€{item.unit_price.toFixed(2)}</TableCell>
                                <TableCell className="text-right">
                                  {item.discount_percent > 0 ? (
                                    <span className="text-green-600">-{item.discount_percent}%</span>
                                  ) : '-'}
                                </TableCell>
                                <TableCell className="text-right font-medium">
                                  €{itemTotal.toFixed(2)}
                                </TableCell>
                                {!readOnly && (
                                  <TableCell>
                                    <div className="flex justify-end gap-1">
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        onClick={() => handleEdit(item)}
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 text-destructive hover:text-destructive"
                                        onClick={() => setDeleteConfirmId(item.id)}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  </TableCell>
                                )}
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden space-y-2">
                      {categoryItems.map(item => {
                        const itemTotal = calculateItemTotal(item);
                        
                        return (
                          <div key={item.id} className="p-3 border rounded-lg bg-muted/20">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="font-medium flex items-center gap-2 flex-wrap">
                                  <span className="truncate">{item.name}</span>
                                  {item.is_recurring && (
                                    <Badge variant="secondary" className="text-xs gap-1 shrink-0">
                                      <RefreshCw className="h-3 w-3" />
                                      {item.recurring_period === 'mensile' ? '/mese' : '/anno'}
                                    </Badge>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                              {!readOnly && (
                                <div className="flex gap-1 shrink-0">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={() => handleEdit(item)}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-destructive hover:text-destructive"
                                    onClick={() => setDeleteConfirmId(item.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center justify-between mt-2 pt-2 border-t text-sm">
                              <span className="text-muted-foreground">
                                {item.quantity} × €{item.unit_price.toFixed(2)}
                                {item.discount_percent > 0 && (
                                  <span className="text-green-600 ml-1">(-{item.discount_percent}%)</span>
                                )}
                              </span>
                              <span className="font-semibold">€{itemTotal.toFixed(2)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Totals */}
              <div className="border-t pt-4 space-y-2">
                {totals.oneTimeTotal > 0 && (
                  <div className="flex justify-between text-sm">
                    <span>Totale una tantum:</span>
                    <span className="font-medium">€{totals.oneTimeTotal.toFixed(2)}</span>
                  </div>
                )}
                {totals.monthlyRecurring > 0 && (
                  <div className="flex justify-between text-sm">
                    <span>Canone mensile + IVA:</span>
                    <span className="font-medium">€{totals.monthlyRecurring.toFixed(2)}/mese</span>
                  </div>
                )}
                {totals.annualRecurring > 0 && (
                  <div className="flex justify-between text-sm">
                    <span>Canone annuale:</span>
                    <span className="font-medium">€{totals.annualRecurring.toFixed(2)}/anno</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-semibold pt-2 border-t">
                  <span>Totale una tantum:</span>
                  <span>€{totals.oneTimeTotal.toFixed(2)}</span>
                </div>
                <p className="text-xs text-muted-foreground text-center pt-2">
                  Tutti i prezzi sono IVA esclusa (22%)
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Form Dialog */}
      <WebsiteQuoteItemForm
        open={formOpen}
        onOpenChange={setFormOpen}
        quoteId={quoteId}
        item={editingItem}
        onSave={handleSave}
        maxSortOrder={maxSortOrder}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina voce</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare questa voce dal preventivo? L'azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deleteConfirmId && handleDelete(deleteConfirmId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
