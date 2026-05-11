import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Globe,
  Building2,
  Calendar,
  Clock,
  Euro,
  FileText,
  Check,
  X,
  Send,
  Edit,
  Trash2,
  ExternalLink,
  Layers,
  Palette,
  Languages,
  ShoppingCart,
  Lock,
  Search,
  Cookie,
  ListOrdered,
  Info,
  Printer,
} from "lucide-react";
import { format, differenceInDays, isPast } from "date-fns";
import { it } from "date-fns/locale";
import { type WebsiteQuote } from "@/hooks/useWebsiteQuotes";
import { cn } from "@/lib/utils";
import { WebsiteQuoteItemsList } from "./WebsiteQuoteItemsList";

interface Props {
  quote: WebsiteQuote | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (quote: WebsiteQuote) => void;
  onSend: (id: string) => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
  onGoToProject: () => void;
  onDownloadPdf?: (quote: WebsiteQuote) => void;
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string }> = {
  bozza: { label: "Bozza", color: "text-muted-foreground", bgColor: "bg-muted" },
  inviato: { label: "In Attesa", color: "text-amber-700 dark:text-amber-400", bgColor: "bg-amber-100 dark:bg-amber-900/30" },
  accettato: { label: "Accettato", color: "text-emerald-700 dark:text-emerald-400", bgColor: "bg-emerald-100 dark:bg-emerald-900/30" },
  rifiutato: { label: "Rifiutato", color: "text-red-700 dark:text-red-400", bgColor: "bg-red-100 dark:bg-red-900/30" },
  progetto: { label: "In Progetto", color: "text-blue-700 dark:text-blue-400", bgColor: "bg-blue-100 dark:bg-blue-900/30" },
};

const typeConfig: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  vetrina: { label: "Sito Vetrina", icon: Globe, color: "text-blue-500" },
  ecommerce: { label: "E-Commerce", icon: ShoppingCart, color: "text-emerald-500" },
  landing_page: { label: "Landing Page", icon: Layers, color: "text-purple-500" },
  portale_custom: { label: "Portale Custom", icon: Palette, color: "text-orange-500" },
};

const packageConfig: Record<string, { label: string; color: string; description: string }> = {
  base: { label: "Base", color: "bg-slate-500", description: "Essenziale" },
  advanced: { label: "Advanced", color: "bg-blue-500", description: "Professionale" },
  premium: { label: "Premium", color: "bg-gradient-to-r from-amber-500 to-orange-500", description: "Enterprise" },
};

const featureIcons: Record<string, { icon: React.ElementType; label: string }> = {
  blog: { icon: FileText, label: "Blog" },
  ecommerce: { icon: ShoppingCart, label: "E-Commerce" },
  area_riservata: { icon: Lock, label: "Area Riservata" },
  multilingua: { icon: Languages, label: "Multilingua" },
  seo_base: { icon: Search, label: "SEO Base" },
  gdpr_cookie: { icon: Cookie, label: "GDPR / Cookie" },
};

