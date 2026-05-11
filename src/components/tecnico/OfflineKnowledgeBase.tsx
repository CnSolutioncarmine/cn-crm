import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Search, 
  RefreshCw, 
  BookOpen, 
  Tag, 
  Printer, 
  AlertCircle, 
  ChevronRight,
  Clock,
  WifiOff,
  CheckCircle,
  Lightbulb
} from 'lucide-react';
import { useOfflineKnowledgeBase, KnowledgeArticle } from '@/hooks/useOfflineKnowledgeBase';
import { formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';

interface OfflineKnowledgeBaseProps {
  machineModel?: string;
  machineBrand?: string;
  errorCode?: string;
}

export const OfflineKnowledgeBase: React.FC<OfflineKnowledgeBaseProps> = ({
  machineModel,
  machineBrand,
  errorCode
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<KnowledgeArticle | null>(null);
  const [activeTab, setActiveTab] = useState('search');
  
  const {
    articles,
    searchResults,
    isLoading,
    lastSync,
    syncKnowledgeBase,
    searchArticles,
    searchByErrorCode,
    searchByMachine,
    getCategories,
    getByCategory,
    articleCount
  } = useOfflineKnowledgeBase();

  // Auto-search if error code or machine is provided
  useEffect(() => {
    if (errorCode) {
      searchByErrorCode(errorCode);
      setActiveTab('search');
    } else if (machineBrand || machineModel) {
      searchByMachine(machineBrand, machineModel);
      setActiveTab('search');
    }
  }, [errorCode, machineBrand, machineModel, searchByErrorCode, searchByMachine]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (query.trim()) {
      searchArticles(query);
    }
  };

  const categories = getCategories();
  const isOnline = navigator.onLine;

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  if (selectedArticle) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => setSelectedArticle(null)}
            >
              ← Indietro
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px]">
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold">{selectedArticle.title}</h2>
                <div className="flex flex-wrap gap-2 mt-2">
                  <Badge variant="secondary">{selectedArticle.category}</Badge>
                  {selectedArticle.machineModel && (
                    <Badge variant="outline">
                      <Printer className="h-3 w-3 mr-1" />
                      {selectedArticle.machineBrand} {selectedArticle.machineModel}
                    </Badge>
                  )}
                  {selectedArticle.errorCode && (
                    <Badge variant="destructive">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      {selectedArticle.errorCode}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="prose prose-sm max-w-none">
                <h4>Descrizione</h4>
                <p className="whitespace-pre-wrap">{selectedArticle.content}</p>
              </div>

              {selectedArticle.solution && (
                <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Lightbulb className="h-4 w-4 text-green-600" />
                    <h4 className="font-medium text-green-800 dark:text-green-200">Soluzione</h4>
                  </div>
                  <p className="text-sm text-green-700 dark:text-green-300 whitespace-pre-wrap">
                    {selectedArticle.solution}
                  </p>
                </div>
              )}

              {selectedArticle.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selectedArticle.tags.map(tag => (
                    <Badge 
                      key={tag} 
                      variant="outline" 
                      className="text-xs cursor-pointer"
                      onClick={() => {
                        setSelectedArticle(null);
                        handleSearch(tag);
                      }}
                    >
                      <Tag className="h-2 w-2 mr-1" />
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            Knowledge Base
          </CardTitle>
          <div className="flex items-center gap-2">
            {!isOnline && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <WifiOff className="h-3 w-3" />
                Offline
              </Badge>
            )}
            <Badge variant="outline">{articleCount} articoli</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Sync Status */}
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-3 w-3" />
            {lastSync ? (
              <span>
                Ultimo sync: {formatDistanceToNow(lastSync, { addSuffix: true, locale: it })}
              </span>
            ) : (
              <span>Mai sincronizzato</span>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={syncKnowledgeBase}
            disabled={isLoading || !isOnline}
          >
            <RefreshCw className={`h-3 w-3 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            Sync
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca problema, codice errore, modello..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="search">Risultati</TabsTrigger>
            <TabsTrigger value="categories">Categorie</TabsTrigger>
          </TabsList>

          <TabsContent value="search" className="mt-4">
            <ScrollArea className="h-[280px]">
              {searchQuery && searchResults.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  Nessun risultato per "{searchQuery}"
                </p>
              ) : searchQuery ? (
                <div className="space-y-2">
                  {searchResults.map(article => (
                    <ArticleCard 
                      key={article.id} 
                      article={article}
                      onClick={() => setSelectedArticle(article)}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {articles.slice(0, 10).map(article => (
                    <ArticleCard 
                      key={article.id} 
                      article={article}
                      onClick={() => setSelectedArticle(article)}
                    />
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="categories" className="mt-4">
            <ScrollArea className="h-[280px]">
              <div className="space-y-2">
                {categories.map(category => {
                  const categoryArticles = getByCategory(category);
                  return (
                    <Button
                      key={category}
                      variant="ghost"
                      className="w-full justify-between h-auto py-3"
                      onClick={() => {
                        handleSearch(category);
                        setActiveTab('search');
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <Tag className="h-4 w-4" />
                        <span>{category}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">{categoryArticles.length}</Badge>
                        <ChevronRight className="h-4 w-4" />
                      </div>
                    </Button>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

interface ArticleCardProps {
  article: KnowledgeArticle;
  onClick: () => void;
}

const ArticleCard: React.FC<ArticleCardProps> = ({ article, onClick }) => (
  <Button
    variant="ghost"
    className="w-full justify-start h-auto py-3 px-3"
    onClick={onClick}
  >
    <div className="flex-1 text-left">
      <p className="font-medium text-sm line-clamp-1">{article.title}</p>
      <div className="flex items-center gap-2 mt-1">
        <Badge variant="outline" className="text-xs">{article.category}</Badge>
        {article.errorCode && (
          <Badge variant="destructive" className="text-xs">
            {article.errorCode}
          </Badge>
        )}
        {article.solution && (
          <CheckCircle className="h-3 w-3 text-green-500" />
        )}
      </div>
    </div>
    <ChevronRight className="h-4 w-4 text-muted-foreground" />
  </Button>
);
