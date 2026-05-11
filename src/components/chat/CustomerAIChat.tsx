import React, { useState, useRef, useEffect, useCallback } from 'react';
import { sanitizeHtml } from '@/lib/sanitize';
import { Bot, User, Loader2, ArrowRight, AlertCircle, Camera, X, Image as ImageIcon, Ticket, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { CreateTicketFromChatDialog } from './CreateTicketFromChatDialog';
import { AITicketSuggestion } from './AITicketSuggestion';
import { CustomerVoiceButton } from './CustomerVoiceButton';
import { PaymentQuoteDetector } from './PaymentQuoteDetector';

interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachments?: string[];
  ticketSuggestion?: {
    reason: string;
    summary: string;
    urgency: 'low' | 'medium' | 'high';
  };
}

interface CustomerContext {
  identified: boolean;
  hasContract: boolean;
  clientName?: string;
  machineCount: number;
  contractStatus?: 'active' | 'expired' | 'none' | 'not_found';
  machineBrand?: string;
  machineModel?: string;
}

export type EscalationDepartment = 'tecnico' | 'amministrativo' | 'logistica' | 'commerciale' | 'support';

interface CustomerAIChatProps {
  messages: AIMessage[];
  isTyping: boolean;
  customerContext: CustomerContext | null;
  onSendMessage: (message: string, attachments?: string[]) => void;
  onEscalate: (department?: EscalationDepartment) => void;
  primaryColor?: string;
  companyId?: string;
  conversationId?: string | null;
  customerEmail?: string;
  customerName?: string;
  clientId?: string;
}

const quickProblems = [
  { label: '🖨️ Non stampa', value: 'La stampante non stampa' },
  { label: '📄 Carta inceppata', value: 'Ho un inceppamento carta' },
  { label: '🎨 Qualità scarsa', value: 'La qualità di stampa è scadente' },
  { label: '📠 Scanner', value: 'Lo scanner non funziona' },
  { label: '⚠️ Errore display', value: 'C\'è un errore sul display della macchina' },
];

