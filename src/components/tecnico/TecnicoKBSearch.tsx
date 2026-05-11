import { useState, useEffect } from "react";
import { ArrowLeft, Search, X, FileText, Wrench, BookOpen, Clock, ThumbsUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUnifiedKBSearch, useSaveSearch, UnifiedSearchResult } from "@/hooks/useTecnicoKnowledgeBase";

interface TecnicoKBSearchProps {
  initialQuery?: string;
  initialFilter?: 'all' | 'article' | 'guide' | 'manual';
  onBack: () => void;
  onSelectResult: (type: 'article' | 'guide' | 'manual', id: string) => void;
}

const filterTitles: Record<string, string> = {
  all: 'Ricerca',
  article: 'Articoli',
  guide: 'Guide Intervento',
  manual: 'Manuali',
};

export function TecnicoKBSearch({ initialQuery = '', initialFilter = 'all', onBack, onSelectResult }: TecnicoKBSearchProps) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<'all' | 'article' | 'guide' | 'manual'>(initialFilter);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  
  const { data: results, isLoading } = useUnifiedKBSearch(debouncedQuery, filter);
  const saveSearch = useSaveSearch();

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      if (query.length >= 2) {
        saveSearch(query);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const getTypeIcon = (type: UnifiedSearchResult['type']) => {
    switch (type) {
      case 'article':
        return <BookOpen className="h-4 w-4 text-amber-500" />;
      case 'guide':
        return <Wrench className="h-4 w-4 text-primary" />;
      case 'manual':
        return <FileText className="h-4 w-4 text-blue-500" />;
    }
  };

  const getTypeLabel = (type: UnifiedSearchResult['type']) => {
    switch (type) {
      case 'article':
        return 'Articolo';
      case 'guide':
        return 'Guida';
      case 'manual':
        return 'Manuale';
    }
  };

  const filteredResults = results || [];

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="p-4 border-b border-border bg-card space-y-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-semibold">{filterTitles[filter]}</h1>
        </div>
        
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca..."
            className="pl-10 pr-10"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          {query && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
              onClick={() => setQuery('')}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList className="w-full grid grid-cols-4">
            <TabsTrigger value="all" className="text-xs">Tutti</TabsTrigger>
            <TabsTrigger value="article" className="text-xs">Articoli</TabsTrigger>
            <TabsTrigger value="guide" className="text-xs">Guide</TabsTrigger>
            <TabsTrigger value="manual" className="text-xs">Manuali</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Results */}
      <ScrollArea className="flex-1">
        <div className="p-4">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Search className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>Nessun risultato per "{query}"</p>
              <p className="text-sm mt-2">Prova con termini diversi</p>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-4">
                {filteredResults.length} risultat{filteredResults.length === 1 ? 'o' : 'i'}
              </p>
              <div className="space-y-3">
                {filteredResults.map((result) => (
                  <Card
                    key={`${result.type}-${result.id}`}
                    className="cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={() => onSelectResult(result.type, result.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                          {getTypeIcon(result.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="secondary" className="text-xs">
                              {getTypeLabel(result.type)}
                            </Badge>
                            {result.category && (
                              <Badge variant="outline" className="text-xs">
                                {result.category}
                              </Badge>
                            )}
                          </div>
                          <h4 className="font-medium text-sm line-clamp-1">{result.title}</h4>
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                            {result.excerpt}
                          </p>
                          <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                            {result.machine_brand && (
                              <span>{result.machine_brand} {result.machine_model}</span>
                            )}
                            {result.type === 'guide' && result.steps_count && (
                              <span className="flex items-center gap-1">
                                <Wrench className="h-3 w-3" />
                                {result.steps_count} passi
                              </span>
                            )}
                            {result.type === 'guide' && result.estimated_minutes && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                ~{result.estimated_minutes} min
                              </span>
                            )}
                            {result.type === 'article' && result.helpful_count !== undefined && (
                              <span className="flex items-center gap-1">
                                <ThumbsUp className="h-3 w-3" />
                                {result.helpful_count} utili
                              </span>
                            )}
                            {result.type === 'manual' && result.file_type && (
                              <span className="uppercase">{result.file_type}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
