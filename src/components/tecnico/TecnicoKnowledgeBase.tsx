import { useState } from "react";
import { Search, BookOpen, Wrench, FileText, HelpCircle, Clock, ThumbsUp, ChevronRight, Bot, Download, GraduationCap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useKBStats, useMostHelpfulArticles, useRecentSearches, useClearRecentSearches } from "@/hooks/useTecnicoKnowledgeBase";
import { TecnicoKBSearch } from "./TecnicoKBSearch";
import { TecnicoArticleViewer } from "./TecnicoArticleViewer";
import { TecnicoGuideViewer } from "./TecnicoGuideViewer";
import { TecnicoManualViewer } from "./TecnicoManualViewer";
import { TecnicoAIAssistant } from "./TecnicoAIAssistant";
import { TecnicoToolsList } from "./TecnicoToolsList";
import { TecnicoPlatformTutorial } from "./TecnicoPlatformTutorial";

type ViewMode = 'home' | 'search' | 'article' | 'guide' | 'manual' | 'ai-assistant' | 'tools' | 'tutorial';

interface TecnicoKnowledgeBaseProps {
  machineId?: string;
  initialQuery?: string;
}

export function TecnicoKnowledgeBase({ machineId, initialQuery }: TecnicoKnowledgeBaseProps) {
  const [viewMode, setViewMode] = useState<ViewMode>(initialQuery ? 'search' : 'home');
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [searchFilter, setSearchFilter] = useState<'all' | 'article' | 'guide' | 'manual'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cameFromSection, setCameFromSection] = useState(false);

  const { data: stats, isLoading: statsLoading } = useKBStats();
  const { data: helpfulArticles, isLoading: articlesLoading } = useMostHelpfulArticles(5);
  const recentSearches = useRecentSearches();
  const clearRecentSearches = useClearRecentSearches();

  const handleSearch = (query: string, filter: 'all' | 'article' | 'guide' | 'manual' = 'all') => {
    setSearchQuery(query);
    setSearchFilter(filter);
    setCameFromSection(filter !== 'all');
    setViewMode('search');
  };

  const handleSelectResult = (type: 'article' | 'guide' | 'manual', id: string) => {
    setSelectedId(id);
    setViewMode(type);
  };

  const handleBack = () => {
    if (viewMode === 'search') {
      setViewMode('home');
      setSearchQuery('');
      setSearchFilter('all');
      setCameFromSection(false);
    } else if (viewMode === 'article' || viewMode === 'guide' || viewMode === 'manual') {
      if (cameFromSection) {
        setViewMode('search');
      } else {
        setViewMode('home');
        setSearchQuery('');
        setSearchFilter('all');
      }
      setSelectedId(null);
    } else {
      setViewMode('home');
    }
  };

  // Article/Guide/Manual viewers
  if (viewMode === 'article' && selectedId) {
    return <TecnicoArticleViewer articleId={selectedId} onBack={handleBack} />;
  }

  if (viewMode === 'guide' && selectedId) {
    return <TecnicoGuideViewer templateId={selectedId} onBack={handleBack} />;
  }

  if (viewMode === 'manual' && selectedId) {
    return <TecnicoManualViewer manualId={selectedId} onBack={handleBack} />;
  }

  // AI Assistant view
  if (viewMode === 'ai-assistant') {
    return <TecnicoAIAssistant onBack={handleBack} />;
  }

  // Tools view
  if (viewMode === 'tools') {
    return <TecnicoToolsList onBack={() => setViewMode('home')} />;
  }

  // Tutorial view
  if (viewMode === 'tutorial') {
    return <TecnicoPlatformTutorial onBack={() => setViewMode('home')} />;
  }

  // Search view
  if (viewMode === 'search') {
    return (
      <TecnicoKBSearch
        initialQuery={searchQuery}
        initialFilter={searchFilter}
        onBack={handleBack}
        onSelectResult={handleSelectResult}
      />
    );
  }

  // Home view
  return (
    <div className="flex flex-col h-full bg-background">
      {/* Search Header */}
      <div className="p-4 border-b border-border bg-card">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca articoli, manuali, guide..."
            className="pl-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setViewMode('search')}
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {/* AI Assistant Card */}
          <Card 
            className="cursor-pointer bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20 hover:from-primary/20 hover:to-primary/10 transition-colors"
            onClick={() => setViewMode('ai-assistant')}
          >
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center">
                <Bot className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">Assistente AI</h3>
                <p className="text-sm text-muted-foreground">Chiedi aiuto all'AI per risolvere problemi</p>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </CardContent>
          </Card>

          {/* Tutorial Card */}
          <Card 
            className="cursor-pointer bg-gradient-to-r from-accent/50 to-accent/20 border-accent hover:from-accent/70 hover:to-accent/30 transition-colors"
            onClick={() => setViewMode('tutorial')}
          >
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center">
                <GraduationCap className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">Tutorial Piattaforma</h3>
                <p className="text-sm text-muted-foreground">Scopri come usare tutti i moduli dell'app</p>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </CardContent>
          </Card>

          {/* Section Cards */}
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground mb-3">SEZIONI</h3>
            <div className="grid grid-cols-2 gap-3">
              <Card 
                className="cursor-pointer hover:bg-accent/50 transition-colors"
                onClick={() => handleSearch('', 'article')}
              >
                <CardContent className="p-4 flex flex-col items-center text-center">
                  <div className="h-10 w-10 rounded-full bg-destructive/10 flex items-center justify-center mb-2">
                    <HelpCircle className="h-5 w-5 text-destructive" />
                  </div>
                  <span className="font-medium text-sm">Troubleshooting</span>
                  {statsLoading ? (
                    <Skeleton className="h-4 w-8 mt-1" />
                  ) : (
                    <span className="text-xs text-muted-foreground">{stats?.articles || 0} articoli</span>
                  )}
                </CardContent>
              </Card>

              <Card 
                className="cursor-pointer hover:bg-accent/50 transition-colors"
                onClick={() => handleSearch('', 'guide')}
              >
                <CardContent className="p-4 flex flex-col items-center text-center">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                    <Wrench className="h-5 w-5 text-primary" />
                  </div>
                  <span className="font-medium text-sm">Guide Intervento</span>
                  {statsLoading ? (
                    <Skeleton className="h-4 w-8 mt-1" />
                  ) : (
                    <span className="text-xs text-muted-foreground">{stats?.guides || 0} guide</span>
                  )}
                </CardContent>
              </Card>

              <Card 
                className="cursor-pointer hover:bg-accent/50 transition-colors"
                onClick={() => handleSearch('', 'manual')}
              >
                <CardContent className="p-4 flex flex-col items-center text-center">
                  <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center mb-2">
                    <FileText className="h-5 w-5 text-blue-500" />
                  </div>
                  <span className="font-medium text-sm">Manuali</span>
                  {statsLoading ? (
                    <Skeleton className="h-4 w-8 mt-1" />
                  ) : (
                    <span className="text-xs text-muted-foreground">{stats?.manuals || 0} manuali</span>
                  )}
                </CardContent>
              </Card>

              <Card 
                className="cursor-pointer hover:bg-accent/50 transition-colors"
                onClick={() => handleSearch('', 'article')}
              >
                <CardContent className="p-4 flex flex-col items-center text-center">
                  <div className="h-10 w-10 rounded-full bg-amber-500/10 flex items-center justify-center mb-2">
                    <BookOpen className="h-5 w-5 text-amber-500" />
                  </div>
                  <span className="font-medium text-sm">FAQ</span>
                  <span className="text-xs text-muted-foreground">Domande frequenti</span>
                </CardContent>
              </Card>

              <Card 
                className="cursor-pointer hover:bg-accent/50 transition-colors col-span-2"
                onClick={() => setViewMode('tools')}
              >
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Download className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <span className="font-medium text-sm">Tool</span>
                    <p className="text-xs text-muted-foreground">Scarica strumenti e utility</p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground ml-auto" />
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Recent Searches */}
          {recentSearches.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-muted-foreground">RICERCHE RECENTI</h3>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-6 text-xs"
                  onClick={clearRecentSearches}
                >
                  Cancella
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.slice(0, 5).map((search, idx) => (
                  <Badge 
                    key={idx} 
                    variant="secondary" 
                    className="cursor-pointer hover:bg-secondary/80"
                    onClick={() => handleSearch(search.query)}
                  >
                    <Clock className="h-3 w-3 mr-1" />
                    {search.query}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Most Helpful Articles */}
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground mb-3">ARTICOLI PIÙ UTILI</h3>
            {articlesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {helpfulArticles?.map((article) => (
                  <Card 
                    key={article.id}
                    className="cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={() => handleSelectResult('article', article.id)}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-sm line-clamp-1">{article.title}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className="text-xs">
                              {article.category || 'Generale'}
                            </Badge>
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <ThumbsUp className="h-3 w-3" />
                              {article.helpful_count || 0} utili
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