export function CustomerAIChat({
  messages,
  isTyping,
  customerContext,
  onSendMessage,
  onEscalate,
  primaryColor,
  companyId,
  conversationId,
  customerEmail,
  customerName,
  clientId
}: CustomerAIChatProps) {
  const [input, setInput] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<File[]>([]);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);
  const [ticketCreated, setTicketCreated] = useState<string | null>(null);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Set<string>>(new Set());
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const notificationSoundRef = useRef<HTMLAudioElement | null>(null);
  const prevMessageCountRef = useRef(messages.length);

  // Initialize notification sound
  useEffect(() => {
    notificationSoundRef.current = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1jZ5t8c4eIdmBjbIN0b3hxb3Z1aGRvdnlrYWp6bWVndW1maXN1aGZte3Vobn1ybG99dnF1fn92eH55d3l+fHl5fn16e39/fH6AgH1/f359fX18fHx7e3t6enp5eXl4eHh3d3d2dnZ1dXV0dHRzc3NycnJxcXFwcHBvb29ubm5tbW1sbGxra2tqamppaWloaGhnZ2dmZmZlZWVkZGRjY2NiYmJhYWFgYGBfX19eXl5dXV1cXFxbW1taWlpZWVlYWFhXV1dWVlZVVVVUVFRTU1NSUlJRUVFQUFBPT09OTk5NTU1MTExLS0tKSkpJSUlISEhHR0dGRkZFRUVEREQ=');
    notificationSoundRef.current.volume = 0.5;
  }, []);

  // Scroll to bottom function
  const scrollToBottom = useCallback(() => {
    // Method 1: Use messagesEndRef (most reliable)
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    
    // Method 2: Find ScrollArea viewport and scroll it
    const viewport = scrollContainerRef.current?.querySelector('[data-radix-scroll-area-viewport]');
    if (viewport) {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
      return;
    }

    // Method 3: Direct scroll on container
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ 
        top: scrollContainerRef.current.scrollHeight, 
        behavior: 'smooth' 
      });
    }
  }, []);

  // Auto-scroll on new messages
  useEffect(() => {
    // Small delay to ensure DOM is updated
    const timer = setTimeout(() => {
      scrollToBottom();
    }, 100);
    return () => clearTimeout(timer);
  }, [messages, isTyping, scrollToBottom]);

  // Play notification sound on new assistant messages
  useEffect(() => {
    if (messages.length > prevMessageCountRef.current) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage?.role === 'assistant') {
        // Play sound
        notificationSoundRef.current?.play().catch(() => {
          // Ignore autoplay errors
        });
      }
    }
    prevMessageCountRef.current = messages.length;
  }, [messages]);

  const uploadPhoto = async (file: File): Promise<string | null> => {
    try {
      const timestamp = Date.now();
      const extension = file.name.split('.').pop() || 'jpg';
      const fileName = `${companyId || 'public'}/${timestamp}-${Math.random().toString(36).substring(7)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('customer-chat-attachments')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        return null;
      }

      const { data: urlData } = supabase.storage
        .from('customer-chat-attachments')
        .getPublicUrl(fileName);

      return urlData.publicUrl;
    } catch (error) {
      console.error('Error uploading photo:', error);
      return null;
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    
    // Validate file
    if (!file.type.startsWith('image/')) {
      toast.error('Seleziona un file immagine');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('L\'immagine non può superare 10MB');
      return;
    }

    setIsUploading(true);
    
    try {
      const url = await uploadPhoto(file);
      if (url) {
        setPendingPhotos(prev => [...prev, file]);
        setPhotoUrls(prev => [...prev, url]);
      } else {
        toast.error('Errore durante il caricamento della foto');
      }
    } catch {
      toast.error('Errore durante il caricamento');
    } finally {
      setIsUploading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removePhoto = (index: number) => {
    setPendingPhotos(prev => prev.filter((_, i) => i !== index));
    setPhotoUrls(prev => prev.filter((_, i) => i !== index));
  };

  const handleVoiceRecording = useCallback(async (audioBlob: Blob) => {
    try {
      const timestamp = Date.now();
      const extension = 'webm';
      const fileName = `${companyId || 'public'}/voice-${timestamp}-${Math.random().toString(36).substring(7)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('customer-chat-attachments')
        .upload(fileName, audioBlob, {
          contentType: audioBlob.type || 'audio/webm',
          cacheControl: '3600',
        });

      if (uploadError) {
        console.error('Voice upload error:', uploadError);
        toast.error('Errore durante il caricamento del messaggio vocale');
        return;
      }

      const { data: urlData } = supabase.storage
        .from('customer-chat-attachments')
        .getPublicUrl(fileName);

      // Send the voice message
      onSendMessage('🎤 Messaggio vocale', [urlData.publicUrl]);
    } catch (error) {
      console.error('Error uploading voice message:', error);
      toast.error('Errore durante l\'invio del messaggio vocale');
    }
  }, [companyId, onSendMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && photoUrls.length === 0) || isTyping || isUploading) return;
    
    onSendMessage(input.trim(), photoUrls.length > 0 ? photoUrls : undefined);
    setInput('');
    setPendingPhotos([]);
    setPhotoUrls([]);
  };

  const handleQuickProblem = (value: string) => {
    if (isTyping) return;
    onSendMessage(value);
  };

  const formatContent = (content: string) => {
    return content
      .split('\n')
      .map((line, i) => {
        line = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        if (line.startsWith('- ')) {
          return `<li key="${i}">${line.slice(2)}</li>`;
        }
        if (/^\d+\.\s/.test(line)) {
          return `<li key="${i}">${line.replace(/^\d+\.\s/, '')}</li>`;
        }
        return line ? `<p key="${i}">${line}</p>` : '<br />';
      })
      .join('');
  };

  const getContractStatusBanner = () => {
    if (!customerContext) return null;

    const { contractStatus, machineBrand, machineModel } = customerContext;
    const machineInfo = machineBrand && machineModel ? ` - ${machineBrand} ${machineModel}` : '';

    if (contractStatus === 'active') {
      return (
        <div className="px-3 py-2 text-xs border-b bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300">
          <span className="flex items-center gap-1">
            ✓ Contratto attivo{machineInfo}
          </span>
        </div>
      );
    }

    if (contractStatus === 'expired') {
      return (
        <div className="px-3 py-2 text-xs border-b bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
          <span className="flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            Contratto scaduto{machineInfo}
          </span>
        </div>
      );
    }

    return (
      <div className="px-3 py-2 text-xs border-b bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
        <span className="flex items-center gap-1">
          <AlertCircle className="h-3 w-3" />
          Nessun contratto attivo{machineInfo}
        </span>
      </div>
    );
  };

  // Only show quick problems for active contracts
  const showQuickProblems = customerContext?.contractStatus === 'active' && 
    messages.length === 1 && 
    messages[0].role === 'assistant' && 
    !isTyping;

  return (
    <div className="flex flex-col h-full">
      {/* Context Banner */}
      {getContractStatusBanner()}

      {/* Messages */}
      <ScrollArea className="flex-1 p-4" ref={scrollContainerRef}>
        <div className="space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex gap-2",
                msg.role === 'user' ? "justify-end" : "justify-start"
              )}
            >
              {msg.role === 'assistant' && (
                <div 
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
                >
                  <Bot className="w-4 h-4 text-white" />
                </div>
              )}
              <div className={cn("max-w-[80%] space-y-2")}>
                <div
                  className={cn(
                    "rounded-2xl px-4 py-2.5 text-sm",
                    msg.role === 'user'
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-muted rounded-bl-sm"
                  )}
                  style={msg.role === 'user' && primaryColor ? { backgroundColor: primaryColor } : undefined}
                >
                  <div 
                    className="prose prose-sm dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(formatContent(msg.content)) }}
                  />
                </div>
                {/* Attached images */}
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {msg.attachments.map((url, i) => (
                      <a 
                        key={i} 
                        href={url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="block"
                      >
                        <img 
                          src={url} 
                          alt={`Allegato ${i + 1}`}
                          className="w-20 h-20 object-cover rounded-lg border hover:opacity-80 transition-opacity"
                        />
                      </a>
                    ))}
                  </div>
                )}
                {/* Payment Quote Detector for assistant messages */}
                {msg.role === 'assistant' && (
                  <PaymentQuoteDetector
                    content={msg.content}
                    customerEmail={customerEmail}
                    customerName={customerName}
                    companyId={companyId}
                    clientId={clientId}
                    machineBrand={customerContext?.machineBrand}
                    machineModel={customerContext?.machineModel}
                    clientCompanyName={customerContext?.clientName}
                  />
                )}
              </div>
              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {isTyping && (
            <div className="flex gap-2 justify-start">
              <div 
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
              >
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}

          {/* Quick problems - only for active contracts */}
          {showQuickProblems && (
            <div className="pt-2">
              <p className="text-xs text-muted-foreground mb-2">Problemi comuni:</p>
              <div className="flex flex-wrap gap-2">
                {quickProblems.map((problem) => (
                  <Button
                    key={problem.value}
                    variant="outline"
                    size="sm"
                    className="text-xs h-7"
                    onClick={() => handleQuickProblem(problem.value)}
                  >
                    {problem.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Scroll anchor */}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Pending Photos Preview */}
      {pendingPhotos.length > 0 && (
        <div className="px-3 py-2 border-t bg-muted/50">
          <div className="flex gap-2 overflow-x-auto">
            {pendingPhotos.map((photo, i) => (
              <div key={i} className="relative shrink-0">
                <img 
                  src={URL.createObjectURL(photo)} 
                  alt={`Foto ${i + 1}`}
                  className="w-16 h-16 object-cover rounded-lg border"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5 hover:bg-destructive/80"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-3 border-t space-y-2">
        <form onSubmit={handleSubmit} className="flex gap-2">
          {/* Photo button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={isTyping || isUploading}
            className="shrink-0"
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Camera className="w-4 h-4" />
            )}
          </Button>
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePhotoSelect}
          />

          {/* Voice button - Telegram style */}
          <CustomerVoiceButton
            onRecordingComplete={handleVoiceRecording}
            disabled={isTyping || isUploading}
          />

          <Input
            ref={inputRef}
            placeholder="Descrivi il problema..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isTyping}
            className="flex-1"
          />
          <Button
            type="submit"
            size="icon"
            disabled={(!input.trim() && photoUrls.length === 0) || isTyping || isUploading}
            style={primaryColor ? { backgroundColor: primaryColor } : undefined}
          >
            {isTyping ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
          </Button>
        </form>

        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="flex-1 text-xs text-muted-foreground hover:text-foreground"
              >
                👤 Parla con operatore
                <ChevronDown className="ml-1 h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuItem onClick={() => onEscalate('tecnico')}>
                🔧 Reparto Tecnico
                <span className="ml-auto text-xs text-muted-foreground">Guasti, riparazioni</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEscalate('amministrativo')}>
                💰 Ufficio Amministrativo
                <span className="ml-auto text-xs text-muted-foreground">Fatture, pagamenti</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEscalate('logistica')}>
                📦 Reparto Logistica
                <span className="ml-auto text-xs text-muted-foreground">Spedizioni, toner</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEscalate('commerciale')}>
                📋 Ufficio Commerciale
                <span className="ml-auto text-xs text-muted-foreground">Contratti, preventivi</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEscalate()}>
                🎧 Supporto Generale
                <span className="ml-auto text-xs text-muted-foreground">Altro</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {conversationId && customerContext?.contractStatus === 'active' && !ticketCreated && (
            <Button
              variant="ghost"
              size="sm"
              className="flex-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setTicketDialogOpen(true)}
            >
              <Ticket className="h-3 w-3 mr-1" />
              Apri Ticket
            </Button>
          )}
        </div>
        {ticketCreated && (
          <p className="text-xs text-center text-success">
            ✓ Ticket {ticketCreated} creato
          </p>
        )}
      </div>

      {/* Ticket Dialog */}
      {conversationId && (
        <CreateTicketFromChatDialog
          open={ticketDialogOpen}
          onOpenChange={setTicketDialogOpen}
          conversationId={conversationId}
          triggeredBy="customer"
          onSuccess={(ticketNumber) => setTicketCreated(ticketNumber)}
        />
      )}
    </div>
  );
}
