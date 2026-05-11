import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  usePriceListMarkupRules,
  useCreateMarkupRule,
  useUpdateMarkupRule,
  useDeleteMarkupRule,
  PriceListMarkupRule,
} from '@/hooks/useSalesPriceLists';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Pencil, Trash2, Loader2, Check, ChevronsUpDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PRODUCT_CATEGORY_LABELS, getCategoryLabel } from '@/lib/productCategoryLabels';

interface PriceListRulesTableProps {
  priceListId: string;
  companyId?: string;
}

const RULE_TYPE_LABELS: Record<string, string> = {
  macro_category: 'Macro-Categoria',
  category: 'Categoria',
  subgroup: 'Sottogruppo',
  brand: 'Marca',
  sku: 'Prodotto (SKU)',
};

// Hook per caricare le categorie/gruppi disponibili dai prodotti
function useAvailableFilters(companyId?: string) {
  // Macro-categorie sono sempre disponibili (statiche)
  const macroCategories = Object.entries(PRODUCT_CATEGORY_LABELS).map(([value, { label }]) => ({
    value,
    label,
  }));

  const dynamicFilters = useQuery({
    queryKey: ['markup-rule-dynamic-filters', companyId],
    queryFn: async () => {
      // Carica categorie dai prodotti (technical_specs.category_name)
      const { data: categoriesData } = await supabase
        .from('products')
        .select('technical_specs')
        .eq('company_id', companyId!)
        .eq('is_active', true)
        .not('technical_specs', 'is', null);

      const categoriesSet = new Set<string>();
      const subgroupsSet = new Set<string>();
      
      categoriesData?.forEach((p) => {
        const specs = p.technical_specs as { category_name?: string; group_name?: string; subgroup_name?: string } | null;
        if (specs?.category_name) categoriesSet.add(specs.category_name);
        if (specs?.subgroup_name) subgroupsSet.add(specs.subgroup_name);
      });

      const categories = Array.from(categoriesSet).sort().map(c => ({ value: c, label: c }));
      const subgroups = Array.from(subgroupsSet).sort().map(s => ({ value: s, label: s }));

      // Carica brand dai prodotti
      const { data: brandsData } = await supabase
        .from('products')
        .select('brand')
        .eq('company_id', companyId!)
        .eq('is_active', true)
        .not('brand', 'is', null);

      const brandsSet = new Set<string>();
      brandsData?.forEach((p) => {
        if (p.brand) brandsSet.add(p.brand);
      });
      const brands = Array.from(brandsSet).sort().map(b => ({ value: b, label: b }));

      return { categories, subgroups, brands };
    },
    enabled: !!companyId,
    staleTime: 1000 * 60 * 5, // 5 minuti
  });

  return {
    data: {
      macroCategories,
      categories: dynamicFilters.data?.categories || [],
      subgroups: dynamicFilters.data?.subgroups || [],
      brands: dynamicFilters.data?.brands || [],
    },
    isLoading: dynamicFilters.isLoading,
  };
}

// Hook per cercare prodotti
function useProductSearch(search: string, companyId?: string) {
  return useQuery({
    queryKey: ['product-search-markup', search, companyId],
    queryFn: async () => {
      if (!search || search.length < 2) return [];
      
      const { data } = await supabase
        .from('products')
        .select('id, sku, name, brand')
        .eq('company_id', companyId!)
        .eq('is_active', true)
        .or(`sku.ilike.%${search}%,name.ilike.%${search}%`)
        .limit(50);

      return data || [];
    },
    enabled: !!companyId && search.length >= 2,
    staleTime: 1000 * 30,
  });
}

