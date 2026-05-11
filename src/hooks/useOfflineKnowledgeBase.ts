import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

const KB_CACHE_KEY = 'offline_knowledge_base';
const KB_CACHE_EXPIRY = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface KnowledgeArticle {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  machineModel?: string;
  machineBrand?: string;
  errorCode?: string;
  solution?: string;
  createdAt: string;
  updatedAt: string;
}

interface CachedKnowledgeBase {
  articles: KnowledgeArticle[];
  timestamp: number;
  version: string;
}

export const useOfflineKnowledgeBase = () => {
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [searchResults, setSearchResults] = useState<KnowledgeArticle[]>([]);
  const { toast } = useToast();

  // Load cached articles on mount
  useEffect(() => {
    loadCachedArticles();
  }, []);

  const loadCachedArticles = useCallback(() => {
    try {
      const cached = localStorage.getItem(KB_CACHE_KEY);
      if (cached) {
        const data: CachedKnowledgeBase = JSON.parse(cached);
        
        // Check if cache is still valid
        if (Date.now() - data.timestamp < KB_CACHE_EXPIRY) {
          setArticles(data.articles);
          setLastSync(new Date(data.timestamp));
          return true;
        }
      }
    } catch (err) {
      console.error('Error loading cached KB:', err);
    }
    return false;
  }, []);

  // Sync knowledge base from server
  const syncKnowledgeBase = useCallback(async () => {
    if (!navigator.onLine) {
      toast({
        title: "Offline",
        description: "Sincronizzazione non disponibile offline",
        variant: "destructive"
      });
      return false;
    }

    setIsLoading(true);

    try {
      const { data, error } = await supabase
        .from('knowledge_base_articles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mappedArticles: KnowledgeArticle[] = (data || []).map(article => ({
        id: article.id,
        title: article.title,
        content: article.content || '',
        category: article.category || 'Generale',
        tags: article.tags || [],
        machineModel: article.related_machine_models?.[0] || undefined,
        machineBrand: article.related_machine_brands?.[0] || undefined,
        errorCode: undefined,
        solution: undefined,
        createdAt: article.created_at,
        updatedAt: article.updated_at
      }));

      // Save to cache
      const cacheData: CachedKnowledgeBase = {
        articles: mappedArticles,
        timestamp: Date.now(),
        version: '1.0'
      };
      localStorage.setItem(KB_CACHE_KEY, JSON.stringify(cacheData));

      setArticles(mappedArticles);
      setLastSync(new Date());

      toast({
        title: "Knowledge Base sincronizzata",
        description: `${mappedArticles.length} articoli disponibili offline`,
      });

      return true;
    } catch (err) {
      console.error('Error syncing KB:', err);
      toast({
        title: "Errore sincronizzazione",
        description: "Impossibile aggiornare la knowledge base",
        variant: "destructive"
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  // Search articles (works offline)
  const searchArticles = useCallback((query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return [];
    }

    const lowerQuery = query.toLowerCase();
    const results = articles.filter(article => {
      return (
        article.title.toLowerCase().includes(lowerQuery) ||
        article.content.toLowerCase().includes(lowerQuery) ||
        article.category.toLowerCase().includes(lowerQuery) ||
        article.tags.some(tag => tag.toLowerCase().includes(lowerQuery)) ||
        (article.machineModel && article.machineModel.toLowerCase().includes(lowerQuery)) ||
        (article.machineBrand && article.machineBrand.toLowerCase().includes(lowerQuery)) ||
        (article.errorCode && article.errorCode.toLowerCase().includes(lowerQuery))
      );
    });

    setSearchResults(results);
    return results;
  }, [articles]);

  // Search by error code
  const searchByErrorCode = useCallback((errorCode: string) => {
    const results = articles.filter(article => 
      article.errorCode && article.errorCode.toLowerCase() === errorCode.toLowerCase()
    );
    setSearchResults(results);
    return results;
  }, [articles]);

  // Search by machine model
  const searchByMachine = useCallback((brand?: string, model?: string) => {
    const results = articles.filter(article => {
      const brandMatch = !brand || 
        (article.machineBrand && article.machineBrand.toLowerCase().includes(brand.toLowerCase()));
      const modelMatch = !model || 
        (article.machineModel && article.machineModel.toLowerCase().includes(model.toLowerCase()));
      return brandMatch && modelMatch;
    });
    setSearchResults(results);
    return results;
  }, [articles]);

  // Get article by ID
  const getArticle = useCallback((id: string) => {
    return articles.find(article => article.id === id);
  }, [articles]);

  // Get articles by category
  const getByCategory = useCallback((category: string) => {
    return articles.filter(article => article.category === category);
  }, [articles]);

  // Get all unique categories
  const getCategories = useCallback(() => {
    return [...new Set(articles.map(article => article.category))];
  }, [articles]);

  // Clear cache
  const clearCache = useCallback(() => {
    localStorage.removeItem(KB_CACHE_KEY);
    setArticles([]);
    setLastSync(null);
    toast({
      title: "Cache Knowledge Base svuotata",
    });
  }, [toast]);

  // Get cache size
  const getCacheSize = useCallback(() => {
    const cached = localStorage.getItem(KB_CACHE_KEY);
    return cached ? new Blob([cached]).size : 0;
  }, []);

  return {
    articles,
    searchResults,
    isLoading,
    lastSync,
    syncKnowledgeBase,
    searchArticles,
    searchByErrorCode,
    searchByMachine,
    getArticle,
    getByCategory,
    getCategories,
    clearCache,
    getCacheSize,
    articleCount: articles.length
  };
};
