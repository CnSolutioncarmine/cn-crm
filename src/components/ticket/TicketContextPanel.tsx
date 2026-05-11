import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Printer, FileText, History, Lightbulb, 
  AlertTriangle, TrendingUp, Clock, CheckCircle2,
  ExternalLink, Gauge
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { TicketContext, AISuggestions, ManualImage } from "@/hooks/useTicketContext";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Image, X, ZoomIn } from "lucide-react";

// Component to display reference images from manuals
function ReferenceImagesSection({ images }: { images: ManualImage[] }) {
  const [selectedImage, setSelectedImage] = useState<ManualImage | null>(null);

  return (
    <div className="space-y-2">
      <h4 className="font-medium text-sm flex items-center gap-2">
        <Image className="h-4 w-4" />
        Immagini di Riferimento dal Manuale
      </h4>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {images.slice(0, 6).map((img, i) => (
          <div 
            key={i} 
            className="relative group cursor-pointer rounded-lg overflow-hidden border bg-muted/30 aspect-square"
            onClick={() => setSelectedImage(img)}
          >
            <img 
              src={img.url} 
              alt={img.name}
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
              <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            {img.context && (
              <div className="absolute bottom-0 left-0 right-0 bg-black/60 p-1">
                <p className="text-xs text-white line-clamp-1">{img.context}</p>
              </div>
            )}
          </div>
        ))}
      </div>
      {images.length > 6 && (
        <p className="text-xs text-muted-foreground text-center">
          +{images.length - 6} altre immagini
        </p>
      )}

      {/* Image Lightbox */}
      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          {selectedImage && (
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-2 right-2 z-10 bg-black/50 hover:bg-black/70 text-white"
                onClick={() => setSelectedImage(null)}
              >
                <X className="h-4 w-4" />
              </Button>
              <img 
                src={selectedImage.url} 
                alt={selectedImage.name}
                className="w-full h-auto max-h-[80vh] object-contain"
              />
              {selectedImage.context && (
                <div className="p-3 bg-muted">
                  <p className="text-sm">{selectedImage.context}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface TicketContextPanelProps {
  context: TicketContext | null;
  aiSuggestions: AISuggestions | null;
  calculatedPriority: string | null;
  priorityFactors: Record<string, any> | null;
  isLoading: boolean;
  onViewSimilarTicket?: (ticketId: string) => void;
  onViewArticle?: (articleId: string) => void;
}

export function TicketContextPanel({
  context,
  aiSuggestions,
  calculatedPriority,
  priorityFactors,
  isLoading,
  onViewSimilarTicket,
  onViewArticle
}: TicketContextPanelProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!context) return null;

  const complexityColors = {
    simple: 'bg-green-100 text-green-800',
    medium: 'bg-yellow-100 text-yellow-800',
    complex: 'bg-red-100 text-red-800'
  };

  const complexityLabels = {
    simple: 'Semplice',
    medium: 'Media',
    complex: 'Complessa'
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-yellow-500" />
          Contesto e Suggerimenti
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="suggestions" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="suggestions">AI</TabsTrigger>
            <TabsTrigger value="machine">Macchina</TabsTrigger>
            <TabsTrigger value="history">Storico</TabsTrigger>
            <TabsTrigger value="similar">Simili</TabsTrigger>
          </TabsList>

          <TabsContent value="suggestions" className="mt-4 space-y-4">
            {aiSuggestions ? (
              <>
                {/* Confidence and Complexity */}
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="gap-1">
                    <Gauge className="h-3 w-3" />
                    Confidenza: {Math.round(aiSuggestions.confidence * 100)}%
                  </Badge>
                  {aiSuggestions.estimated_complexity && (
                    <Badge className={complexityColors[aiSuggestions.estimated_complexity]}>
                      {complexityLabels[aiSuggestions.estimated_complexity]}
                    </Badge>
                  )}
                  {calculatedPriority && (
                    <Badge variant="secondary">
                      Priorità suggerita: {calculatedPriority}
                    </Badge>
                  )}
                  {aiSuggestions.based_on_manual && (
                    <Badge className="bg-green-100 text-green-800 gap-1">
                      <FileText className="h-3 w-3" />
                      Basato su manuale
                    </Badge>
                  )}
                </div>

                {/* Manual Reference */}
                {aiSuggestions.manual_reference && (
                  <div className="p-2 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                    <p className="text-xs text-blue-700 dark:text-blue-300">
                      <strong>Rif. Manuale:</strong> {aiSuggestions.manual_reference}
                    </p>
                  </div>
                )}

                {/* Probable Cause */}
                <div className="p-3 bg-orange-50 dark:bg-orange-950/30 rounded-lg border border-orange-200 dark:border-orange-800">
                  <h4 className="font-medium text-sm flex items-center gap-2 text-orange-800 dark:text-orange-200 mb-2">
                    <AlertTriangle className="h-4 w-4" />
                    Causa Probabile
                  </h4>
                  <p className="text-sm text-orange-700 dark:text-orange-300">
                    {aiSuggestions.probable_cause}
                  </p>
                </div>

                {/* Suggested Solution */}
                <div className="p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
                  <h4 className="font-medium text-sm flex items-center gap-2 text-green-800 dark:text-green-200 mb-2">
                    <CheckCircle2 className="h-4 w-4" />
                    Soluzione Suggerita
                  </h4>
                  <p className="text-sm text-green-700 dark:text-green-300 whitespace-pre-line">
                    {aiSuggestions.suggested_solution}
                  </p>
                </div>

                {/* Reference Images from Manual */}
                {aiSuggestions.reference_images && aiSuggestions.reference_images.length > 0 && (
                  <ReferenceImagesSection images={aiSuggestions.reference_images} />
                )}

                {/* Parts to Check */}
                {aiSuggestions.parts_to_check && aiSuggestions.parts_to_check.length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm mb-2">Parti da Verificare</h4>
                    <div className="flex flex-wrap gap-1">
                      {aiSuggestions.parts_to_check.map((part, i) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {part}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Priority Factors */}
                {priorityFactors && (
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p className="font-medium">Fattori priorità:</p>
                    <ul className="list-disc list-inside">
                      <li>Tipo cliente: {priorityFactors.clientTier}</li>
                      <li>Guasti ultimi 30gg: {priorityFactors.recentFaultCount}</li>
                      <li>Contratto attivo: {priorityFactors.hasActiveContract ? 'Sì' : 'No'}</li>
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nessun suggerimento AI disponibile
              </p>
            )}
          </TabsContent>

          <TabsContent value="machine" className="mt-4 space-y-4">
            {context.machine ? (
              <>
                {/* Machine Info */}
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Printer className="h-4 w-4" />
                    <span className="font-medium">
                      {context.machine.brand} {context.machine.model}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Seriale:</span>{' '}
                      {context.machine.serial_number}
                    </div>
                    <div>
                      <span className="text-muted-foreground">Stato:</span>{' '}
                      <Badge variant="outline" className="text-xs">
                        {context.machine.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Contract Info */}
                {context.activeContract && (
                  <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="h-4 w-4 text-blue-600" />
                      <span className="font-medium text-sm text-blue-800 dark:text-blue-200">
                        Contratto Attivo
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm text-blue-700 dark:text-blue-300">
                      <div>N°: {context.activeContract.contract_number}</div>
                      <div>Tipo: {context.activeContract.contract_type}</div>
                      <div>Canone: €{context.activeContract.monthly_fee || 0}/mese</div>
                      <div>
                        Scadenza: {context.activeContract.end_date 
                          ? format(new Date(context.activeContract.end_date), 'dd/MM/yyyy')
                          : 'N/A'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Recent Readings */}
                {context.recentReadings && context.recentReadings.length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      Ultime Letture
                    </h4>
                    <div className="space-y-1">
                      {context.recentReadings.slice(0, 3).map((reading: any, i: number) => (
                        <div key={i} className="text-xs flex justify-between items-center p-2 bg-muted/30 rounded">
                          <span>
                            {format(new Date(reading.reading_at), 'dd/MM/yyyy', { locale: it })}
                          </span>
                          <div className="flex gap-3">
                            <span>BN: {reading.counter_bw?.toLocaleString()}</span>
                            {reading.counter_color && (
                              <span>Col: {reading.counter_color.toLocaleString()}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Client Info */}
                {context.machine.clients && (
                  <div className="text-sm">
                    <span className="text-muted-foreground">Cliente:</span>{' '}
                    {context.machine.clients.company_name}
                    {context.machine.clients.client_tier && (
                      <Badge variant="outline" className="ml-2 text-xs">
                        {context.machine.clients.client_tier}
                      </Badge>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nessuna macchina associata
              </p>
            )}
          </TabsContent>

          <TabsContent value="history" className="mt-4">
            <ScrollArea className="h-[300px]">
              {context.faultHistory && context.faultHistory.length > 0 ? (
                <div className="space-y-2">
                  {context.faultHistory.map((ticket: any, i: number) => (
                    <div 
                      key={i} 
                      className="p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => onViewSimilarTicket?.(ticket.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{ticket.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(ticket.created_at), 'dd/MM/yyyy', { locale: it })}
                          </p>
                        </div>
                        <Badge 
                          variant={ticket.status === 'chiuso' ? 'secondary' : 'default'}
                          className="text-xs"
                        >
                          {ticket.status}
                        </Badge>
                      </div>
                      {ticket.resolution_notes && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                          ✓ {ticket.resolution_notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nessuno storico guasti
                </p>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="similar" className="mt-4">
            <ScrollArea className="h-[300px]">
              {context.similarTickets && context.similarTickets.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground mb-2">
                    Ticket risolti su stesso modello di macchina
                  </p>
                  {context.similarTickets.map((ticket: any, i: number) => (
                    <div 
                      key={i} 
                      className="p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => onViewSimilarTicket?.(ticket.id)}
                    >
                      <p className="text-sm font-medium">{ticket.title}</p>
                      {ticket.resolution_notes && (
                        <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                          ✓ {ticket.resolution_notes}
                        </p>
                      )}
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="mt-2 h-7 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewSimilarTicket?.(ticket.id);
                        }}
                      >
                        <ExternalLink className="h-3 w-3 mr-1" />
                        Visualizza
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nessun ticket simile trovato
                </p>
              )}

              {/* Relevant Articles */}
              {context.relevantArticles && context.relevantArticles.length > 0 && (
                <div className="mt-4 pt-4 border-t">
                  <h4 className="text-sm font-medium mb-2">Articoli Knowledge Base</h4>
                  {context.relevantArticles.map((article: any, i: number) => (
                    <div 
                      key={i}
                      className="p-2 border rounded hover:bg-muted/50 cursor-pointer mb-2"
                      onClick={() => onViewArticle?.(article.id)}
                    >
                      <p className="text-sm font-medium">{article.title}</p>
                      <Badge variant="outline" className="text-xs mt-1">
                        {article.category}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