export function PriceListRulesTable({ priceListId, companyId }: PriceListRulesTableProps) {
  const { data: rules, isLoading } = usePriceListMarkupRules(priceListId);
  const { data: filters, isLoading: filtersLoading } = useAvailableFilters(companyId);
  const createMutation = useCreateMarkupRule();
  const updateMutation = useUpdateMarkupRule();
  const deleteMutation = useDeleteMarkupRule();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PriceListMarkupRule | null>(null);
  const [formData, setFormData] = useState({
    rule_type: 'macro_category' as 'macro_category' | 'category' | 'brand' | 'subgroup' | 'sku',
    rule_value: '',
    markup_percent: 0,
    discount_percent: 0,
    priority: 0,
  });

  const [valuePopoverOpen, setValuePopoverOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const { data: searchedProducts, isLoading: searchingProducts } = useProductSearch(productSearch, companyId);

  // Opzioni in base al tipo di regola selezionato
  const valueOptions = useMemo(() => {
    if (!filters) return [];
    
    const ALL_OPTION = { value: '__ALL__', label: '✓ Tutte' };
    
    switch (formData.rule_type) {
      case 'macro_category':
        return [ALL_OPTION, ...filters.macroCategories];
      case 'category':
        return [ALL_OPTION, ...filters.categories];
      case 'subgroup':
        return filters.subgroups;
      case 'brand':
        return filters.brands;
      default:
        return [];
    }
  }, [filters, formData.rule_type]);

  const handleOpenCreate = () => {
    setEditingRule(null);
    setFormData({
      rule_type: 'macro_category',
      rule_value: '',
      markup_percent: 0,
      discount_percent: 0,
      priority: 0,
    });
    setProductSearch('');
    setDialogOpen(true);
  };

  const handleOpenEdit = (rule: PriceListMarkupRule) => {
    setEditingRule(rule);
    setFormData({
      rule_type: rule.rule_type as any,
      rule_value: rule.rule_value,
      markup_percent: rule.markup_percent,
      discount_percent: rule.discount_percent,
      priority: rule.priority,
    });
    setProductSearch('');
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (editingRule) {
      await updateMutation.mutateAsync({ id: editingRule.id, ...formData });
    } else {
      await createMutation.mutateAsync({ price_list_id: priceListId, ...formData });
    }
    setDialogOpen(false);
  };

  const handleDelete = async (rule: PriceListMarkupRule) => {
    if (confirm('Eliminare questa regola?')) {
      await deleteMutation.mutateAsync({ id: rule.id, priceListId });
    }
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
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          Le regole determinano il markup sul prezzo di acquisto per ciascun prodotto nel listino.
        </p>
        <Button onClick={handleOpenCreate} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Nuova Regola
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tipo</TableHead>
            <TableHead>Valore</TableHead>
            <TableHead className="text-right">Markup %</TableHead>
            <TableHead className="text-right">Sconto %</TableHead>
            <TableHead className="text-right">Priorità</TableHead>
            <TableHead className="w-[100px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rules?.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                Nessuna regola configurata. Le regole ti permettono di applicare markup/sconti per categoria, marca o prodotto specifico.
              </TableCell>
            </TableRow>
          ) : (
            rules?.map((rule) => (
              <TableRow key={rule.id}>
                <TableCell>
                  <Badge variant="outline">{RULE_TYPE_LABELS[rule.rule_type] || rule.rule_type}</Badge>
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
                <TableCell className="text-right text-muted-foreground">{rule.priority}</TableCell>
                <TableCell>
                  <div className="flex gap-1 justify-end">
                    <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(rule)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => handleDelete(rule)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingRule ? 'Modifica Regola' : 'Nuova Regola Markup'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Tipo Regola */}
            <div className="space-y-2">
              <Label>Tipo Regola *</Label>
              <Select
                value={formData.rule_type}
                onValueChange={(v) => setFormData({ ...formData, rule_type: v as any, rule_value: '' })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="macro_category">Macro-Categoria (es. Cancelleria, Toner)</SelectItem>
                  <SelectItem value="category">Categoria (es. Penne, Evidenziatori)</SelectItem>
                  <SelectItem value="subgroup">Sottogruppo</SelectItem>
                  <SelectItem value="brand">Marca (es. HP, Canon)</SelectItem>
                  <SelectItem value="sku">Prodotto Specifico (SKU)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Valore - dropdown per categorie/brand, search per prodotti */}
            <div className="space-y-2">
              <Label>
                {formData.rule_type === 'sku' ? 'Cerca Prodotto *' : 'Seleziona Valore *'}
              </Label>
              
              {formData.rule_type === 'sku' ? (
                // Ricerca prodotti
                <Popover open={valuePopoverOpen} onOpenChange={setValuePopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full justify-between"
                    >
                      {formData.rule_value || "Cerca per SKU o nome..."}
                      <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0" align="start">
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder="Digita SKU o nome prodotto..."
                        value={productSearch}
                        onValueChange={setProductSearch}
                      />
                      <CommandList>
                        {searchingProducts && (
                          <div className="p-2 text-center text-sm text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                            Ricerca...
                          </div>
                        )}
                        {!searchingProducts && productSearch.length >= 2 && searchedProducts?.length === 0 && (
                          <CommandEmpty>Nessun prodotto trovato.</CommandEmpty>
                        )}
                        {productSearch.length < 2 && (
                          <div className="p-2 text-center text-sm text-muted-foreground">
                            Digita almeno 2 caratteri per cercare
                          </div>
                        )}
                        <CommandGroup>
                          {searchedProducts?.map((product) => (
                            <CommandItem
                              key={product.id}
                              value={product.sku || product.id}
                              onSelect={() => {
                                setFormData({ ...formData, rule_value: product.sku || product.id });
                                setValuePopoverOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  formData.rule_value === product.sku ? "opacity-100" : "opacity-0"
                                )}
                              />
                              <div className="flex flex-col">
                                <span className="font-medium">{product.name}</span>
                                <span className="text-xs text-muted-foreground">
                                  SKU: {product.sku} {product.brand && `| ${product.brand}`}
                                </span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              ) : (
                // Dropdown per categorie/brand
                <Popover open={valuePopoverOpen} onOpenChange={setValuePopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full justify-between"
                      disabled={filtersLoading}
                    >
                      {formData.rule_value
                        ? (formData.rule_type === 'macro_category' 
                            ? getCategoryLabel(formData.rule_value)
                            : formData.rule_value)
                        : `Seleziona ${RULE_TYPE_LABELS[formData.rule_type]}...`}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0" align="start">
                    <Command>
                      <CommandInput placeholder={`Cerca ${RULE_TYPE_LABELS[formData.rule_type]}...`} />
                      <CommandList>
                        <CommandEmpty>Nessun risultato.</CommandEmpty>
                        <CommandGroup>
                          <ScrollArea className="h-[250px]">
                            {valueOptions.map((option) => (
                              <CommandItem
                                key={option.value}
                                value={option.value}
                                onSelect={() => {
                                  setFormData({ ...formData, rule_value: option.value });
                                  setValuePopoverOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    formData.rule_value === option.value ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {option.label}
                              </CommandItem>
                            ))}
                          </ScrollArea>
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              )}
            </div>

            {/* Markup e Sconto */}
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Markup %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.markup_percent}
                  onChange={(e) => setFormData({ ...formData, markup_percent: parseFloat(e.target.value) || 0 })}
                />
                <p className="text-xs text-muted-foreground">
                  Es: 30 = +30% su acquisto
                </p>
              </div>
              <div className="space-y-2">
                <Label>Sconto %</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.discount_percent}
                  onChange={(e) => setFormData({ ...formData, discount_percent: parseFloat(e.target.value) || 0 })}
                />
                <p className="text-xs text-muted-foreground">
                  Ulteriore sconto
                </p>
              </div>
              <div className="space-y-2">
                <Label>Priorità</Label>
                <Input
                  type="number"
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })}
                />
                <p className="text-xs text-muted-foreground">
                  Più alta = prima
                </p>
              </div>
            </div>

            <div className="bg-muted/50 rounded-lg p-3 text-sm">
              <strong>Priorità di applicazione:</strong>
              <ol className="list-decimal list-inside mt-1 text-muted-foreground">
                <li>Prodotto specifico (SKU)</li>
                <li>Sottogruppo</li>
                <li>Categoria</li>
                <li>Marca</li>
                <li>Macro-categoria</li>
              </ol>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.rule_value || createMutation.isPending || updateMutation.isPending}
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingRule ? 'Salva' : 'Crea'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
