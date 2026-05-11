import React, { useState, useEffect } from 'react';
import { Lightbulb, Copy, Check, RefreshCw, Loader2, ThumbsUp, ThumbsDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';

interface AIWhisperPanelProps {
  messages: Array<{ role: string; content: string }>;
  machineInfo?: {
    brand?: string;
    model?: string;
    serialNumber?: string;
  };
  onUseSuggestion: (text: string) => void;
  className?: string;
}

export function AIWhisperPanel({ 
  messages, 
  machineInfo,
  onUseSuggestion,
  className 
}: AIWhisperPanelProps) {
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [lastMessageHash, setLastMessageHash] = useState('');

  // Generate suggestion when new user message arrives
  useEffect(() => {
    if (dismissed) return;
    
    const userMessages = messages.filter(m => m.role === 'user');
    const lastUserMessage = userMessages[userMessages.length - 1];
    
    if (!lastUserMessage) return;
    
    // Create hash of last message to avoid re-fetching
    const hash = `${lastUserMessage.content.slice(0, 50)}-${userMessages.length}`;
    if (hash === lastMessageHash) return;
    
    setLastMessageHash(hash);
    fetchSuggestion(lastUserMessage.content);
  }, [messages, dismissed, lastMessageHash]);

  const fetchSuggestion = async (lastMessage: string) => {
    setIsLoading(true);
    setSuggestion(null);
    
    try {
      // Build context from conversation history
      const conversationContext = messages
        .slice(-6) // Last 6 messages for context
        .map(m => `${m.role === 'user' ? 'Cliente' : 'Operatore'}: ${m.content}`)
        .join('\n');

      const machineContext = machineInfo 
        ? `Macchina: ${machineInfo.brand} ${machineInfo.model} (S/N: ${machineInfo.serialNumber})`
        : '';

      const response = await supabase.functions.invoke('ai-whisper', {
        body: {
          conversationContext,
          lastMessage,
          machineContext,
        },
      });

      if (response.error) throw response.error;
      
      if (response.data?.suggestion) {
        setSuggestion(response.data.suggestion);
      }
    } catch (error) {
      console.error('Error fetching AI whisper:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!suggestion) return;
    
    await navigator.clipboard.writeText(suggestion);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUse = () => {
    if (suggestion) {
      onUseSuggestion(suggestion);
      setDismissed(true);
    }
  };

  const handleRefresh = () => {
    const lastUserMessage = messages.filter(m => m.role === 'user').pop();
    if (lastUserMessage) {
      fetchSuggestion(lastUserMessage.content);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
  };

  if (dismissed) return null;
  
  if (!suggestion && !isLoading) return null;

  return (
    <div className={cn(
      "bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20",
      "border border-blue-200 dark:border-blue-800/50 rounded-lg p-3",
      className
    )}>
      <div className="flex items-start gap-2">
        <div className="flex-shrink-0 bg-blue-100 dark:bg-blue-800/50 rounded-full p-1.5">
          <Lightbulb className="h-4 w-4 text-blue-600 dark:text-blue-400" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
              💡 Suggerimento AI (solo per te)
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5 text-muted-foreground hover:text-foreground"
              onClick={handleDismiss}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
          
          {isLoading ? (
            <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Analizzo la conversazione...</span>
            </div>
          ) : suggestion ? (
            <>
              <div className="prose prose-sm dark:prose-invert max-w-none text-sm">
                <ReactMarkdown>{suggestion}</ReactMarkdown>
              </div>
              
              <div className="flex items-center gap-2 mt-3">
                <Button
                  size="sm"
                  variant="default"
                  onClick={handleUse}
                  className="h-7 text-xs"
                >
                  <Copy className="h-3 w-3 mr-1" />
                  Usa questo testo
                </Button>
                
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopy}
                  className="h-7 text-xs"
                >
                  {copied ? (
                    <Check className="h-3 w-3 mr-1" />
                  ) : (
                    <Copy className="h-3 w-3 mr-1" />
                  )}
                  {copied ? 'Copiato!' : 'Copia'}
                </Button>
                
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleRefresh}
                  className="h-7 text-xs"
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Rigenera
                </Button>

                <div className="flex-1" />
                
                <div className="flex items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 text-muted-foreground hover:text-green-600"
                    title="Suggerimento utile"
                  >
                    <ThumbsUp className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 text-muted-foreground hover:text-red-600"
                    title="Suggerimento non utile"
                  >
                    <ThumbsDown className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
