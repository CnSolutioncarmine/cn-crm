import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Search,
  PlayCircle,
  BookOpen,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  Printer,
  Wrench,
  FileText,
  Receipt,
  MessageCircle,
  Home,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface GuideItem {
  id: string;
  title: string;
  description: string;
  category: 'portale' | 'macchine' | 'problemi' | 'faq';
  icon: React.ReactNode;
  content: React.ReactNode;
  tags?: string[];
  readTime?: string;
}

interface FAQItem {
  question: string;
  answer: string;
  category: string;
}

const guideItems: GuideItem[] = [
  {
    id: 'dashboard-guide',
    title: 'Usare la Dashboard',
    description: 'Scopri tutte le funzionalità della tua home page',
    category: 'portale',
    icon: <Home className="h-5 w-5" />,
    readTime: '3 min',
    tags: ['base', 'dashboard'],
    content: (
      <div className="space-y-4">
        <p>La Dashboard è il punto centrale del tuo portale. Ecco cosa puoi fare:</p>
        <div className="space-y-3">
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">KPI e Statistiche</p>
              <p className="text-sm text-muted-foreground">Visualizza contatori, ticket aperti e fatture in sospeso in un colpo d'occhio.</p>
            </div>
          </div>
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <Clock className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Timeline Scadenze</p>
              <p className="text-sm text-muted-foreground">Controlla le scadenze dei contratti e le fatture da pagare nei prossimi 60 giorni.</p>
            </div>
          </div>
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <Lightbulb className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Azioni Rapide</p>
              <p className="text-sm text-muted-foreground">Apri ticket, inserisci letture contatori o richiedi toner con un solo click.</p>
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    id: 'machines-guide',
    title: 'Gestire le Macchine',
    description: 'Come monitorare e gestire le tue stampanti',
    category: 'portale',
    icon: <Printer className="h-5 w-5" />,
    readTime: '5 min',
    tags: ['macchine', 'toner', 'contatori'],
    content: (
      <div className="space-y-4">
        <p>Nella sezione Macchine puoi gestire tutte le tue stampanti:</p>
        <div className="space-y-3">
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Monitoraggio Consumabili</p>
              <p className="text-sm text-muted-foreground">Vedi in tempo reale i livelli di toner, vaschetta di recupero e kit manutenzione.</p>
            </div>
          </div>
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Richiesta Toner</p>
              <p className="text-sm text-muted-foreground">Clicca sul pulsante "Richiedi Consumabili" per ordinare toner o altri materiali.</p>
            </div>
          </div>
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Letture Contatori</p>
              <p className="text-sm text-muted-foreground">Inserisci le letture dei contatori quando richiesto per una fatturazione corretta.</p>
            </div>
          </div>
        </div>
        <div className="p-3 bg-warning/10 border border-warning/20 rounded-lg">
          <p className="text-sm flex gap-2">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
            <span><strong>Consiglio:</strong> Richiedi il toner quando il livello scende sotto il 20% per evitare interruzioni.</span>
          </p>
        </div>
      </div>
    )
  },
  {
    id: 'tickets-guide',
    title: 'Aprire un Ticket di Assistenza',
    description: 'Come segnalare un problema e seguirne lo stato',
    category: 'portale',
    icon: <Wrench className="h-5 w-5" />,
    readTime: '4 min',
    tags: ['ticket', 'assistenza', 'problemi'],
    content: (
      <div className="space-y-4">
        <p>Per richiedere assistenza tecnica segui questi passaggi:</p>
        <ol className="space-y-3 list-decimal list-inside">
          <li className="text-sm">Vai alla sezione <strong>Ticket</strong> o clicca su "Apri Ticket" dalla dashboard</li>
          <li className="text-sm">Seleziona la macchina interessata dal problema</li>
          <li className="text-sm">Descrivi il problema in modo dettagliato</li>
          <li className="text-sm">Seleziona la priorità appropriata</li>
          <li className="text-sm">Invia la richiesta</li>
        </ol>
        <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg">
          <p className="text-sm flex gap-2">
            <Lightbulb className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <span><strong>Suggerimento:</strong> Più dettagli fornisci, più velocemente potremo risolvere il problema!</span>
          </p>
        </div>
      </div>
    )
  },
  {
    id: 'contracts-guide',
    title: 'Consultare i Contratti',
    description: 'Come leggere e capire i tuoi contratti',
    category: 'portale',
    icon: <FileText className="h-5 w-5" />,
    readTime: '3 min',
    tags: ['contratti', 'copie', 'servizi'],
    content: (
      <div className="space-y-4">
        <p>Nella sezione Contratti trovi tutte le informazioni sui tuoi accordi:</p>
        <div className="space-y-3">
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Dettagli Contratto</p>
              <p className="text-sm text-muted-foreground">Durata, canone mensile, data inizio e fine.</p>
            </div>
          </div>
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Copie Incluse</p>
              <p className="text-sm text-muted-foreground">Quante copie B/N e colore sono incluse nel tuo canone.</p>
            </div>
          </div>
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Servizi Inclusi</p>
              <p className="text-sm text-muted-foreground">Toner, assistenza, ricambi: cosa è compreso nel tuo contratto.</p>
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    id: 'invoices-guide',
    title: 'Gestire le Fatture',
    description: 'Come consultare e scaricare le tue fatture',
    category: 'portale',
    icon: <Receipt className="h-5 w-5" />,
    readTime: '2 min',
    tags: ['fatture', 'pagamenti', 'pdf'],
    content: (
      <div className="space-y-4">
        <p>La sezione Fatture ti permette di:</p>
        <ul className="space-y-2">
          <li className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            Visualizzare lo storico completo delle fatture
          </li>
          <li className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            Verificare lo stato di pagamento (pagata, scaduta, in attesa)
          </li>
          <li className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            Scaricare le fatture in formato PDF
          </li>
          <li className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            Vedere l'importo e la data di scadenza
          </li>
        </ul>
      </div>
    )
  },
  {
    id: 'ai-assistant-guide',
    title: 'Usare l\'Assistente AI Sara',
    description: 'Come ottenere aiuto dall\'intelligenza artificiale',
    category: 'portale',
    icon: <MessageCircle className="h-5 w-5" />,
    readTime: '3 min',
    tags: ['ai', 'chat', 'assistente'],
    content: (
      <div className="space-y-4">
        <p>Sara è la tua assistente virtuale disponibile 24/7. Ecco cosa può fare:</p>
        <div className="space-y-3">
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <MessageCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Rispondere alle domande</p>
              <p className="text-sm text-muted-foreground">Chiedi informazioni su contratti, macchine, fatture.</p>
            </div>
          </div>
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <MessageCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Risolvere problemi</p>
              <p className="text-sm text-muted-foreground">Descrivi un problema e Sara ti guiderà nella risoluzione.</p>
            </div>
          </div>
          <div className="flex gap-3 p-3 bg-muted/50 rounded-lg">
            <MessageCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Richiedere materiali</p>
              <p className="text-sm text-muted-foreground">Chiedi di ordinare toner o aprire un ticket di assistenza.</p>
            </div>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Clicca sul pulsante della chat in basso a destra per iniziare una conversazione!</p>
      </div>
    )
  },
  // Problemi comuni
  {
    id: 'paper-jam',
    title: 'Inceppamento Carta',
    description: 'Come risolvere un inceppamento carta',
    category: 'problemi',
    icon: <AlertTriangle className="h-5 w-5" />,
    readTime: '2 min',
    tags: ['carta', 'inceppamento', 'problema'],
    content: (
      <div className="space-y-4">
        <p>In caso di inceppamento carta:</p>
        <ol className="space-y-2 list-decimal list-inside text-sm">
          <li>Spegni la macchina</li>
          <li>Apri tutti i cassetti e i pannelli accessibili</li>
          <li>Rimuovi delicatamente la carta inceppata senza strapparla</li>
          <li>Verifica che non ci siano pezzi di carta rimasti</li>
          <li>Chiudi tutto e riaccendi la macchina</li>
        </ol>
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
          <p className="text-sm flex gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <span>Se il problema persiste, apri un ticket di assistenza.</span>
          </p>
        </div>
      </div>
    )
  },
  {
    id: 'print-quality',
    title: 'Problemi di Qualità Stampa',
    description: 'Come migliorare la qualità delle stampe',
    category: 'problemi',
    icon: <AlertTriangle className="h-5 w-5" />,
    readTime: '3 min',
    tags: ['qualità', 'stampa', 'strisce'],
    content: (
      <div className="space-y-4">
        <p>Se le stampe presentano difetti (strisce, macchie, colori sbiaditi):</p>
        <ol className="space-y-2 list-decimal list-inside text-sm">
          <li>Verifica i livelli dei toner nella sezione Macchine</li>
          <li>Esegui una pulizia testine dal pannello della stampante</li>
          <li>Prova a stampare una pagina di test</li>
          <li>Se il problema persiste, potrebbe essere necessario sostituire un tamburo</li>
        </ol>
        <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg">
          <p className="text-sm flex gap-2">
            <Lightbulb className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <span>Usa l'assistente Sara per una diagnosi guidata del problema!</span>
          </p>
        </div>
      </div>
    )
  }
];

const faqItems: FAQItem[] = [
  {
    question: 'Come posso richiedere toner?',
    answer: 'Vai nella sezione Macchine, seleziona la stampante e clicca su "Richiedi Consumabili". In alternativa, puoi chiedere all\'assistente AI Sara.',
    category: 'toner'
  },
  {
    question: 'Quando devo inserire le letture dei contatori?',
    answer: 'Le letture vengono richieste mensilmente, solitamente a fine mese. Riceverai una notifica quando sarà il momento di inserirle.',
    category: 'contatori'
  },
  {
    question: 'Come scarico una fattura in PDF?',
    answer: 'Vai nella sezione Fatture, trova la fattura desiderata e clicca sull\'icona di download per scaricare il PDF.',
    category: 'fatture'
  },
  {
    question: 'Quanto tempo ci vuole per ricevere il toner?',
    answer: 'Il toner viene solitamente consegnato entro 24-48 ore lavorative dalla richiesta.',
    category: 'toner'
  },
  {
    question: 'Come posso sapere se il toner è incluso nel mio contratto?',
    answer: 'Vai nella sezione Contratti e verifica la voce "Toner incluso". Se compare il segno di spunta verde, il toner è compreso nel canone.',
    category: 'contratti'
  },
  {
    question: 'Cosa faccio se la stampante è offline?',
    answer: 'Verifica che la stampante sia accesa e connessa alla rete. Se il problema persiste, apri un ticket di assistenza.',
    category: 'problemi'
  },
  {
    question: 'Posso vedere lo storico dei ticket?',
    answer: 'Sì, nella sezione Ticket trovi l\'elenco di tutte le richieste di assistenza passate e presenti con il loro stato.',
    category: 'ticket'
  },
  {
    question: 'Come contatto l\'assistenza tecnica?',
    answer: 'Puoi aprire un ticket dalla sezione Ticket, usare l\'assistente AI Sara, oppure chiamare il numero di assistenza indicato nel contratto.',
    category: 'assistenza'
  }
];

interface CustomerGuideSectionProps {
  onStartTour: () => void;
}

export function CustomerGuideSection({ onStartTour }: CustomerGuideSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedGuide, setExpandedGuide] = useState<string | null>(null);
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);

  const filteredGuides = guideItems.filter(item => {
    const matchesSearch = searchQuery === '' || 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    
    return matchesSearch && matchesCategory;
  });

  const filteredFaqs = faqItems.filter(item => 
    searchQuery === '' || 
    item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header con ricerca */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Centro Guide</h2>
          <p className="text-sm text-muted-foreground">Impara a usare il portale e risolvi i problemi comuni</p>
        </div>
        <Button onClick={onStartTour} variant="outline" className="gap-2">
          <PlayCircle className="h-4 w-4" />
          Rivedi Tutorial
        </Button>
      </div>

      {/* Barra di ricerca */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cerca nelle guide..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      <Tabs defaultValue="guides" className="space-y-4">
        <TabsList>
          <TabsTrigger value="guides" className="gap-2">
            <BookOpen className="h-4 w-4" />
            Guide
          </TabsTrigger>
          <TabsTrigger value="faq" className="gap-2">
            <HelpCircle className="h-4 w-4" />
            FAQ
          </TabsTrigger>
        </TabsList>

        <TabsContent value="guides" className="space-y-4">
          {/* Filtri categoria */}
          <div className="flex gap-2 flex-wrap">
            <Button 
              size="sm" 
              variant={selectedCategory === 'all' ? 'default' : 'outline'}
              onClick={() => setSelectedCategory('all')}
            >
              Tutte
            </Button>
            <Button 
              size="sm" 
              variant={selectedCategory === 'portale' ? 'default' : 'outline'}
              onClick={() => setSelectedCategory('portale')}
            >
              Uso Portale
            </Button>
            <Button 
              size="sm" 
              variant={selectedCategory === 'problemi' ? 'default' : 'outline'}
              onClick={() => setSelectedCategory('problemi')}
            >
              Risoluzione Problemi
            </Button>
          </div>

          {/* Lista guide */}
          <div className="space-y-3">
            {filteredGuides.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground">Nessuna guida trovata per "{searchQuery}"</p>
              </Card>
            ) : (
              filteredGuides.map((guide) => (
                <Collapsible
                  key={guide.id}
                  open={expandedGuide === guide.id}
                  onOpenChange={() => setExpandedGuide(expandedGuide === guide.id ? null : guide.id)}
                >
                  <Card>
                    <CollapsibleTrigger className="w-full">
                      <CardHeader className="pb-2">
                        <div className="flex items-start gap-3">
                          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            {guide.icon}
                          </div>
                          <div className="flex-1 text-left">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-base">{guide.title}</CardTitle>
                              {expandedGuide === guide.id ? (
                                <ChevronDown className="h-5 w-5 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="h-5 w-5 text-muted-foreground" />
                              )}
                            </div>
                            <CardDescription>{guide.description}</CardDescription>
                            <div className="flex items-center gap-2 mt-2">
                              {guide.readTime && (
                                <Badge variant="secondary" className="text-xs">
                                  <Clock className="h-3 w-3 mr-1" />
                                  {guide.readTime}
                                </Badge>
                              )}
                              {guide.tags?.slice(0, 2).map(tag => (
                                <Badge key={tag} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </CardHeader>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <CardContent className="pt-0 pb-4">
                        <div className="border-t pt-4">
                          {guide.content}
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Card>
                </Collapsible>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="faq" className="space-y-3">
          {filteredFaqs.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground">Nessuna FAQ trovata per "{searchQuery}"</p>
            </Card>
          ) : (
            filteredFaqs.map((faq, index) => (
              <Collapsible
                key={index}
                open={expandedFaq === `faq-${index}`}
                onOpenChange={() => setExpandedFaq(expandedFaq === `faq-${index}` ? null : `faq-${index}`)}
              >
                <Card>
                  <CollapsibleTrigger className="w-full">
                    <CardHeader className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <HelpCircle className="h-5 w-5 text-primary shrink-0" />
                          <p className="font-medium text-left text-sm sm:text-base">{faq.question}</p>
                        </div>
                        {expandedFaq === `faq-${index}` ? (
                          <ChevronDown className="h-5 w-5 text-muted-foreground shrink-0" />
                        ) : (
                          <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                        )}
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0 pb-4">
                      <div className="border-t pt-3 pl-8">
                        <p className="text-sm text-muted-foreground">{faq.answer}</p>
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
