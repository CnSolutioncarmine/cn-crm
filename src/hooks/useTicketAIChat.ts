import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: AISource[];
  toolCalls?: ToolCall[];
  isStreaming?: boolean;
  createdAt: Date;
}

export interface AISource {
  type: 'manual' | 'kb' | 'ticket' | 'contract';
  id: string;
  title: string;
  excerpt?: string;
}

export interface ToolCall {
  name: string;
  arguments: Record<string, any>;
  result?: any;
}

export type QuickAction = 
  | 'suggest_solution' 
  | 'generate_report' 
  | 'draft_email' 
  | 'summarize' 
  | 'suggest_parts';

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ticket-assistant`;

export function useTicketAIChat(ticketId: string | null) {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const { toast } = useToast();

  const parseSSEResponse = async (
    response: Response,
    onDelta: (text: string) => void,
    onToolCall: (toolCall: ToolCall) => void,
    onDone: () => void
  ) => {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';
    let currentToolCalls: any[] = [];

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
          let line = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 1);

          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (line.startsWith(':') || line.trim() === '') continue;
          if (!line.startsWith('data: ')) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') {
            onDone();
            return;
          }

          try {
            const parsed = JSON.parse(jsonStr);
            const delta = parsed.choices?.[0]?.delta;
            
            if (delta?.content) {
              onDelta(delta.content);
            }
            
            if (delta?.tool_calls) {
              for (const tc of delta.tool_calls) {
                if (tc.index !== undefined) {
                  if (!currentToolCalls[tc.index]) {
                    currentToolCalls[tc.index] = {
                      id: tc.id || '',
                      name: tc.function?.name || '',
                      arguments: ''
                    };
                  }
                  if (tc.function?.name) {
                    currentToolCalls[tc.index].name = tc.function.name;
                  }
                  if (tc.function?.arguments) {
                    currentToolCalls[tc.index].arguments += tc.function.arguments;
                  }
                }
              }
            }

            // Check finish reason
            if (parsed.choices?.[0]?.finish_reason === 'tool_calls') {
              for (const tc of currentToolCalls) {
                if (tc.name && tc.arguments) {
                  try {
                    const args = JSON.parse(tc.arguments);
                    onToolCall({ name: tc.name, arguments: args });
                  } catch (e) {
                    console.error('Failed to parse tool arguments:', e);
                  }
                }
              }
            }
          } catch (e) {
            buffer = line + '\n' + buffer;
            break;
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    onDone();
  };

  const extractSources = (content: string): { cleanContent: string; sources: AISource[] } => {
    const sourcesMatch = content.match(/\{"sources":\s*\[.*?\]\}/s);
    let sources: AISource[] = [];
    let cleanContent = content;

    if (sourcesMatch) {
      try {
        const parsed = JSON.parse(sourcesMatch[0]);
        sources = parsed.sources || [];
        cleanContent = content.replace(sourcesMatch[0], '').trim();
      } catch (e) {
        console.error('Failed to parse sources:', e);
      }
    }

    return { cleanContent, sources };
  };

  const sendMessage = useCallback(async (
    content: string,
    action?: QuickAction
  ) => {
    if (!ticketId) {
      toast({
        title: "Errore",
        description: "Nessun ticket selezionato",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    setError(null);

    // Add user message if not an action
    if (!action) {
      const userMessage: AIMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content,
        createdAt: new Date()
      };
      setMessages(prev => [...prev, userMessage]);
    }

    // Create placeholder for assistant message
    const assistantId = crypto.randomUUID();
    let assistantContent = '';
    let toolCalls: ToolCall[] = [];

    const upsertAssistant = (chunk: string) => {
      assistantContent += chunk;
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.role === 'assistant' && last.id === assistantId) {
          return prev.map((m, i) => 
            i === prev.length - 1 
              ? { ...m, content: assistantContent, isStreaming: true }
              : m
          );
        }
        return [...prev, {
          id: assistantId,
          role: 'assistant' as const,
          content: assistantContent,
          isStreaming: true,
          createdAt: new Date()
        }];
      });
    };

    const handleToolCall = (tc: ToolCall) => {
      toolCalls.push(tc);
    };

    try {
      abortControllerRef.current = new AbortController();
      
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          ticketId,
          messages: messages.map(m => ({ role: m.role, content: m.content })),
          action
        }),
        signal: abortControllerRef.current.signal
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 429) {
          throw new Error('Limite richieste raggiunto. Riprova tra poco.');
        }
        if (response.status === 402) {
          throw new Error('Crediti esauriti. Aggiungi crediti al workspace.');
        }
        throw new Error(errorData.error || `Errore ${response.status}`);
      }

      await parseSSEResponse(
        response,
        upsertAssistant,
        handleToolCall,
        () => {
          // Finalize message
          setMessages(prev => {
            return prev.map(m => {
              if (m.id === assistantId) {
                const { cleanContent, sources } = extractSources(m.content);
                return {
                  ...m,
                  content: cleanContent,
                  sources,
                  toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
                  isStreaming: false
                };
              }
              return m;
            });
          });
        }
      );

    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      const errorMessage = err instanceof Error ? err.message : 'Errore sconosciuto';
      setError(errorMessage);
      toast({
        title: "Errore AI Assistant",
        description: errorMessage,
        variant: "destructive"
      });
      // Remove streaming message on error
      setMessages(prev => prev.filter(m => m.id !== assistantId));
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  }, [ticketId, messages, toast]);

  const executeQuickAction = useCallback((action: QuickAction) => {
    const actionLabels: Record<QuickAction, string> = {
      suggest_solution: 'Suggerisci soluzione',
      generate_report: 'Genera report',
      draft_email: 'Scrivi email',
      summarize: 'Riepiloga',
      suggest_parts: 'Suggerisci ricambi'
    };

    // Add action as user message for context
    const userMessage: AIMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: `[Azione: ${actionLabels[action]}]`,
      createdAt: new Date()
    };
    setMessages(prev => [...prev, userMessage]);

    sendMessage('', action);
  }, [sendMessage]);

  const cancelRequest = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  return {
    messages,
    isLoading,
    error,
    sendMessage,
    executeQuickAction,
    cancelRequest,
    clearMessages
  };
}
