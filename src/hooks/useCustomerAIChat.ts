import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachments?: string[];
}

export interface CustomerContext {
  identified: boolean;
  hasContract: boolean;
  clientName?: string;
  machineCount: number;
  contractStatus?: 'active' | 'expired' | 'none' | 'not_found';
  machineBrand?: string;
  machineModel?: string;
  suggestedProblems?: Array<{ label: string; value: string }>;
}

interface UseCustomerAIChatOptions {
  companyId?: string;
  companyName?: string;
}

export function useCustomerAIChat({ companyId, companyName = 'Assistenza' }: UseCustomerAIChatOptions) {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [typingStatus, setTypingStatus] = useState<string>('');
  const [customerContext, setCustomerContext] = useState<CustomerContext | null>(null);
  const [aiConversationId, setAiConversationId] = useState<string | null>(null);
  const [machineSerialNumber, setMachineSerialNumber] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const initializeChat = useCallback(async (
    firstName: string,
    lastName: string,
    serialNumber: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const normalizedSerial = serialNumber.toUpperCase().trim();

      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'initialize',
          customerName: `${firstName} ${lastName}`,
          serialNumber: normalizedSerial,
          companyName,
          companyId,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const data = response.data;

      if (data.contractStatus === 'not_found') {
        return { success: false, error: 'Matricola non trovata. Verifica il numero inserito.' };
      }

      setMachineSerialNumber(normalizedSerial);

      setCustomerContext({
        identified: true,
        hasContract: data.contractStatus === 'active',
        clientName: data.clientName,
        machineCount: 1,
        contractStatus: data.contractStatus,
        machineBrand: data.machineBrand,
        machineModel: data.machineModel,
        suggestedProblems: data.suggestedProblems,
      });

      setAiConversationId(data.conversationId);
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: data.welcomeMessage,
        timestamp: new Date(),
      }]);

      return { success: true };
    } catch (error) {
      console.error('Error initializing chat:', error);
      return { success: false, error: 'Errore durante la verifica. Riprova più tardi.' };
    }
  }, [companyId, companyName]);

  const sendMessage = useCallback(async (message: string, attachments?: string[]) => {
    if (!message.trim() && (!attachments || attachments.length === 0)) return;

    // Abort any previous streaming request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    const userMessage: AIMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: message,
      timestamp: new Date(),
      attachments,
    };
    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);

    // Set contextual typing status
    if (attachments && attachments.length > 0) {
      setTypingStatus('Sto analizzando la foto...');
    } else {
      setTypingStatus('Sto elaborando...');
    }

    try {
      const apiMessages = [...messages, userMessage].map(m => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments,
      }));

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/customer-support-ai`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            action: 'chat',
            messages: apiMessages,
            serialNumber: machineSerialNumber || undefined,
            aiConversationId,
            companyName,
            companyId,
            contractStatus: customerContext?.contractStatus,
          }),
          signal: abortControllerRef.current.signal,
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }

      // Check if response is streaming (SSE)
      const contentType = response.headers.get('Content-Type');

      if (contentType?.includes('text/event-stream')) {
        // Handle streaming response
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body');

        const decoder = new TextDecoder();
        let assistantContent = '';
        const assistantMessageId = `ai-${Date.now()}`;

        // Add empty assistant message that we'll update
        setMessages(prev => [...prev, {
          id: assistantMessageId,
          role: 'assistant',
          content: '',
          timestamp: new Date(),
        }]);

        setTypingStatus('');

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const jsonStr = line.slice(6).trim();
              if (jsonStr && jsonStr !== '[DONE]') {
                try {
                  const parsed = JSON.parse(jsonStr);
                  const content = parsed.choices?.[0]?.delta?.content;
                  if (content) {
                    assistantContent += content;
                    setMessages(prev => prev.map(m =>
                      m.id === assistantMessageId
                        ? { ...m, content: assistantContent }
                        : m
                    ));
                  }
                } catch {
                  // Ignore parse errors for incomplete chunks
                }
              }
            }
          }
        }
      } else {
        // Handle regular JSON response
        const data = await response.json();
        const aiContent = data?.content || data?.message || 'Mi scuso, non sono riuscito a elaborare la risposta.';

        setMessages(prev => [...prev, {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: aiContent,
          timestamp: new Date(),
        }]);
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        return; // Request was aborted, ignore
      }
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Mi scuso, si è verificato un errore. Riprova tra qualche istante.',
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
      setTypingStatus('');
    }
  }, [messages, aiConversationId, companyName, companyId, customerContext, machineSerialNumber]);

  const escalate = useCallback(async () => {
    setIsTyping(true);
    setTypingStatus('Inoltrando richiesta...');

    try {
      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'escalate',
          messages: messages.map(m => ({ role: m.role, content: m.content })),
          aiConversationId,
          companyName,
          companyId,
        },
      });

      setMessages(prev => [...prev, {
        id: `escalate-${Date.now()}`,
        role: 'assistant',
        content: response.data?.message || 'Ho inoltrato la tua richiesta a un operatore.',
        timestamp: new Date(),
      }]);
    } catch (error) {
      console.error('Error escalating:', error);
    } finally {
      setIsTyping(false);
      setTypingStatus('');
    }
  }, [messages, aiConversationId, companyName, companyId]);

  const sendFeedback = useCallback(async (
    rating: 'positive' | 'negative',
    options?: {
      comment?: string;
      clarityRating?: number;
      usefulnessRating?: number;
      wouldRecommend?: boolean;
    }
  ) => {
    try {
      await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'feedback',
          aiConversationId,
          rating,
          feedbackComment: options?.comment,
          clarityRating: options?.clarityRating,
          usefulnessRating: options?.usefulnessRating,
          wouldRecommend: options?.wouldRecommend,
        },
      });
      return true;
    } catch (error) {
      console.error('Error sending feedback:', error);
      return false;
    }
  }, [aiConversationId]);

  const reset = useCallback(() => {
    setMessages([]);
    setCustomerContext(null);
    setAiConversationId(null);
    setMachineSerialNumber(null);
    setIsTyping(false);
    setTypingStatus('');
  }, []);

  return {
    messages,
    isTyping,
    typingStatus,
    customerContext,
    aiConversationId,
    initializeChat,
    sendMessage,
    escalate,
    sendFeedback,
    reset,
  };
}

