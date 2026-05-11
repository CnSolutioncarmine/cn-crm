import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { ArrowLeft, Search, FileText, Download, ChevronRight, ChevronDown, ChevronUp, Loader2, Maximize2, Minimize2, AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getManualDownloadUrl } from "@/hooks/useMachineManuals";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/use-debounce";

interface TecnicoManualViewerProps {
  manualId: string;
  onBack: () => void;
}

interface ManualSection {
  title: string;
  content: string;
  subsections?: ManualSection[];
}

interface SearchIndexEntry {
  path: string;
  title: string;
  text: string;
}

interface CrossPageResult {
  path: string;
  title: string;
  matchCount: number;
  snippets: string[];
}

type IframeStatus = 'loading' | 'ready' | 'error';

const IFRAME_TIMEOUT_MS = 45000;
const MAX_RETRIES = 2;

function buildSnippets(text: string, query: string, maxSnippets = 3): string[] {
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const snippets: string[] = [];
  let startIdx = 0;
  while (snippets.length < maxSnippets) {
    const idx = lowerText.indexOf(lowerQuery, startIdx);
    if (idx === -1) break;
    const snippetStart = Math.max(0, idx - 40);
    const snippetEnd = Math.min(text.length, idx + query.length + 40);
    let snippet = '';
    if (snippetStart > 0) snippet += '...';
    snippet += text.substring(snippetStart, snippetEnd);
    if (snippetEnd < text.length) snippet += '...';
    snippets.push(snippet);
    startIdx = idx + query.length;
  }
  return snippets;
}

function countOccurrences(text: string, query: string): number {
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  let count = 0;
  let idx = 0;
  while (true) {
    idx = lowerText.indexOf(lowerQuery, idx);
    if (idx === -1) break;
    count++;
    idx += lowerQuery.length;
  }
  return count;
}

