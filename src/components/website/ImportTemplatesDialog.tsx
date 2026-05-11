import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Search, Package } from "lucide-react";
import {
  useWebsiteQuoteItemTemplates,
  CATEGORY_CONFIG,
  WebsiteQuoteItemTemplate,
} from "@/hooks/useWebsiteQuoteItemTemplates";
import { useBulkCreateWebsiteQuoteItems } from "@/hooks/useWebsiteQuoteItems";
import { toast } from "sonner";

interface ImportTemplatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quoteId: string;
}

export function ImportTemplatesDialog({
  open,
  onOpenChange,
  quoteId,
}: ImportTemplatesDialogProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  
  const { data: templates = [], isLoading } = useWebsiteQuoteItemTemplates();
  const bulkCreate = useBulkCreateWebsiteQuoteItems();

  const activeTemplates = templates.filter((t) => t.is_active);
  
  const filteredTemplates = activeTemplates.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.description?.toLowerCase().includes(search.toLowerCase()) ||
    CATEGORY_CONFIG[t.category]?.label.toLowerCase().includes(search.toLowerCase())
  );

  const handleToggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredTemplates.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTemplates.map((t) => t.id));
    }
  };

  const handleImport = async () => {
    if (selectedIds.length === 0) {
      toast.error("Seleziona almeno un template");
      return;
    }

    const selected = templates.filter((t) => selectedIds.includes(t.id));
    const items = selected.map((t) => ({
      quote_id: quoteId,
      category: t.category as any,
      name: t.name,
      description: t.description || undefined,
      quantity: 1,
      unit_price: t.unit_price,
      discount_percent: 0,
      is_recurring: t.is_recurring,
      recurring_period: t.recurring_period,
    }));

    await bulkCreate.mutateAsync(items);
    setSelectedIds([]);
    onOpenChange(false);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(price);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col p-4 md:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base md:text-lg">
            <Package className="h-4 w-4 md:h-5 md:w-5" />
            Importa da Template
          </DialogTitle>
        </DialogHeader>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca template..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs md:text-sm"
          />
        </div>

        {filteredTemplates.length > 0 && (
          <div className="flex items-center justify-between mb-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSelectAll}
              className="text-xs"
            >
              {selectedIds.length === filteredTemplates.length
                ? "Deseleziona tutti"
                : "Seleziona tutti"}
            </Button>
            <span className="text-xs text-muted-foreground">
              {selectedIds.length} selezionati
            </span>
          </div>
        )}

        <ScrollArea className="flex-1 min-h-0 max-h-[50vh]">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              Caricamento...
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              {search ? "Nessun template trovato" : "Nessun template disponibile"}
            </div>
          ) : (
            <div className="space-y-2 pr-2">
              {filteredTemplates.map((template) => (
                <TemplateItem
                  key={template.id}
                  template={template}
                  selected={selectedIds.includes(template.id)}
                  onToggle={() => handleToggle(template.id)}
                  formatPrice={formatPrice}
                />
              ))}
            </div>
          )}
        </ScrollArea>

        <DialogFooter className="mt-4 gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="text-xs md:text-sm"
          >
            Annulla
          </Button>
          <Button
            onClick={handleImport}
            disabled={selectedIds.length === 0 || bulkCreate.isPending}
            className="text-xs md:text-sm"
          >
            Importa ({selectedIds.length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TemplateItem({
  template,
  selected,
  onToggle,
  formatPrice,
}: {
  template: WebsiteQuoteItemTemplate;
  selected: boolean;
  onToggle: () => void;
  formatPrice: (price: number) => string;
}) {
  const categoryConfig = CATEGORY_CONFIG[template.category];

  return (
    <label
      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
        selected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
      }`}
    >
      <Checkbox
        checked={selected}
        onCheckedChange={onToggle}
        className="mt-0.5"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-sm truncate">{template.name}</span>
          <Badge variant="secondary" className={`text-xs ${categoryConfig?.color}`}>
            {categoryConfig?.label}
          </Badge>
          {template.is_recurring && (
            <Badge variant="outline" className="text-xs">
              {template.recurring_period === "mensile" ? "Mensile" : "Annuale"}
            </Badge>
          )}
        </div>
        {template.description && (
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
            {template.description}
          </p>
        )}
        <div className="text-sm font-semibold text-primary mt-1">
          {formatPrice(template.unit_price)}
          {template.is_recurring && (
            <span className="text-xs font-normal text-muted-foreground">
              /{template.recurring_period === "mensile" ? "mese" : "anno"}
            </span>
          )}
        </div>
      </div>
    </label>
  );
}
