import { useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface QuickReply {
  text: string;
  type: 'greeting' | 'question' | 'solution' | 'followup' | 'closing';
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface UseQuickReplySuggestionsOptions {
  conversationId: string | null;
  messages: Message[];
  enabled?: boolean;
}

export function useQuickReplySuggestions({
  conversationId,
  messages,
  enabled = true,
}: UseQuickReplySuggestionsOptions) {
  const [suggestions, setSuggestions] = useState<QuickReply[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastMessageRef = useRef<string>('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchSuggestions = useCallback(async () => {
    if (!conversationId || !enabled || messages.length === 0) {
      setSuggestions([]);
      return;
    }

    // Only fetch if the last user message changed
    const lastUserMessage = messages.filter(m => m.role === 'user').pop()?.content || '';
    if (lastUserMessage === lastMessageRef.current) {
      return;
    }
    lastMessageRef.current = lastUserMessage;

    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('generate-quick-replies', {
        body: {
          conversationId,
          recentMessages: messages.slice(-6).map(m => ({
            role: m.role,
            content: m.content,
          })),
        },
      });

      if (fnError) {
        console.error('Error fetching quick replies:', fnError);
        setError(fnError.message);
        setSuggestions([]);
        return;
      }

      setSuggestions(data?.replies || []);
    } catch (err) {
      console.error('Error fetching quick replies:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  }, [conversationId, messages, enabled]);

  // Debounced fetch when messages change
  useEffect(() => {
    if (!enabled) return;

    // Clear previous debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Debounce to avoid too many API calls
    debounceRef.current = setTimeout(() => {
      fetchSuggestions();
    }, 1500); // Wait 1.5s after last message before fetching

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [messages, fetchSuggestions, enabled]);

  const refresh = useCallback(() => {
    lastMessageRef.current = ''; // Reset to force refresh
    fetchSuggestions();
  }, [fetchSuggestions]);

  const clearSuggestions = useCallback(() => {
    setSuggestions([]);
  }, []);

  return {
    suggestions,
    isLoading,
    error,
    refresh,
    clearSuggestions,
  };
}