export function TecnicoManualViewer({ manualId, onBack }: TecnicoManualViewerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [iframeStatus, setIframeStatus] = useState<IframeStatus>('loading');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [errorDetail, setErrorDetail] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState('index.html');
  const [isNavigating, setIsNavigating] = useState(false);
  const [htmlSearchQuery, setHtmlSearchQuery] = useState('');
  const [htmlSearchTotal, setHtmlSearchTotal] = useState(0);
  const [htmlSearchCurrent, setHtmlSearchCurrent] = useState(0);
  const [showCrossPageResults, setShowCrossPageResults] = useState(false);
  const [pendingSearchAfterNav, setPendingSearchAfterNav] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const htmlCacheRef = useRef<Map<string, string>>(new Map());

  const debouncedSearchQuery = useDebounce(htmlSearchQuery, 300);

  const { data: manual, isLoading } = useQuery({
    queryKey: ['manual-detail', manualId],
    queryFn: async () => {
      const { data: mm } = await supabase
        .from('machine_manuals')
        .select(`*, machine:machines(brand, model, serial_number)`)
        .eq('id', manualId)
        .single();
      if (mm) return { ...mm, _bucket: 'machine-manuals' };

      const { data: mdl, error: mdlErr } = await supabase
        .from('model_manuals')
        .select('*')
        .eq('id', manualId)
        .single();
      if (mdl) return { ...mdl, _bucket: 'model-documents' };

      throw mdlErr || new Error('Manual not found');
    }
  });

  const isZipManual = manual?.file_name?.toLowerCase().endsWith('.zip');
  const isExtracted = !!(manual as any)?.is_extracted && !!(manual as any)?.extracted_base_path;

  const baseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/serve-manual-html`;

  const buildUrl = useCallback((path: string) => {
    return `${baseUrl}?manualId=${encodeURIComponent(manualId)}&path=${encodeURIComponent(path)}`;
  }, [manualId, baseUrl]);

  const iframeSrc = isZipManual && !isExtracted ? buildUrl(currentPath) : null;

  // Load search index for extracted manuals
  const { data: searchIndex } = useQuery<SearchIndexEntry[]>({
    queryKey: ['manual-search-index', manualId, isExtracted],
    queryFn: async () => {
      if (!isExtracted || !manual) return [];
      const bucket = (manual as any)._bucket;
      const basePath = (manual as any).extracted_base_path;
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(`${basePath}/_search_index.json`, 3600);
      if (error || !data?.signedUrl) return [];
      const res = await fetch(data.signedUrl);
      if (!res.ok) return [];
      return await res.json();
    },
    enabled: !!isExtracted && !!manual,
    staleTime: Infinity,
  });

  // Cross-page search results
  const crossPageResults = useMemo<CrossPageResult[]>(() => {
    if (!searchIndex || !debouncedSearchQuery || debouncedSearchQuery.length < 2) return [];
    const results: CrossPageResult[] = [];
    for (const entry of searchIndex) {
      const matchCount = countOccurrences(entry.text, debouncedSearchQuery);
      if (matchCount > 0) {
        results.push({
          path: entry.path,
          title: entry.title || entry.path,
          matchCount,
          snippets: buildSnippets(entry.text, debouncedSearchQuery),
        });
      }
    }
    results.sort((a, b) => b.matchCount - a.matchCount);
    return results;
  }, [searchIndex, debouncedSearchQuery]);

  const totalCrossPageMatches = useMemo(() =>
    crossPageResults.reduce((sum, r) => sum + r.matchCount, 0),
    [crossPageResults]
  );

  // Listen for navigation + search messages from iframe
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.type === 'manual-navigate' && e.data?.url) {
        try {
          const url = new URL(e.data.url);
          const path = url.searchParams.get('path');
          if (path) {
            setCurrentPath(path);
          }
        } catch {
          // ignore invalid URLs
        }
      }

      if (e.data?.type === 'manual-search-result') {
        setHtmlSearchTotal(Number(e.data.total || 0));
        setHtmlSearchCurrent(Number(e.data.current || 0));
      }
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  // For extracted manuals: get signed URL for direct file serving
  const [extractedUrl, setExtractedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isZipManual || !isExtracted || !manual) return;
    const bucket = (manual as any)._bucket;
    const basePath = (manual as any).extracted_base_path;
    const targetFile = currentPath || 'index.html';
    const fullPath = `${basePath}/${targetFile}`;

    const getUrl = async () => {
      setIframeStatus('loading');
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(fullPath, 3600);
      if (error || !data?.signedUrl) {
        console.error('Signed URL error:', error);
        setErrorDetail('Impossibile ottenere URL per il file estratto');
        setIframeStatus('error');
        return;
      }
      setExtractedUrl(data.signedUrl);
      setIframeStatus('ready');
      setIsNavigating(false);
    };
    getUrl();
  }, [isZipManual, isExtracted, manual, currentPath, retryKey]);

  // When iframe loads after navigation with pending search, trigger the search
  const handleIframeLoad = useCallback(() => {
    setIframeStatus('ready');
    setIsNavigating(false);
    if (pendingSearchAfterNav) {
      // Small delay to let the page render
      setTimeout(() => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'manual-search', query: pendingSearchAfterNav },
          '*'
        );
      }, 300);
      setPendingSearchAfterNav(null);
    }
  }, [pendingSearchAfterNav]);

  // Fetch HTML content via fetch() for NON-extracted manuals (legacy fallback)
  useEffect(() => {
    if (!isZipManual || isExtracted || !iframeSrc) return;

    const injectInterceptor = (html: string) => {
      const interceptorScript = `
<script>
(function() {
  var searchState = { marks: [], current: -1 };

  function clearSearchMarks() {
    searchState.marks.forEach(function(mark) {
      if (!mark || !mark.parentNode) return;
      var text = document.createTextNode(mark.textContent || '');
      mark.parentNode.replaceChild(text, mark);
    });
    searchState.marks = [];
    searchState.current = -1;
  }

  function getTextNodes(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        var tag = parent.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'MARK') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  }

  function highlightQuery(query) {
    clearSearchMarks();
    if (!query) {
      window.parent.postMessage({ type: 'manual-search-result', total: 0, current: 0 }, '*');
      return;
    }

    var regex = new RegExp(query.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'), 'gi');
    var nodes = getTextNodes(document.body);

    nodes.forEach(function(node) {
      var text = node.nodeValue || '';
      if (!regex.test(text)) return;
      regex.lastIndex = 0;

      var frag = document.createDocumentFragment();
      var lastIndex = 0;
      var match;

      while ((match = regex.exec(text)) !== null) {
        var before = text.slice(lastIndex, match.index);
        if (before) frag.appendChild(document.createTextNode(before));

        var mark = document.createElement('mark');
        mark.textContent = match[0];
        mark.setAttribute('data-manual-search', '1');
        mark.style.backgroundColor = 'hsl(52 100% 72%)';
        mark.style.color = 'hsl(222 47% 11%)';
        frag.appendChild(mark);
        searchState.marks.push(mark);

        lastIndex = match.index + match[0].length;
      }

      var after = text.slice(lastIndex);
      if (after) frag.appendChild(document.createTextNode(after));
      if (node.parentNode) node.parentNode.replaceChild(frag, node);
    });

    if (searchState.marks.length > 0) {
      searchState.current = 0;
      focusCurrentMark();
    }

    window.parent.postMessage({
      type: 'manual-search-result',
      total: searchState.marks.length,
      current: searchState.marks.length > 0 ? searchState.current + 1 : 0
    }, '*');
  }

  function focusCurrentMark() {
    searchState.marks.forEach(function(mark, i) {
      if (!mark) return;
      mark.style.outline = i === searchState.current ? '2px solid hsl(221 83% 53%)' : 'none';
    });

    var currentMark = searchState.marks[searchState.current];
    if (currentMark && currentMark.scrollIntoView) {
      currentMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function moveSearch(direction) {
    if (!searchState.marks.length) return;
    searchState.current = (searchState.current + direction + searchState.marks.length) % searchState.marks.length;
    focusCurrentMark();
    window.parent.postMessage({
      type: 'manual-search-result',
      total: searchState.marks.length,
      current: searchState.current + 1
    }, '*');
  }

  window.addEventListener('message', function(e) {
    if (e.data?.type === 'manual-search') {
      highlightQuery(String(e.data.query || '').trim());
    }
    if (e.data?.type === 'manual-search-next') moveSearch(1);
    if (e.data?.type === 'manual-search-prev') moveSearch(-1);
  });

  document.addEventListener('click', function(e) {
    var link = e.target.closest('a[href]');
    if (!link) return;
    var href = link.getAttribute('href');
    if (!href || href.startsWith('javascript:')) return;
    if (href.startsWith('#')) {
      var hash = href.substring(1);
      var el = document.getElementById(hash) || document.querySelector('[name="' + hash + '"]');
      if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth' }); }
      return;
    }
    if (href.includes('serve-manual-html') || !href.startsWith('http')) {
      e.preventDefault();
      e.stopPropagation();
      var fullUrl = href.startsWith('http') ? href : new URL(href, '${iframeSrc}').href;
      window.parent.postMessage({ type: 'manual-navigate', url: fullUrl }, '*');
    }
  }, true);

  document.addEventListener('submit', function(e) { e.preventDefault(); }, true);
})();
</script>`;
      return html.replace('</body>', interceptorScript + '</body>');
    };

    const cached = htmlCacheRef.current.get(currentPath);
    if (cached) {
      setHtmlContent(injectInterceptor(cached));
      setIframeStatus('ready');
      setIsNavigating(false);
      return;
    }

    const isFirstLoad = !htmlContent;
    if (isFirstLoad) {
      setIframeStatus('loading');
    } else {
      setIsNavigating(true);
    }
    setErrorDetail('');

    let cancelled = false;
    let currentController: AbortController | null = null;

    const fetchWithRetry = async (attempt = 0) => {
      if (cancelled) return;
      currentController = new AbortController();
      const timer = setTimeout(() => currentController?.abort(), IFRAME_TIMEOUT_MS);

      try {
        const res = await fetch(iframeSrc, { signal: currentController.signal });
        clearTimeout(timer);
        if (cancelled) return;
        if (!res.ok) {
          const body = await res.text().catch(() => '');
          try {
            const json = JSON.parse(body);
            throw new Error(json.message || json.hint || `HTTP ${res.status}`);
          } catch (e) {
            if (e instanceof SyntaxError) throw new Error(`Errore HTTP ${res.status}`);
            throw e;
          }
        }
        const html = await res.text();
        if (cancelled) return;
        htmlCacheRef.current.set(currentPath, html);
        setHtmlContent(injectInterceptor(html));
        setIframeStatus('ready');
        setIsNavigating(false);
      } catch (err: any) {
        clearTimeout(timer);
        if (cancelled) return;
        if (attempt < MAX_RETRIES) {
          const delay = (attempt + 1) * 1500;
          console.log(`Manual fetch attempt ${attempt + 1} failed, retrying in ${delay}ms...`);
          await new Promise(r => setTimeout(r, delay));
          if (!cancelled) return fetchWithRetry(attempt + 1);
        }
        if (err.name === 'AbortError') {
          setErrorDetail('Timeout: il manuale non ha risposto. Riprova.');
        } else {
          setErrorDetail('Errore di rete: ' + String(err.message || err));
        }
        setIframeStatus('error');
        setIsNavigating(false);
      }
    };

    fetchWithRetry();

    return () => {
      cancelled = true;
      currentController?.abort();
    };
  }, [isZipManual, isExtracted, iframeSrc, retryKey, currentPath]);

  const handleRetry = useCallback(() => {
    htmlCacheRef.current.delete(currentPath);
    setRetryKey((k) => k + 1);
  }, [currentPath]);

  // Send search query to iframe (for current page highlighting)
  useEffect(() => {
    if (!isZipManual || iframeStatus !== 'ready') return;
    const iframeWindow = iframeRef.current?.contentWindow;
    if (!iframeWindow) return;

    iframeWindow.postMessage({ type: 'manual-search', query: htmlSearchQuery }, '*');
  }, [isZipManual, iframeStatus, htmlSearchQuery, htmlContent]);

  const handleHtmlSearchNext = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'manual-search-next' }, '*');
  }, []);

  const handleHtmlSearchPrev = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: 'manual-search-prev' }, '*');
  }, []);

  const handleCrossPageNavigate = useCallback((path: string) => {
    setShowCrossPageResults(false);
    setPendingSearchAfterNav(htmlSearchQuery);
    setCurrentPath(path);
  }, [htmlSearchQuery]);

  const toggleSection = (sectionTitle: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionTitle)) {
      newExpanded.delete(sectionTitle);
    } else {
      newExpanded.add(sectionTitle);
    }
    setExpandedSections(newExpanded);
  };

  const handleDownload = async () => {
    if (!manual?.file_path) {
      toast.error("File non disponibile");
      return;
    }
    try {
      const url = getManualDownloadUrl(manual.file_path);
      window.open(url, '_blank');
    } catch {
      toast.error("Errore nel download");
    }
  };

  const parseSections = (content: string): ManualSection[] => {
    if (!content) return [];
    const lines = content.split('\n');
    const sections: ManualSection[] = [];
    let currentSection: ManualSection | null = null;
    let currentContent: string[] = [];

    for (const line of lines) {
      const sectionMatch = line.match(/^(\d+\.?.?\s*[A-Z].*|[A-Z]{2,}.*:?$)/);
      if (sectionMatch) {
        if (currentSection) {
          currentSection.content = currentContent.join('\n').trim();
          sections.push(currentSection);
        }
        currentSection = { title: line.trim(), content: '' };
        currentContent = [];
      } else if (currentSection) {
        currentContent.push(line);
      } else {
        if (sections.length === 0 && line.trim()) {
          sections.push({ title: 'Introduzione', content: line });
        }
      }
    }
    if (currentSection) {
      currentSection.content = currentContent.join('\n').trim();
      sections.push(currentSection);
    }
    return sections.length > 0 ? sections : [{ title: 'Contenuto', content: content }];
  };

  const filterContent = (content: string, query: string): string => {
    if (!query) return content;
    const lines = content.split('\n');
    const matchedLines: string[] = [];
    const queryLower = query.toLowerCase();
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(queryLower)) {
        const start = Math.max(0, i - 1);
        const end = Math.min(lines.length, i + 2);
        for (let j = start; j < end; j++) {
          if (!matchedLines.includes(lines[j])) {
            matchedLines.push(lines[j]);
          }
        }
      }
    }
    return matchedLines.length > 0
      ? matchedLines.join('\n')
      : `Nessun risultato per "${query}"`;
  };

  // Highlight text helper
  const highlightText = (text: string, query: string) => {
    if (!query) return text;
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? <mark key={i} className="bg-yellow-200 dark:bg-yellow-800 px-0.5 rounded">{part}</mark> : part
    );
  };

  // Error fallback card
  const ErrorFallback = ({ fullscreen = false }: { fullscreen?: boolean }) => (
    <div className={`flex items-center justify-center ${fullscreen ? 'flex-1' : ''} p-6`}>
      <Card className="max-w-md w-full">
        <CardContent className="p-6 text-center space-y-4">
          <AlertTriangle className="h-12 w-12 mx-auto text-destructive" />
          <div>
            <h3 className="font-semibold text-lg">Manuale HTML non raggiungibile</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {errorDetail || 'Non è stato possibile caricare il manuale. La funzione backend potrebbe non essere disponibile.'}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Button onClick={handleRetry} variant="default" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Riprova
            </Button>
            <Button onClick={handleDownload} variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Scarica ZIP originale
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  // Cross-page search results dropdown
  const CrossPageSearchResults = () => {
    if (!showCrossPageResults || crossPageResults.length === 0) return null;
    return (
      <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-popover border border-border rounded-lg shadow-lg max-h-[60vh] sm:max-h-80 overflow-y-auto overscroll-contain">
        <div className="p-2 border-b border-border sticky top-0 bg-popover">
          <span className="text-xs text-muted-foreground font-medium">
            {totalCrossPageMatches} risultati in {crossPageResults.length} pagine
          </span>
        </div>
        {crossPageResults.map((result) => (
          <button
            key={result.path}
            className="w-full text-left px-3 py-2.5 sm:py-2 hover:bg-accent/50 active:bg-accent transition-colors border-b border-border last:border-b-0"
            onClick={() => handleCrossPageNavigate(result.path)}
          >
            <div className="flex items-center justify-between mb-0.5 gap-2">
              <span className="text-sm font-medium truncate flex-1 min-w-0">
                {result.title || result.path}
              </span>
              <Badge variant="secondary" className="text-[10px] shrink-0">
                {result.matchCount}
              </Badge>
            </div>
            {result.snippets.length > 0 && (
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                {highlightText(result.snippets[0], debouncedSearchQuery)}
              </p>
            )}
          </button>
        ))}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="p-4 border-b border-border bg-card flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="p-4 space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!manual) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="p-4 border-b border-border bg-card flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <span>Manuale non trovato</span>
        </div>
      </div>
    );
  }

  const machineInfo = (manual as any).machine;
  const sections = parseSections(manual.parsed_content || '');
  const hasContent = manual.parsed_content && manual.parsed_content.length > 0;

  const hasCrossPageSearch = isExtracted && searchIndex && searchIndex.length > 0;

  // Search bar component for ZIP manuals
  const ZipSearchBar = () => (
    <div className="p-2 sm:p-3 border-b border-border bg-muted/40">
      <div className="relative">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={hasCrossPageSearch ? "Cerca in tutte le pagine..." : "Cerca nel manuale..."}
              className="pl-8 pr-3 h-9 text-sm"
              value={htmlSearchQuery}
              onChange={(e) => {
                setHtmlSearchQuery(e.target.value);
                if (hasCrossPageSearch && e.target.value.length >= 2) {
                  setShowCrossPageResults(true);
                } else {
                  setShowCrossPageResults(false);
                }
              }}
              onFocus={() => {
                if (hasCrossPageSearch && debouncedSearchQuery.length >= 2 && crossPageResults.length > 0) {
                  setShowCrossPageResults(true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setShowCrossPageResults(false);
                  handleHtmlSearchNext();
                }
                if (e.key === 'Escape') {
                  setShowCrossPageResults(false);
                }
              }}
            />
          </div>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={handleHtmlSearchPrev} disabled={!htmlSearchQuery}>
              <ChevronUp className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={handleHtmlSearchNext} disabled={!htmlSearchQuery}>
              <ChevronDown className="h-4 w-4" />
            </Button>
          </div>
          <Badge variant="secondary" className="text-[10px] sm:text-xs whitespace-nowrap shrink-0 px-1.5 sm:px-2">
            {hasCrossPageSearch && debouncedSearchQuery.length >= 2
              ? `${totalCrossPageMatches} in ${crossPageResults.length}pg`
              : htmlSearchTotal > 0
                ? `${htmlSearchCurrent}/${htmlSearchTotal}`
                : '0/0'
            }
          </Badge>
        </div>
        <CrossPageSearchResults />
      </div>
    </div>
  );

  // Fullscreen ZIP viewer
  if (isZipManual && isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        <div className="p-2 sm:p-3 border-b border-border bg-card flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => setIsFullscreen(false)}>
              <Minimize2 className="h-4 w-4" />
            </Button>
            <FileText className="h-4 w-4 text-blue-500 shrink-0" />
            <span className="font-medium text-sm truncate">{manual.file_name}</span>
          </div>
          <Button variant="outline" size="sm" className="shrink-0 h-8 text-xs" onClick={handleDownload}>
            <Download className="h-3.5 w-3.5 mr-1" />
            <span className="hidden sm:inline">Scarica</span>
          </Button>
        </div>
        <ZipSearchBar />
        {iframeStatus === 'error' ? (
          <ErrorFallback fullscreen />
        ) : (
          <div className="flex-1 relative">
            {iframeStatus === 'loading' && !htmlContent && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Caricamento manuale...</span>
                </div>
              </div>
            )}
            {isNavigating && (
              <div className="absolute top-0 left-0 right-0 z-10">
                <div className="h-1 bg-primary/20 overflow-hidden">
                  <div className="h-full bg-primary animate-pulse w-1/2" />
                </div>
              </div>
            )}
            <iframe
              ref={iframeRef}
              key={retryKey}
              {...(isExtracted && extractedUrl
                ? { src: extractedUrl }
                : { srcDoc: htmlContent || '' }
              )}
              className="w-full h-full border-none"
              title="Manuale HTML"
              sandbox="allow-same-origin allow-scripts"
              onLoad={handleIframeLoad}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Compact Header */}
      <div className="p-2 sm:p-3 border-b border-border bg-card">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onBack}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <FileText className="h-4 w-4 text-blue-500 shrink-0" />
            <h1 className="font-semibold text-sm truncate">{manual.file_name}</h1>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isZipManual && (
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setIsFullscreen(true)}>
                <Maximize2 className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        
        {machineInfo && (
          <div className="flex flex-wrap gap-1.5 mt-1.5 ml-10">
            <Badge variant="outline" className="text-[10px] sm:text-xs">
              {machineInfo.brand} {machineInfo.model}
            </Badge>
            {'file_type' in manual && manual.file_type && (
              <Badge variant="secondary" className="text-[10px] sm:text-xs uppercase">
                {manual.file_type}
              </Badge>
            )}
            {isZipManual && (
              <Badge className="text-[10px] sm:text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-0">
                HTML
              </Badge>
            )}
          </div>
        )}
      </div>

      {isZipManual && <ZipSearchBar />}

      {/* ZIP HTML Viewer */}
      {isZipManual && (iframeSrc || isExtracted) ? (
        <div className="flex-1 relative min-h-0">
          {iframeStatus === 'error' ? (
            <ErrorFallback />
          ) : (
            <>
              {iframeStatus === 'loading' && !htmlContent && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Caricamento manuale...</span>
                  </div>
                </div>
              )}
              {isNavigating && (
                <div className="absolute top-0 left-0 right-0 z-10">
                  <div className="h-1 bg-primary/20 overflow-hidden">
                    <div className="h-full bg-primary animate-pulse w-1/2" />
                  </div>
                </div>
              )}
              <iframe
                ref={iframeRef}
                key={retryKey}
                {...(isExtracted && extractedUrl
                  ? { src: extractedUrl }
                  : { srcDoc: htmlContent || '' }
                )}
                className="w-full h-full border-none"
                title="Manuale HTML"
                sandbox="allow-same-origin allow-scripts"
                onLoad={handleIframeLoad}
              />
            </>
          )}
        </div>
      ) : (
        <>
          {/* Search in manual */}
          {hasContent && (
            <div className="p-4 border-b border-border bg-muted/50">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cerca nel manuale..."
                  className="pl-10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          )}

          <ScrollArea className="flex-1">
            <div className="p-4">
              {!hasContent ? (
                <Card>
                  <CardContent className="p-6 text-center">
                    <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground mb-4">
                      Il contenuto di questo manuale non è ancora stato estratto.
                    </p>
                    <Button variant="outline" onClick={handleDownload}>
                      <Download className="h-4 w-4 mr-2" />
                      Scarica PDF originale
                    </Button>
                  </CardContent>
                </Card>
              ) : searchQuery ? (
                <Card>
                  <CardContent className="p-4">
                    <h3 className="font-medium mb-3">Risultati per "{searchQuery}"</h3>
                    <div className="text-sm whitespace-pre-wrap text-muted-foreground">
                      {filterContent(manual.parsed_content || '', searchQuery)}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  <h3 className="font-semibold text-sm text-muted-foreground">SEZIONI</h3>
                  {sections.map((section, index) => (
                    <Collapsible
                      key={index}
                      open={expandedSections.has(section.title)}
                      onOpenChange={() => toggleSection(section.title)}
                    >
                      <Card>
                        <CollapsibleTrigger asChild>
                          <CardContent className="p-3 cursor-pointer hover:bg-accent/50 transition-colors">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-sm">{section.title}</span>
                              {expandedSections.has(section.title) ? (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>
                          </CardContent>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="px-3 pb-3 border-t border-border pt-3">
                            <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                              {section.content.substring(0, 1000)}
                              {section.content.length > 1000 && '...'}
                            </p>
                          </div>
                        </CollapsibleContent>
                      </Card>
                    </Collapsible>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </>
      )}
    </div>
  );
}
