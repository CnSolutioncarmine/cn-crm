import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";

export interface UnifiedSearchResult {
  type: 'article' | 'guide' | 'manual';
  id: string;
  title: string;
  excerpt: string;
  category?: string;
  machine_brand?: string;
  machine_model?: string;
  helpful_count?: number;
  steps_count?: number;
  estimated_minutes?: number;
  file_type?: string;
  tags?: string[];
}

export interface RecentSearch {
  query: string;
  timestamp: string;
}

interface ArticleRow {
  id: string;
  title: string;
  content: string | null;
  category: string | null;
  tags: string[] | null;
  helpful_count: number | null;
  views_count?: number | null;
}

interface GuideRow {
  id: string;
  name: string;
  machine_brand: string | null;
  machine_model: string | null;
  fault_type: string | null;
  estimated_duration_minutes: number | null;
  steps: unknown;
}

interface ManualRow {
  id: string;
  file_name: string;
  file_type: string | null;
  parsed_content: string | null;
  source_table: 'machine' | 'model';
}

const RECENT_SEARCHES_KEY = 'kb_recent_searches';
const MAX_RECENT_SEARCHES = 10;

// Helper to bypass deep type instantiation
const query = (table: string) => (supabase as any).from(table);

async function searchArticles(searchTerm: string): Promise<UnifiedSearchResult[]> {
  const { data: titleData } = await query('knowledge_base_articles')
    .select('id, title, content, category, tags, helpful_count')
    .ilike('title', searchTerm)
    .eq('is_draft', false)
    .limit(5);

  const { data: contentData } = await query('knowledge_base_articles')
    .select('id, title, content, category, tags, helpful_count')
    .ilike('content', searchTerm)
    .eq('is_draft', false)
    .limit(5);
  
  const titleRows = (titleData ?? []) as ArticleRow[];
  const contentRows = (contentData ?? []) as ArticleRow[];
  
  // Merge and dedupe
  const seen = new Set<string>();
  const merged: ArticleRow[] = [];
  for (const item of [...titleRows, ...contentRows]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  
  return merged.slice(0, 10).map(a => ({
    type: 'article' as const,
    id: a.id,
    title: a.title,
    excerpt: a.content?.substring(0, 150) + '...' || '',
    category: a.category || undefined,
    helpful_count: a.helpful_count || 0,
    tags: a.tags || []
  }));
}

async function searchGuides(searchTerm: string): Promise<UnifiedSearchResult[]> {
  const { data: nameData } = await query('intervention_templates')
    .select('id, name, machine_brand, machine_model, fault_type, estimated_duration_minutes, steps')
    .ilike('name', searchTerm)
    .eq('is_active', true)
    .limit(5);

  const { data: faultData } = await query('intervention_templates')
    .select('id, name, machine_brand, machine_model, fault_type, estimated_duration_minutes, steps')
    .ilike('fault_type', searchTerm)
    .eq('is_active', true)
    .limit(5);
  
  const nameRows = (nameData ?? []) as GuideRow[];
  const faultRows = (faultData ?? []) as GuideRow[];
  
  const seen = new Set<string>();
  const merged: GuideRow[] = [];
  for (const item of [...nameRows, ...faultRows]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  
  return merged.slice(0, 10).map(g => ({
    type: 'guide' as const,
    id: g.id,
    title: g.name,
    excerpt: g.fault_type || '',
    machine_brand: g.machine_brand || undefined,
    machine_model: g.machine_model || undefined,
    steps_count: Array.isArray(g.steps) ? g.steps.length : 0,
    estimated_minutes: g.estimated_duration_minutes || undefined
  }));
}

async function searchManuals(searchTerm: string): Promise<UnifiedSearchResult[]> {
  // Search machine_manuals
  const { data: machFileData } = await query('machine_manuals')
    .select('id, file_name, file_type, parsed_content')
    .ilike('file_name', searchTerm)
    .limit(5);
  const { data: machContentData } = await query('machine_manuals')
    .select('id, file_name, file_type, parsed_content')
    .ilike('parsed_content', searchTerm)
    .limit(5);

  // Search model_manuals
  const { data: modFileData } = await query('model_manuals')
    .select('id, file_name, manual_type, parsed_content')
    .ilike('file_name', searchTerm)
    .limit(5);
  const { data: modContentData } = await query('model_manuals')
    .select('id, file_name, manual_type, parsed_content')
    .ilike('parsed_content', searchTerm)
    .limit(5);

  const machRows = [...(machFileData ?? []), ...(machContentData ?? [])].map((r: any) => ({ ...r, source_table: 'machine' as const }));
  const modRows = [...(modFileData ?? []), ...(modContentData ?? [])].map((r: any) => ({ ...r, file_type: r.manual_type, source_table: 'model' as const }));

  const seen = new Set<string>();
  const merged: ManualRow[] = [];
  for (const item of [...machRows, ...modRows]) {
    const key = `${item.source_table}-${item.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }

  return merged.slice(0, 10).map(m => ({
    type: 'manual' as const,
    id: m.id,
    title: m.file_name,
    excerpt: m.parsed_content?.substring(0, 150) + '...' || '',
    file_type: m.file_type || undefined
  }));
}

async function fetchAllArticles(): Promise<UnifiedSearchResult[]> {
  const { data } = await query('knowledge_base_articles')
    .select('id, title, content, category, tags, helpful_count')
    .eq('is_draft', false)
    .order('helpful_count', { ascending: false })
    .limit(50);
  return ((data ?? []) as ArticleRow[]).map(a => ({
    type: 'article' as const, id: a.id, title: a.title,
    excerpt: a.content?.substring(0, 150) + '...' || '',
    category: a.category || undefined, helpful_count: a.helpful_count || 0, tags: a.tags || []
  }));
}

async function fetchAllGuides(): Promise<UnifiedSearchResult[]> {
  const { data } = await query('intervention_templates')
    .select('id, name, machine_brand, machine_model, fault_type, estimated_duration_minutes, steps')
    .eq('is_active', true)
    .order('name', { ascending: true })
    .limit(50);
  return ((data ?? []) as GuideRow[]).map(g => ({
    type: 'guide' as const, id: g.id, title: g.name,
    excerpt: g.fault_type || '', machine_brand: g.machine_brand || undefined,
    machine_model: g.machine_model || undefined,
    steps_count: Array.isArray(g.steps) ? g.steps.length : 0,
    estimated_minutes: g.estimated_duration_minutes || undefined
  }));
}

async function fetchAllManuals(): Promise<UnifiedSearchResult[]> {
  const { data: machData } = await query('machine_manuals')
    .select('id, file_name, file_type, parsed_content')
    .order('file_name', { ascending: true })
    .limit(50);
  const { data: modData } = await query('model_manuals')
    .select('id, file_name, manual_type, parsed_content')
    .order('file_name', { ascending: true })
    .limit(50);

  const machRows = ((machData ?? []) as any[]).map(r => ({ ...r, source_table: 'machine' }));
  const modRows = ((modData ?? []) as any[]).map(r => ({ ...r, file_type: r.manual_type, source_table: 'model' }));

  return [...machRows, ...modRows].map(m => ({
    type: 'manual' as const,
    id: m.id,
    title: m.file_name,
    excerpt: m.parsed_content?.substring(0, 150) + '...' || '',
    file_type: m.file_type || undefined
  }));
}

export function useUnifiedKBSearch(searchQuery: string, filter: 'all' | 'article' | 'guide' | 'manual' = 'all') {
  const isBrowseMode = !searchQuery || searchQuery.length < 2;
  const isSearchMode = searchQuery.length >= 2;

  return useQuery({
    queryKey: ['unified-kb-search', searchQuery, filter],
    queryFn: async (): Promise<UnifiedSearchResult[]> => {
      // Browse mode: fetch all items (no query or query too short)
      if (isBrowseMode) {
        const results: UnifiedSearchResult[] = [];
        if (filter === 'all' || filter === 'article') results.push(...await fetchAllArticles());
        if (filter === 'all' || filter === 'guide') results.push(...await fetchAllGuides());
        if (filter === 'all' || filter === 'manual') results.push(...await fetchAllManuals());
        return results;
      }

      // Search mode
      const searchTerm = `%${searchQuery}%`;
      const results: UnifiedSearchResult[] = [];

      if (filter === 'all' || filter === 'article') {
        results.push(...await searchArticles(searchTerm));
      }
      if (filter === 'all' || filter === 'guide') {
        results.push(...await searchGuides(searchTerm));
      }
      if (filter === 'all' || filter === 'manual') {
        results.push(...await searchManuals(searchTerm));
      }
      return results;
    },
    enabled: true
  });
}

async function fetchHelpfulArticles(limit: number): Promise<ArticleRow[]> {
  const { data } = await query('knowledge_base_articles')
    .select('id, title, content, category, tags, helpful_count, views_count')
    .eq('is_draft', false)
    .order('helpful_count', { ascending: false })
    .limit(limit);

  return (data ?? []) as ArticleRow[];
}

export function useMostHelpfulArticles(limit = 5) {
  return useQuery({
    queryKey: ['most-helpful-articles', limit],
    queryFn: () => fetchHelpfulArticles(limit)
  });
}

async function fetchKBStats(): Promise<{ articles: number; guides: number; manuals: number }> {
  const articlesResult = await query('knowledge_base_articles')
    .select('id', { count: 'exact', head: true })
    .eq('is_draft', false);

  const guidesResult = await query('intervention_templates')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true);

  const machManualsResult = await query('machine_manuals')
    .select('id', { count: 'exact', head: true });

  const modManualsResult = await query('model_manuals')
    .select('id', { count: 'exact', head: true });

  return {
    articles: articlesResult.count || 0,
    guides: guidesResult.count || 0,
    manuals: (machManualsResult.count || 0) + (modManualsResult.count || 0)
  };
}

export function useKBStats() {
  return useQuery({
    queryKey: ['kb-stats'],
    queryFn: fetchKBStats
  });
}

export function useRecentSearches() {
  const [searches, setSearches] = useState<RecentSearch[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (stored) {
      try {
        setSearches(JSON.parse(stored));
      } catch {
        setSearches([]);
      }
    }
  }, []);

  return searches;
}

export function useSaveSearch() {
  return (searchQuery: string) => {
    if (!searchQuery || searchQuery.length < 2) return;

    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    let searches: RecentSearch[] = [];
    
    try {
      searches = stored ? JSON.parse(stored) : [];
    } catch {
      searches = [];
    }

    searches = searches.filter(s => s.query.toLowerCase() !== searchQuery.toLowerCase());
    searches.unshift({ query: searchQuery, timestamp: new Date().toISOString() });
    searches = searches.slice(0, MAX_RECENT_SEARCHES);
    
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(searches));
  };
}

export function useClearRecentSearches() {
  return () => {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  };
}