export function WebsiteQuoteDetailSheet({
  quote,
  open,
  onOpenChange,
  onEdit,
  onSend,
  onAccept,
  onReject,
  onDelete,
  onGoToProject,
  onDownloadPdf,
}: Props) {
  if (!quote) return null;

  const status = statusConfig[quote.status] || statusConfig.bozza;
  const type = typeConfig[quote.website_type] || typeConfig.vetrina;
  const pkg = packageConfig[quote.package] || packageConfig.base;
  const TypeIcon = type.icon;

  const enabledFeatures = Object.entries(quote.features || {}).filter(([_, enabled]) => enabled);
  const totalFeatures = Object.keys(featureIcons).length;
  const featureProgress = (enabledFeatures.length / totalFeatures) * 100;

  const isExpired = quote.valid_until && isPast(new Date(quote.valid_until));
  const daysUntilExpiry = quote.valid_until
    ? differenceInDays(new Date(quote.valid_until), new Date())
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl p-0 flex flex-col overflow-hidden">
        <SheetHeader className="px-4 md:px-6 pt-4 md:pt-6 pb-3 md:pb-4 border-b bg-muted/30">
          <div className="flex items-start justify-between gap-3 md:gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs md:text-sm text-muted-foreground">
                  {quote.quote_number}
                </span>
                <Badge className={cn("text-xs", status.color, status.bgColor)}>
                  {status.label}
                </Badge>
              </div>
              <SheetTitle className="text-lg md:text-xl">
                {quote.clients?.company_name || "Cliente"}
              </SheetTitle>
            </div>
            <div className={cn("p-2 md:p-3 rounded-xl", type.color, "bg-current/10")}>
              <TypeIcon className={cn("h-5 w-5 md:h-6 md:w-6", type.color)} />
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="p-4 md:p-6">
            <Tabs defaultValue="info" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="info" className="gap-1 md:gap-2 text-xs md:text-sm">
                  <Info className="h-3 w-3 md:h-4 md:w-4" />
                  Dettagli
                </TabsTrigger>
                <TabsTrigger value="items" className="gap-1 md:gap-2 text-xs md:text-sm">
                  <ListOrdered className="h-3 w-3 md:h-4 md:w-4" />
                  Voci
                </TabsTrigger>
              </TabsList>

              <TabsContent value="info" className="space-y-6 mt-0">
                {/* Type & Package */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-muted/50 space-y-2">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Tipo Sito
                    </span>
                    <div className="flex items-center gap-2">
                      <TypeIcon className={cn("h-5 w-5", type.color)} />
                      <span className="font-medium">{type.label}</span>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/50 space-y-2">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Pacchetto
                    </span>
                    <div className="flex items-center gap-2">
                      <div className={cn("h-3 w-3 rounded-full", pkg.color)} />
                      <span className="font-medium">{pkg.label}</span>
                      <span className="text-xs text-muted-foreground">({pkg.description})</span>
                    </div>
                  </div>
                </div>

                {/* Price Card */}
                <div className="p-5 rounded-xl bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border border-primary/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm text-muted-foreground">Prezzo totale</span>
                      <div className="text-3xl font-bold text-primary">
                        €{Number(quote.price).toLocaleString("it-IT")}
                      </div>
                    </div>
                    {quote.annual_fee && quote.annual_fee > 0 && (
                      <div className="text-right">
                        <span className="text-sm text-muted-foreground">Canone mensile + IVA</span>
                        <div className="text-lg font-semibold">
                          €{Math.round(Number(quote.annual_fee) / 12).toLocaleString("it-IT")}/mese
                        </div>
                      </div>
                    )}
                  </div>
                </div>

            {/* Project Details */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Dettagli Progetto
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-muted/30 text-center">
                  <Layers className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                  <div className="text-lg font-bold">{quote.pages_included}</div>
                  <span className="text-xs text-muted-foreground">Pagine</span>
                </div>
                <div className="p-3 rounded-lg bg-muted/30 text-center">
                  <Clock className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                  <div className="text-lg font-bold">{quote.estimated_days || "-"}</div>
                  <span className="text-xs text-muted-foreground">Giorni</span>
                </div>
                <div className="p-3 rounded-lg bg-muted/30 text-center">
                  <Calendar className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                  <div className="text-lg font-bold">
                    {format(new Date(quote.created_at), "dd MMM", { locale: it })}
                  </div>
                  <span className="text-xs text-muted-foreground">Creato</span>
                </div>
              </div>
            </div>

            {/* Validity */}
            {quote.valid_until && (
              <div className={cn(
                "p-3 rounded-lg flex items-center justify-between",
                isExpired ? "bg-red-100 dark:bg-red-900/20" : "bg-amber-100 dark:bg-amber-900/20"
              )}>
                <div className="flex items-center gap-2">
                  <Calendar className={cn("h-4 w-4", isExpired ? "text-red-600" : "text-amber-600")} />
                  <span className={cn("text-sm font-medium", isExpired ? "text-red-700" : "text-amber-700")}>
                    {isExpired ? "Scaduto" : `Valido fino al ${format(new Date(quote.valid_until), "dd MMMM yyyy", { locale: it })}`}
                  </span>
                </div>
                {!isExpired && daysUntilExpiry !== null && (
                  <Badge variant="outline" className="text-amber-700 border-amber-300">
                    {daysUntilExpiry} giorni
                  </Badge>
                )}
              </div>
            )}

            <Separator />

            {/* Features */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Funzionalità Incluse
                </h3>
                <span className="text-xs text-muted-foreground">
                  {enabledFeatures.length}/{totalFeatures}
                </span>
              </div>
              <Progress value={featureProgress} className="h-2" />
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(featureIcons).map(([key, { icon: Icon, label }]) => {
                  const isEnabled = quote.features?.[key as keyof typeof quote.features];
                  return (
                    <div
                      key={key}
                      className={cn(
                        "flex items-center gap-2 p-2.5 rounded-lg transition-colors",
                        isEnabled
                          ? "bg-emerald-100 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400"
                          : "bg-muted/30 text-muted-foreground"
                      )}
                    >
                      {isEnabled ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <X className="h-4 w-4 opacity-50" />
                      )}
                      <Icon className="h-4 w-4" />
                      <span className="text-sm font-medium">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Technical Notes */}
            {quote.technical_notes && (
              <>
                <Separator />
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                    Note Tecniche
                  </h3>
                  <p className="text-sm bg-muted/30 p-3 rounded-lg whitespace-pre-wrap">
                    {quote.technical_notes}
                  </p>
                </div>
              </>
            )}

                {/* Timeline */}
                <Separator />
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                    Timeline
                  </h3>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 text-sm">
                      <div className="h-2 w-2 rounded-full bg-muted-foreground" />
                      <span className="text-muted-foreground">Creato:</span>
                      <span>{format(new Date(quote.created_at), "dd MMM yyyy, HH:mm", { locale: it })}</span>
                    </div>
                    {quote.sent_at && (
                      <div className="flex items-center gap-3 text-sm">
                        <div className="h-2 w-2 rounded-full bg-amber-500" />
                        <span className="text-muted-foreground">Inviato:</span>
                        <span>{format(new Date(quote.sent_at), "dd MMM yyyy, HH:mm", { locale: it })}</span>
                      </div>
                    )}
                    {quote.accepted_at && (
                      <div className="flex items-center gap-3 text-sm">
                        <div className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span className="text-muted-foreground">Accettato:</span>
                        <span>{format(new Date(quote.accepted_at), "dd MMM yyyy, HH:mm", { locale: it })}</span>
                      </div>
                    )}
                    {quote.rejected_at && (
                      <div className="flex items-center gap-3 text-sm">
                        <div className="h-2 w-2 rounded-full bg-red-500" />
                        <span className="text-muted-foreground">Rifiutato:</span>
                        <span>{format(new Date(quote.rejected_at), "dd MMM yyyy, HH:mm", { locale: it })}</span>
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="items" className="mt-0">
                <WebsiteQuoteItemsList 
                  quoteId={quote.id} 
                  readOnly={quote.status !== 'bozza'} 
                />
              </TabsContent>
            </Tabs>
          </div>
        </ScrollArea>

        {/* Action Buttons */}
        <div className="p-4 border-t bg-muted/30 space-y-2">
          {onDownloadPdf && (
            <Button variant="outline" className="w-full" onClick={() => onDownloadPdf(quote)}>
              <Printer className="mr-2 h-4 w-4" />
              Scarica PDF
            </Button>
          )}
          {quote.status === "progetto" && (
            <Button className="w-full" onClick={onGoToProject}>
              <ExternalLink className="mr-2 h-4 w-4" />
              Vai al Progetto
            </Button>
          )}
          {quote.status === "bozza" && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => onEdit(quote)}>
                <Edit className="mr-2 h-4 w-4" />
                Modifica
              </Button>
              <Button onClick={() => onSend(quote.id)}>
                <Send className="mr-2 h-4 w-4" />
                Invia
              </Button>
            </div>
          )}
          {quote.status === "inviato" && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="destructive" onClick={() => onReject(quote.id)}>
                <X className="mr-2 h-4 w-4" />
                Rifiuta
              </Button>
              <Button onClick={() => onAccept(quote.id)}>
                <Check className="mr-2 h-4 w-4" />
                Accetta
              </Button>
            </div>
          )}
          {quote.status === "bozza" && (
            <Button
              variant="ghost"
              className="w-full text-destructive hover:text-destructive"
              onClick={() => onDelete(quote.id)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Elimina Preventivo
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
