import { useCallback, useRef } from 'react';
import { SuggestionItem } from '@/components/chat/DynamicSuggestions';
import { Source } from '@/components/chat/SourcesPanel';
import { PhotoAnalysis } from '@/components/chat/PhotoAnalysisResult';
import { ThinkingStatus } from '@/components/chat/ThinkingIndicator';

interface StreamingChatOptions {
  onChunk: (chunk: string) => void;
  onDone: (fullContent: string) => void;
  onError: (error: Error) => void;
  onStatus?: (status: ThinkingStatus) => void;
  onFollowUps?: (suggestions: SuggestionItem[]) => void;
  onSources?: (sources: Source[]) => void;
  onPhotoAnalysis?: (analysis: PhotoAnalysis) => void;
}

export function useStreamingChat() {
  const abortControllerRef = useRef<AbortController | null>(null);

  const streamMessage = useCallback(async (
    url: string,
    body: Record<string, any>,
    { onChunk, onDone, onError, onStatus, onFollowUps, onSources, onPhotoAnalysis }: StreamingChatOptions
  ) => {
    // Abort any previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify(body),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error ${response.status}`);
      }

      const contentType = response.headers.get('Content-Type');

      // Handle streaming SSE response
      if (contentType?.includes('text/event-stream')) {
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body');

        const decoder = new TextDecoder();
        let fullContent = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Process complete lines
          let newlineIndex: number;
          while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
            let line = buffer.slice(0, newlineIndex);
            buffer = buffer.slice(newlineIndex + 1);

            // Handle CRLF
            if (line.endsWith('\r')) line = line.slice(0, -1);
            
            // Skip empty lines and comments
            if (line.startsWith(':') || line.trim() === '') continue;
            if (!line.startsWith('data: ')) continue;

            const jsonStr = line.slice(6).trim();
            if (jsonStr === '[DONE]') break;

            try {
              const parsed = JSON.parse(jsonStr);
              
              // Handle status events
              if (parsed.status && onStatus) {
                onStatus(parsed.status as ThinkingStatus);
                continue;
              }
              
              // Handle follow-up suggestions
              if (parsed.follow_ups && onFollowUps) {
                onFollowUps(parsed.follow_ups);
                continue;
              }
              
              // Handle sources
              if (parsed.sources && onSources) {
                onSources(parsed.sources);
                continue;
              }
              
              // Handle photo analysis
              if (parsed.photo_analysis && onPhotoAnalysis) {
                onPhotoAnalysis(parsed.photo_analysis);
                continue;
              }
              
              // Handle content chunks
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                fullContent += content;
                onChunk(content);
              }
            } catch {
              // Incomplete JSON - put back and wait for more data
              buffer = line + '\n' + buffer;
              break;
            }
          }
        }

        // Final flush
        if (buffer.trim()) {
          for (let raw of buffer.split('\n')) {
            if (!raw) continue;
            if (raw.endsWith('\r')) raw = raw.slice(0, -1);
            if (raw.startsWith(':') || raw.trim() === '') continue;
            if (!raw.startsWith('data: ')) continue;
            const jsonStr = raw.slice(6).trim();
            if (jsonStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(jsonStr);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                fullContent += content;
                onChunk(content);
              }
            } catch { /* ignore partial leftovers */ }
          }
        }

        onDone(fullContent);
      } else {
        // Handle regular JSON response
        const data = await response.json();
        const content = data?.content || data?.message || '';
        onChunk(content);
        onDone(content);
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
      onError(error as Error);
    }
  }, []);

  const abort = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  return { streamMessage, abort };
}
