import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, ArrowLeft, Bot, Loader2, Mic, MicOff, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';
import { supabase } from '@/integrations/supabase/client';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface TecnicoAIAssistantProps {
  onBack: () => void;
  ticketContext?: {
    ticketId: string;
    subject: string;
    machineInfo: string;
    clientName: string;
  };
  machineContext?: {
    brand: string;
    model: string;
    serialNumber: string;
  };
}

export function TecnicoAIAssistant({ 
  onBack, 
  ticketContext, 
  machineContext 
}: TecnicoAIAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  // Add initial context message
  useEffect(() => {
    const contextParts: string[] = [];
    
    if (ticketContext) {
      contextParts.push(`Ticket: ${ticketContext.subject}`);
      contextParts.push(`Cliente: ${ticketContext.clientName}`);
      contextParts.push(`Macchina: ${ticketContext.machineInfo}`);
    } else if (machineContext) {
      contextParts.push(`Macchina: ${machineContext.brand} ${machineContext.model}`);
      contextParts.push(`Matricola: ${machineContext.serialNumber}`);
    }

    const welcomeMessage = contextParts.length > 0
      ? `Ciao! Sono il tuo assistente tecnico AI. Ho caricato il contesto:\n\n${contextParts.map(p => `• ${p}`).join('\n')}\n\nCome posso aiutarti con questo intervento?`
      : `Ciao! Sono il tuo assistente tecnico AI. Posso aiutarti con:\n\n• Procedure di riparazione\n• Codici errore\n• Manuali tecnici\n• Troubleshooting\n\nDescrivimi il problema o fai una domanda.`;

    setMessages([{
      id: 'welcome',
      role: 'assistant',
      content: welcomeMessage,
      timestamp: new Date(),
    }]);
  }, [ticketContext, machineContext]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Speech recognition setup
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.lang = 'it-IT';
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map(result => result[0].transcript)
          .join('');
        setInput(transcript);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleVoiceInput = useCallback(() => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  }, [isListening]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // Build context for the AI
      const systemContext: string[] = [];
      
      if (ticketContext) {
        systemContext.push(`Ticket ID: ${ticketContext.ticketId}`);
        systemContext.push(`Oggetto: ${ticketContext.subject}`);
        systemContext.push(`Cliente: ${ticketContext.clientName}`);
        systemContext.push(`Macchina: ${ticketContext.machineInfo}`);
      }
      
      if (machineContext) {
        systemContext.push(`Marca: ${machineContext.brand}`);
        systemContext.push(`Modello: ${machineContext.model}`);
        systemContext.push(`Matricola: ${machineContext.serialNumber}`);
      }

      const response = await supabase.functions.invoke('technician-ai-assistant', {
        body: {
          messages: messages.filter(m => m.id !== 'welcome').concat(userMessage).map(m => ({
            role: m.role,
            content: m.content,
          })),
          context: systemContext.length > 0 ? systemContext.join('\n') : undefined,
          machineModel: machineContext?.model || ticketContext?.machineInfo,
          machineBrand: machineContext?.brand,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const aiContent = response.data?.content || 'Mi scuso, non ho potuto elaborare la risposta.';

      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: aiContent,
        timestamp: new Date(),
      }]);
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Si è verificato un errore. Riprova.',
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const suggestedQuestions = [
    'Come risolvo un inceppamento carta?',
    'Qual è la procedura di pulizia?',
    'Codice errore E-xxx',
    'Sostituzione fusore',
  ];

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b bg-card">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2 flex-1">
          <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
            <Bot className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-sm">Assistente Tecnico AI</h2>
            <p className="text-xs text-muted-foreground">
              {ticketContext ? ticketContext.subject : machineContext ? `${machineContext.brand} ${machineContext.model}` : 'Supporto generale'}
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="gap-1">
          <Sparkles className="h-3 w-3" />
          AI
        </Badge>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="space-y-4 max-w-2xl mx-auto">
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                'flex',
                message.role === 'user' ? 'justify-end' : 'justify-start'
              )}
            >
              <Card
                className={cn(
                  'max-w-[85%]',
                  message.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted'
                )}
              >
                <CardContent className="p-3">
                  <div className={cn(
                    'prose prose-sm max-w-none',
                    message.role === 'user' && 'prose-invert'
                  )}>
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                  <p className={cn(
                    'text-[10px] mt-2',
                    message.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                  )}>
                    {message.timestamp.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </CardContent>
              </Card>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start">
              <Card className="bg-muted">
                <CardContent className="p-3 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">Sto elaborando...</span>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Suggested questions for empty state */}
          {messages.length <= 1 && !isLoading && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground text-center">Domande suggerite:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {suggestedQuestions.map((q, idx) => (
                  <Badge
                    key={idx}
                    variant="outline"
                    className="cursor-pointer hover:bg-accent"
                    onClick={() => setInput(q)}
                  >
                    {q}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input area */}
      <div className="p-4 border-t bg-card">
        <div className="flex gap-2 items-end max-w-2xl mx-auto">
          {recognitionRef.current && (
            <Button
              variant={isListening ? 'default' : 'ghost'}
              size="icon"
              onClick={toggleVoiceInput}
              className={cn(isListening && 'animate-pulse bg-red-500 hover:bg-red-600')}
            >
              {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </Button>
          )}
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Descrivi il problema o fai una domanda..."
            className="min-h-[44px] max-h-32 resize-none"
            rows={1}
            disabled={isLoading}
          />
          <Button
            size="icon"
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
          >
            <Send className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
