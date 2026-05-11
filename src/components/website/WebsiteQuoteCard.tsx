import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MoreHorizontal,
  Edit,
  Trash2,
  Send,
  Check,
  X,
  Eye,
  Layers,
  Calendar,
  Clock,
  ExternalLink,
  ListOrdered,
  RefreshCw,
  Printer,
} from "lucide-react";
import { format, isPast } from "date-fns";
import { it } from "date-fns/locale";
import { type WebsiteQuote } from "@/hooks/useWebsiteQuotes";
import { quoteTypeConfig, quoteGroupConfig, getQuoteTypeGroup } from "@/lib/quoteTypeConfig";
import { cn } from "@/lib/utils";

interface Props {
  quote: WebsiteQuote;
  onView: (quote: WebsiteQuote) => void;
  onEdit: (quote: WebsiteQuote) => void;
  onSend: (id: string) => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
  onGoToProject: () => void;
  onDownloadPdf: (quote: WebsiteQuote) => void;
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string; dotColor: string }> = {
  bozza: { label: "Bozza", color: "text-muted-foreground", bgColor: "bg-muted", dotColor: "bg-muted-foreground" },
  inviato: { label: "In Attesa", color: "text-amber-700 dark:text-amber-400", bgColor: "bg-amber-100 dark:bg-amber-900/30", dotColor: "bg-amber-500" },
  accettato: { label: "Accettato", color: "text-emerald-700 dark:text-emerald-400", bgColor: "bg-emerald-100 dark:bg-emerald-900/30", dotColor: "bg-emerald-500" },
  rifiutato: { label: "Rifiutato", color: "text-red-700 dark:text-red-400", bgColor: "bg-red-100 dark:bg-red-900/30", dotColor: "bg-red-500" },
  progetto: { label: "In Progetto", color: "text-blue-700 dark:text-blue-400", bgColor: "bg-blue-100 dark:bg-blue-900/30", dotColor: "bg-blue-500" },
};

const packageConfig: Record<string, { label: string; gradient: string }> = {
  base: { label: "Base", gradient: "from-slate-500 to-slate-600" },
  advanced: { label: "Advanced", gradient: "from-blue-500 to-blue-600" },
  premium: { label: "Premium", gradient: "from-amber-500 to-orange-500" },
};

export function WebsiteQuoteCard({
  quote,
  onView,
  onEdit,
  onSend,
  onAccept,
  onReject,
  onDelete,
  onGoToProject,
  onDownloadPdf,
}: Props) {
  const status = statusConfig[quote.status] || statusConfig.bozza;
  const type = quoteTypeConfig[quote.website_type] || quoteTypeConfig.vetrina;
  const typeGroup = getQuoteTypeGroup(quote.website_type);
  const group = quoteGroupConfig[typeGroup];
  const pkg = packageConfig[quote.package] || packageConfig.base;
  const TypeIcon = type.icon;

  const isExpired = quote.valid_until && isPast(new Date(quote.valid_until));
  const enabledFeaturesCount = Object.values(quote.features || {}).filter(Boolean).length;

  // Determina se mostrare "pagine" (solo per tipi web)
  const showPages = typeGroup === "web" && quote.pages_included;

  return (
    <div
      className={cn(
        "group relative rounded-xl border bg-card transition-all hover:shadow-lg hover:border-primary/30 cursor-pointer overflow-hidden",
        quote.status === "progetto" && "border-blue-200 dark:border-blue-800"
      )}
      onClick={() => onView(quote)}
    >
      {/* Category gradient top bar */}
      <div
        className={cn("h-1.5 bg-gradient-to-r", group.gradient)}
      />

      {/* Header */}
      <div className="flex items-start justify-between mb-3 pt-3 px-4">
        <div className="flex items-center gap-3">
          <div className={cn("p-2.5 rounded-lg", type.bgColor)}>
            <TypeIcon className={cn("h-5 w-5", type.color)} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-mono text-xs text-muted-foreground">{quote.quote_number}</p>
              <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", type.bgColor, type.color)}>
                {type.label}
              </Badge>
            </div>
            <h3 className="font-semibold truncate max-w-[180px]">
              {quote.clients?.company_name || "Cliente"}
            </h3>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onClick={() => onView(quote)}>
              <Eye className="mr-2 h-4 w-4" />
              Visualizza
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDownloadPdf(quote)}>
              <Printer className="mr-2 h-4 w-4" />
              Scarica PDF
            </DropdownMenuItem>
            {quote.status === "progetto" && (
              <DropdownMenuItem onClick={onGoToProject}>
                <ExternalLink className="mr-2 h-4 w-4" />
                Vai al Progetto
              </DropdownMenuItem>
            )}
            {quote.status === "bozza" && (
              <>
                <DropdownMenuItem onClick={() => onEdit(quote)}>
                  <Edit className="mr-2 h-4 w-4" />
                  Modifica
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onSend(quote.id)}>
                  <Send className="mr-2 h-4 w-4" />
                  Invia
                </DropdownMenuItem>
              </>
            )}
            {quote.status === "inviato" && (
              <>
                <DropdownMenuItem onClick={() => onAccept(quote.id)}>
                  <Check className="mr-2 h-4 w-4" />
                  Accetta
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onReject(quote.id)}>
                  <X className="mr-2 h-4 w-4" />
                  Rifiuta
                </DropdownMenuItem>
              </>
            )}
            {quote.status === "bozza" && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={() => onDelete(quote.id)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Elimina
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Status & Package Badges */}
      <div className="flex items-center gap-2 mb-4 px-4">
        <Badge className={cn("text-xs gap-1", status.color, status.bgColor)}>
          <span className={cn("h-1.5 w-1.5 rounded-full", status.dotColor)} />
          {status.label}
        </Badge>
        <Badge
          variant="outline"
          className={cn("text-xs bg-gradient-to-r text-white border-0", pkg.gradient)}
        >
          {pkg.label}
        </Badge>
        {isExpired && quote.status === "inviato" && (
          <Badge variant="destructive" className="text-xs">
            Scaduto
          </Badge>
        )}
      </div>

      {/* Price - mostra prezzo mensile per ricorrenti */}
      <div className="mb-4 px-4">
        <div className="flex items-baseline gap-1 flex-wrap">
          <span className="text-2xl font-bold">€{Number(quote.price).toLocaleString("it-IT")}</span>
          <span className="text-xs text-muted-foreground">+ IVA</span>
          {quote.annual_fee && quote.annual_fee > 0 && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground ml-1">
              <span>+</span>
              <Badge variant="outline" className="gap-1 text-xs font-normal">
                <RefreshCw className="h-3 w-3" />
                €{Math.round(Number(quote.annual_fee) / 12).toLocaleString("it-IT")}/mese
              </Badge>
            </div>
          )}
        </div>
      </div>

      {/* Quick Info */}
      <div className="grid grid-cols-3 gap-2 text-xs px-4">
        {showPages ? (
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Layers className="h-3.5 w-3.5" />
            <span>{quote.pages_included} pagine</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Check className="h-3.5 w-3.5" />
            <span>{enabledFeaturesCount} funzioni</span>
          </div>
        )}
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          <span>{quote.estimated_days || "-"} giorni</span>
        </div>
        {showPages && (
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Check className="h-3.5 w-3.5" />
            <span>{enabledFeaturesCount} funzioni</span>
          </div>
        )}
      </div>

      {/* Mobile Quick Actions */}
      <div className="mt-4 md:hidden px-4">
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={(e) => {
            e.stopPropagation();
            onView(quote);
          }}
        >
          <ListOrdered className="mr-2 h-4 w-4" />
          Dettaglio & Voci
        </Button>
      </div>

      {/* Footer Date */}
      <div className="mt-3 md:mt-4 pt-3 border-t mx-4 mb-4 flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5" />
          <span>{format(new Date(quote.created_at), "dd MMM yyyy", { locale: it })}</span>
        </div>
        {quote.valid_until && !isExpired && (
          <span className="text-amber-600 dark:text-amber-400">
            Valido fino: {format(new Date(quote.valid_until), "dd/MM", { locale: it })}
          </span>
        )}
      </div>
    </div>
  );
}
