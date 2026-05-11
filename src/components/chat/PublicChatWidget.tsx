import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MessageCircle, X, Send, Loader2, User, Camera, BookOpen, ChevronDown, WifiOff, Printer, Star, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { CustomerChatMessage } from './CustomerChatMessage';
import { DynamicSuggestions, SuggestionItem } from './DynamicSuggestions';
import { useStreamingChat } from '@/hooks/useStreamingChat';
import { AnonymousWelcome } from './AnonymousWelcome';
import { ThinkingIndicator, ThinkingStatus } from './ThinkingIndicator';
import { ConversationResume } from './ConversationResume';
import { Source } from './SourcesPanel';
import { PhotoAnalysis } from './PhotoAnalysisResult';
import { CustomerVoiceButton } from './CustomerVoiceButton';
import { ExportChatButton } from './ExportChatPDF';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useIsMobile } from '@/hooks/use-mobile';
import { ChatReviewModal } from './ChatReviewModal';
import { VideoCallInvite } from '@/components/video/VideoCallInvite';
import { useCustomerTypingIndicator } from '@/hooks/useCustomerTypingIndicator';
import { CustomerTypingIndicator } from './CustomerTypingIndicator';
import { useToast } from '@/hooks/use-toast';
import { RemoteAssistanceHost } from '@/components/remote/RemoteAssistanceHost';

interface Message {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
  attachments?: string[];
  isStreaming?: boolean;
  failed?: boolean;
  originalContent?: string;
  originalAttachments?: string[];
}

interface CustomerContext {
  identified: boolean;
  hasContract: boolean;
  clientName?: string;
  machineCount: number;
  contractStatus?: 'active' | 'expired' | 'none' | 'not_found' | 'unknown';
  machineBrand?: string;
  machineModel?: string;
  hasDocumentation?: boolean;
}

interface CustomerInfo {
  firstName: string;
  lastName: string;
  serialNumber: string;
}

interface StoredSession {
  conversationId: string;
  customerName?: string;
  serialNumber?: string;
  lastActivity: number;
  contractStatus?: string;
}

// Logged-in customer info passed from CustomerPortal
interface LoggedInCustomer {
  firstName: string;
  lastName: string;
  email: string;
  clientId: string;
  clientName?: string;
}

// Machine info for logged-in customers
interface CustomerMachine {
  id: string;
  brand: string;
  model: string;
  serialNumber: string;
}

type ChatPhase = 'welcome' | 'info_collection' | 'checking' | 'ai_assistant' | 'machine_selection';

interface PublicChatWidgetProps {
  companyId?: string;
  companyName?: string;
  primaryColor?: string;
  embedded?: boolean;
  onClose?: () => void;
  // For logged-in customers from CustomerPortal
  loggedInCustomer?: LoggedInCustomer;
  customerMachines?: CustomerMachine[];
}

const SESSION_EXPIRY_HOURS = 24;

export function PublicChatWidget({ 
  companyId, 
  companyName = 'Assistenza',
  primaryColor,
  embedded = false,
  onClose,
  loggedInCustomer,
  customerMachines
}: PublicChatWidgetProps) {
  const SESSION_KEY = `customer_chat_session_${companyId || 'default'}`;
  const isMobile = useIsMobile();
  const isOnline = useNetworkStatus();
  
  const [isOpen, setIsOpen] = useState(embedded);

  // Listen for external open requests (e.g., "Apri Ticket" buttons)
  React.useEffect(() => {
    const handleOpenChat = () => setIsOpen(true);
    window.addEventListener('open-sara-chat', handleOpenChat);
    return () => window.removeEventListener('open-sara-chat', handleOpenChat);
  }, []);
  const [chatPhase, setChatPhase] = useState<ChatPhase>(
    loggedInCustomer && customerMachines && customerMachines.length > 0 
      ? 'machine_selection' 
      : 'welcome'
  );
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo>({
    firstName: loggedInCustomer?.firstName || '',
    lastName: loggedInCustomer?.lastName || '',
    serialNumber: '',
  });
  const [selectedMachineId, setSelectedMachineId] = useState<string | null>(null);
  const [customerContext, setCustomerContext] = useState<CustomerContext | null>(null);
  const [aiConversationId, setAiConversationId] = useState<string | null>(null);
  const [remoteAssistSessionCode, setRemoteAssistSessionCode] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingPhotos, setPendingPhotos] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  
  // New state for enhanced features
  const [thinkingStatus, setThinkingStatus] = useState<ThinkingStatus | null>(null);
  const [storedSession, setStoredSession] = useState<StoredSession | null>(null);
  const [showResumeDialog, setShowResumeDialog] = useState(false);
  const [messageSources, setMessageSources] = useState<Record<string, Source[]>>({});
  const [messagePhotoAnalysis, setMessagePhotoAnalysis] = useState<Record<string, PhotoAnalysis>>({});
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [aiAssistantName, setAiAssistantName] = useState('Sara');
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);
  
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const notificationSoundRef = useRef<HTMLAudioElement | null>(null);
  const prevMessageCountRef = useRef(0);
  const { streamMessage, abort } = useStreamingChat();
  const { toast } = useToast();

  // Initialize notification sound
  useEffect(() => {
    notificationSoundRef.current = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1jZ5t8c4eIdmBjbIN0b3hxb3Z1aGRvdnlrYWp6bWVndW1maXN1aGZte3Vobn1ybG99dnF1fn92eH55d3l+fHl5fn16e39/fH6AgH1/f359fX18fHx7e3t6enp5eXl4eHh3d3d2dnZ1dXV0dHRzc3NycnJxcXFwcHBvb29ubm5tbW1sbGxra2tqamppaWloaGhnZ2dmZmZlZWVkZGRjY2NiYmJhYWFgYGBfX19eXl5dXV1cXFxbW1taWlpZWVlYWFhXV1dWVlZVVVVUVFRTU1NSUlJRUVFQUFBPT09OTk5NTU1MTExLS0tKSkpJSUlISEhHR0dGRkZFRUVEREQ=');
    notificationSoundRef.current.volume = 0.5;
  }, []);

  // Play notification sound on new assistant messages
  useEffect(() => {
    if (messages.length > prevMessageCountRef.current) {
      const lastMessage = messages[messages.length - 1];
      // Play sound only for non-streaming assistant messages (complete responses)
      if (lastMessage?.role === 'assistant' && !lastMessage.isStreaming) {
        notificationSoundRef.current?.play().catch(() => {
          // Ignore autoplay errors
        });
      }
    }
    prevMessageCountRef.current = messages.length;
  }, [messages]);

  // Check for stored session on mount
  useEffect(() => {
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved) {
      try {
        const session: StoredSession = JSON.parse(saved);
        const hoursElapsed = (Date.now() - session.lastActivity) / (1000 * 60 * 60);
        if (hoursElapsed < SESSION_EXPIRY_HOURS) {
          setStoredSession(session);
          setShowResumeDialog(true);
        } else {
          localStorage.removeItem(SESSION_KEY);
        }
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
  }, [SESSION_KEY]);

  // Save session after each message
  const saveSession = useCallback(() => {
    if (aiConversationId) {
      const session: StoredSession = {
        conversationId: aiConversationId,
        customerName: `${customerInfo.firstName} ${customerInfo.lastName}`.trim(),
        serialNumber: customerInfo.serialNumber,
        lastActivity: Date.now(),
        contractStatus: customerContext?.contractStatus,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  }, [aiConversationId, customerInfo, customerContext, SESSION_KEY]);

  // Resume previous session
  const resumeSession = async () => {
    if (!storedSession) return;
    
    setShowResumeDialog(false);
    setChatPhase('checking');
    
    try {
      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'load_history',
          aiConversationId: storedSession.conversationId,
          companyId,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const data = response.data;
      
      if (data.messages && data.messages.length > 0) {
        setMessages(data.messages.map((m: any) => ({
          id: m.id || `msg-${Date.now()}-${Math.random()}`,
          role: m.role,
          content: m.content,
          timestamp: new Date(m.created_at || Date.now()),
          attachments: m.attachments,
        })));
        
        setAiConversationId(storedSession.conversationId);
        
        if (storedSession.customerName) {
          const [firstName, ...lastParts] = storedSession.customerName.split(' ');
          setCustomerInfo({
            firstName: firstName || '',
            lastName: lastParts.join(' ') || '',
            serialNumber: storedSession.serialNumber || '',
          });
        }
        
        setCustomerContext({
          identified: !!storedSession.serialNumber,
          hasContract: storedSession.contractStatus === 'active',
          contractStatus: storedSession.contractStatus as any,
          machineCount: 1,
        });
        
        setChatPhase('ai_assistant');
      } else {
        // No messages found, start fresh
        startNewChat();
      }
    } catch (error) {
      console.error('Error resuming session:', error);
      startNewChat();
    }
  };

  const startNewChat = useCallback(() => {
    setShowResumeDialog(false);
    setStoredSession(null);
    localStorage.removeItem(SESSION_KEY);
    setMessages([]);
    setAiConversationId(null);
    setCustomerContext(null);
    setSelectedMachineId(null);
    setSuggestions([]);
    setFormError(null);
    // For logged-in customers, go back to machine selection; for anonymous, go to welcome
    if (loggedInCustomer && customerMachines && customerMachines.length > 0) {
      setChatPhase('machine_selection');
    } else {
      setChatPhase('welcome');
    }
  }, [SESSION_KEY, loggedInCustomer, customerMachines]);

  // Handle scroll to show/hide scroll button
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
    setShowScrollButton(!isNearBottom);
  }, []);

  const scrollToBottom = useCallback(() => {
    // Method 1: Use anchor element
    const anchor = document.getElementById('chat-bottom-anchor');
    if (anchor) {
      anchor.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    
    // Method 2: For regular div container (not ScrollArea)
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ 
        top: scrollContainerRef.current.scrollHeight, 
        behavior: 'smooth' 
      });
      return;
    }
    // Fallback for ScrollArea viewport
    const viewport = scrollAreaRef.current?.querySelector('[data-radix-scroll-area-viewport]');
    if (viewport) {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
    }
  }, []);

  // Realtime subscription for operator messages - using broadcast channel as fallback
  useEffect(() => {
    if (!aiConversationId) return;

    console.log('[PublicChatWidget] Setting up realtime for conversation:', aiConversationId);

    // Use broadcast for operator messages + polling for new messages (customer_ai_messages removed from Realtime)
    const channel = supabase
      .channel(`customer-chat-${aiConversationId}`)
      // Broadcast channel for operator messages (always works without Realtime publication)
      .on(
        'broadcast',
        { event: 'operator_message' },
        (payload) => {
          console.log('[PublicChatWidget] Received broadcast message:', payload);
          const msg = payload.payload as any;
          if (msg) {
            setMessages(prev => {
              if (prev.some(m => m.id === msg.id)) return prev;
              return [...prev, {
                id: msg.id,
                role: 'assistant' as const,
                content: msg.content,
                timestamp: new Date(msg.created_at || Date.now()),
                attachments: msg.attachments,
              }];
            });
            setTimeout(() => scrollToBottom(), 100);
          }
        }
      )
      .subscribe((status) => {
        console.log('[PublicChatWidget] Realtime subscription status:', status);
      });

    // Poll for new messages every 3 seconds as fallback
    const pollInterval = setInterval(async () => {
      const { data } = await supabase
        .from('customer_ai_messages')
        .select('*')
        .eq('conversation_id', aiConversationId)
        .order('created_at', { ascending: true });

      if (data) {
        setMessages(prev => {
          const newMsgs = data
            .filter(m => m.sent_by_user_id && m.role === 'assistant')
            .filter(m => !prev.some(p => p.id === m.id))
            .map(m => ({
              id: m.id,
              role: 'assistant' as const,
              content: m.content,
              timestamp: new Date(m.created_at),
              attachments: m.attachments,
            }));
          if (newMsgs.length === 0) return prev;
          return [...prev, ...newMsgs];
        });
      }
    }, 3000);

    return () => {
      console.log('[PublicChatWidget] Cleaning up realtime subscription');
      supabase.removeChannel(channel);
      clearInterval(pollInterval);
    };
  }, [aiConversationId, scrollToBottom]);

  // Auto-scroll when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Typing indicator for customer
  const { remoteTyping, startTyping, stopTyping } = useCustomerTypingIndicator({
    conversationId: aiConversationId,
    role: 'customer',
    userName: customerInfo.firstName || 'Cliente',
  });

  // Handle voice input result (speech-to-text)
  const handleVoiceResult = useCallback((transcript: string) => {
    setInputValue(prev => prev ? `${prev} ${transcript}` : transcript);
  }, []);

  const uploadPhoto = async (file: File): Promise<string | null> => {
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${companyId || 'public'}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('customer-chat-attachments')
        .upload(filePath, file);

      if (uploadError) {
        console.error('Upload error:', uploadError);
        return null;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('customer-chat-attachments')
        .getPublicUrl(filePath);

      return publicUrl;
    } catch (error) {
      console.error('Error uploading photo:', error);
      return null;
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const uploadedUrls: string[] = [];

    for (const file of Array.from(files)) {
      if (file.type.startsWith('image/')) {
        const url = await uploadPhoto(file);
        if (url) uploadedUrls.push(url);
      }
    }

    setPendingPhotos(prev => [...prev, ...uploadedUrls]);
    setIsUploading(false);
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removePhoto = (index: number) => {
    setPendingPhotos(prev => prev.filter((_, i) => i !== index));
  };

  // Initialize anonymous chat (quick start)
  const initAnonymousChat = async () => {
    setChatPhase('checking');
    setIsAnonymous(true);
    
    try {
      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'initialize_anonymous',
          companyName,
          companyId,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const data = response.data;

      setCustomerContext({
        identified: false,
        hasContract: false,
        machineCount: 0,
        contractStatus: 'unknown',
      });

      setAiConversationId(data.conversationId);
      if (data.aiAssistantName) setAiAssistantName(data.aiAssistantName);
      setSuggestions(data.suggestedProblems || []);
      
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: data.welcomeMessage,
        timestamp: new Date(),
      }]);

      setChatPhase('ai_assistant');
    } catch (error) {
      console.error('Error initializing anonymous chat:', error);
      setChatPhase('welcome');
    }
  };

  // Initialize chat for logged-in user with selected machine
  const initLoggedInChat = async (machine: CustomerMachine) => {
    if (!loggedInCustomer) return;
    
    setChatPhase('checking');
    setSelectedMachineId(machine.id);
    
    try {
      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'initialize_logged_in',
          customerName: `${loggedInCustomer.firstName} ${loggedInCustomer.lastName}`,
          serialNumber: machine.serialNumber,
          machineId: machine.id,
          clientId: loggedInCustomer.clientId,
          customerEmail: loggedInCustomer.email,
          companyName,
          companyId,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const data = response.data;

      setCustomerInfo({
        firstName: loggedInCustomer.firstName,
        lastName: loggedInCustomer.lastName,
        serialNumber: machine.serialNumber,
      });

      setCustomerContext({
        identified: true,
        hasContract: data.contractStatus === 'active',
        clientName: data.clientName || loggedInCustomer.clientName,
        machineCount: customerMachines?.length || 1,
        contractStatus: data.contractStatus,
        machineBrand: data.machineBrand || machine.brand,
        machineModel: data.machineModel || machine.model,
        hasDocumentation: data.hasDocumentation,
      });

      setAiConversationId(data.conversationId);
      if (data.aiAssistantName) setAiAssistantName(data.aiAssistantName);
      setSuggestions(data.suggestedProblems || []);
      
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: data.welcomeMessage,
        timestamp: new Date(),
      }]);

      setChatPhase('ai_assistant');
    } catch (error) {
      console.error('Error initializing logged-in chat:', error);
      setFormError('Errore durante l\'avvio della chat. Riprova.');
      setChatPhase('machine_selection');
    }
  };

  // Initialize chat without machine selection (for general questions)
  const initLoggedInChatGeneral = async () => {
    if (!loggedInCustomer) return;
    
    setChatPhase('checking');
    
    try {
      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'initialize_logged_in',
          customerName: `${loggedInCustomer.firstName} ${loggedInCustomer.lastName}`,
          clientId: loggedInCustomer.clientId,
          customerEmail: loggedInCustomer.email,
          companyName,
          companyId,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const data = response.data;

      setCustomerInfo({
        firstName: loggedInCustomer.firstName,
        lastName: loggedInCustomer.lastName,
        serialNumber: '',
      });

      setCustomerContext({
        identified: true,
        hasContract: data.hasActiveContracts,
        clientName: data.clientName || loggedInCustomer.clientName,
        machineCount: customerMachines?.length || 0,
        contractStatus: data.hasActiveContracts ? 'active' : 'none',
      });

      setAiConversationId(data.conversationId);
      if (data.aiAssistantName) setAiAssistantName(data.aiAssistantName);
      setSuggestions(data.suggestedProblems || []);
      
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: data.welcomeMessage,
        timestamp: new Date(),
      }]);

      setChatPhase('ai_assistant');
    } catch (error) {
      console.error('Error initializing logged-in general chat:', error);
      setFormError('Errore durante l\'avvio della chat. Riprova.');
      setChatPhase('machine_selection');
    }
  };

  const initAIConversation = async () => {
    if (!customerInfo.firstName.trim() || !customerInfo.lastName.trim()) {
      setFormError('Inserisci nome e cognome');
      return;
    }

    setChatPhase('checking');
    setFormError(null);

    try {
      const action = customerInfo.serialNumber.trim() ? 'initialize' : 'initialize_generic';
      
      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action,
          customerName: `${customerInfo.firstName} ${customerInfo.lastName}`,
          serialNumber: customerInfo.serialNumber.trim() ? customerInfo.serialNumber.toUpperCase() : undefined,
          companyName,
          companyId,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const data = response.data;

      if (data.contractStatus === 'not_found') {
        setFormError('Matricola non trovata. Verifica il numero inserito o contatta l\'assistenza.');
        setChatPhase('info_collection');
        return;
      }

      setCustomerContext({
        identified: true,
        hasContract: data.contractStatus === 'active',
        clientName: data.clientName,
        machineCount: 1,
        contractStatus: data.contractStatus,
        machineBrand: data.machineBrand,
        machineModel: data.machineModel,
        hasDocumentation: data.hasDocumentation,
      });

      setAiConversationId(data.conversationId);
      if (data.aiAssistantName) setAiAssistantName(data.aiAssistantName);
      setSuggestions(data.suggestedProblems || []);
      
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: data.welcomeMessage,
        timestamp: new Date(),
      }]);

      setChatPhase('ai_assistant');
    } catch (error) {
      console.error('Error initializing chat:', error);
      setFormError('Errore durante la verifica. Riprova più tardi.');
      setChatPhase('info_collection');
    }
  };

  const sendToAI = useCallback(async (message: string, attachments?: string[]) => {
    if (!message.trim() && (!attachments || attachments.length === 0)) return;

    // Abort any previous request
    abort();

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: message,
      timestamp: new Date(),
      attachments,
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setPendingPhotos([]);
    setIsLoading(true);
    setSuggestions([]); // Clear suggestions while loading

    // Set initial thinking status based on content
    if (attachments && attachments.length > 0) {
      setThinkingStatus('analyzing_photo');
    } else {
      setThinkingStatus('generic');
    }

    const apiMessages = [...messages, userMessage].map(m => ({
      role: m.role,
      content: m.content,
      attachments: m.attachments,
    }));

    const assistantMessageId = `ai-${Date.now()}`;
    let assistantContent = '';

    // Add empty streaming message
    setMessages(prev => [...prev, {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isStreaming: true,
    }]);

    await streamMessage(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/customer-support-ai`,
      {
        action: 'chat',
        messages: apiMessages,
        customerName: `${customerInfo.firstName} ${customerInfo.lastName}`,
        serialNumber: customerInfo.serialNumber.toUpperCase() || undefined,
        aiConversationId,
        companyName,
        companyId,
        contractStatus: customerContext?.contractStatus,
      },
      {
        onChunk: (chunk) => {
          assistantContent += chunk;
          setMessages(prev => prev.map(m => 
            m.id === assistantMessageId 
              ? { ...m, content: assistantContent }
              : m
          ));
          // Clear thinking status once content starts streaming
          if (thinkingStatus) {
            setThinkingStatus(null);
          }
        },
        onStatus: (status) => {
          setThinkingStatus(status);
        },
        onFollowUps: (newSuggestions) => {
          setSuggestions(newSuggestions);
        },
        onSources: (sources) => {
          setMessageSources(prev => ({
            ...prev,
            [assistantMessageId]: sources,
          }));
        },
        onPhotoAnalysis: (analysis) => {
          setMessagePhotoAnalysis(prev => ({
            ...prev,
            [assistantMessageId]: analysis,
          }));
        },
        onDone: () => {
          // Mark streaming complete
          setMessages(prev => prev.map(m => 
            m.id === assistantMessageId 
              ? { ...m, isStreaming: false }
              : m
          ));
          setIsLoading(false);
          setThinkingStatus(null);
          // Save session after each successful message
          saveSession();
        },
        onError: (error) => {
          console.error('Error sending message:', error);
          // Remove failed assistant message
          setMessages(prev => prev.filter(m => m.id !== assistantMessageId));
          // Mark user message as failed
          setMessages(prev => prev.map(m => 
            m.id === userMessage.id 
              ? { ...m, failed: true, originalContent: message, originalAttachments: attachments }
              : m
          ));
          setIsLoading(false);
          setThinkingStatus(null);
        },
      }
    );
  }, [messages, customerInfo, aiConversationId, companyName, companyId, customerContext, streamMessage, abort, saveSession, thinkingStatus]);

  // Handle voice recording (audio message - Telegram style)
  const handleVoiceRecording = useCallback(async (audioBlob: Blob) => {
    setIsUploading(true);
    
    try {
      const fileName = `${companyId || 'public'}/voice-${Date.now()}.webm`;
      
      const { error: uploadError } = await supabase.storage
        .from('customer-chat-attachments')
        .upload(fileName, audioBlob, {
          contentType: audioBlob.type || 'audio/webm',
        });

      if (uploadError) {
        console.error('Voice upload error:', uploadError);
        toast({
          title: 'Errore upload',
          description: 'Impossibile caricare il messaggio vocale',
          variant: 'destructive',
        });
        return;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('customer-chat-attachments')
        .getPublicUrl(fileName);

      // Send voice message immediately
      await sendToAI('🎤 Messaggio vocale', [publicUrl]);
    } finally {
      setIsUploading(false);
    }
  }, [companyId, toast, sendToAI]);

  const detectResolution = useCallback((message: string): boolean => {
    const positivePatterns = [
      /grazie.*funziona/i,
      /risolto/i,
      /perfetto.*grazie/i,
      /ha funzionato/i,
      /problema risolto/i,
      /tutto.*ok/i,
      /funziona.*perfettamente/i,
      /grazie.*molto/i,
      /sei.*stat[oa].*util/i
    ];
    return positivePatterns.some(p => p.test(message));
  }, []);

  // Check for resolution after user message
  useEffect(() => {
    if (messages.length >= 4 && !hasReviewed && chatPhase === 'ai_assistant') {
      const lastUserMessage = [...messages].reverse().find(m => m.role === 'user');
      if (lastUserMessage && detectResolution(lastUserMessage.content)) {
        // Delay modal to not interrupt flow
        const timer = setTimeout(() => setShowReviewModal(true), 2000);
        return () => clearTimeout(timer);
      }
    }
  }, [messages, hasReviewed, chatPhase, detectResolution]);

  // Handle review submission
  const handleReviewSubmit = async (review: {
    overallRating: number;
    clarityRating?: number;
    usefulnessRating?: number;
    comment?: string;
    wouldRecommend?: boolean;
  }) => {
    if (!aiConversationId) return;
    
    try {
      await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'feedback',
          aiConversationId,
          rating: review.overallRating >= 4 ? 'positive' : 'negative',
          feedbackComment: review.comment,
          clarityRating: review.clarityRating,
          usefulnessRating: review.usefulnessRating,
          wouldRecommend: review.wouldRecommend,
        },
      });
      setHasReviewed(true);
    } catch (error) {
      console.error('Error submitting review:', error);
    }
  };

  // Retry failed message
  const retryMessage = useCallback((failedMessage: Message) => {
    // Remove failed messages
    setMessages(prev => prev.filter(m => m.id !== failedMessage.id));
    // Resend
    sendToAI(
      failedMessage.originalContent || failedMessage.content, 
      failedMessage.originalAttachments || failedMessage.attachments
    );
  }, [sendToAI]);

  // PostMessage communication for embedded widget
  useEffect(() => {
    if (window.parent !== window) {
      window.parent.postMessage({
        type: 'lovable-chat-state',
        isOpen,
        hasUnread: messages.some(m => m.role === 'assistant' && !m.isStreaming),
        messageCount: messages.length
      }, '*');
    }
  }, [isOpen, messages]);

  // Listen for commands from parent frame
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data.type === 'lovable-chat-open') setIsOpen(true);
      if (e.data.type === 'lovable-chat-close') setIsOpen(false);
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (chatPhase === 'info_collection') {
      initAIConversation();
    } else if (chatPhase === 'ai_assistant') {
      sendToAI(inputValue, pendingPhotos.length > 0 ? pendingPhotos : undefined);
    }
  };

  const handleSuggestionSelect = (value: string) => {
    sendToAI(value);
  };

  const getContractStatusBanner = () => {
    if (!customerContext) return null;
    
    if (customerContext.contractStatus === 'active') {
      return (
        <div className="bg-green-500/10 text-green-700 dark:text-green-400 text-xs p-2 rounded-md mb-2">
          ✓ Contratto attivo - Supporto tecnico incluso
        </div>
      );
    } else if (customerContext.contractStatus === 'expired') {
      return (
        <div className="bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs p-2 rounded-md mb-2">
          ⚠ Contratto scaduto - Scopri i nostri pacchetti assistenza
        </div>
      );
    } else if (customerContext.contractStatus === 'none') {
      return (
        <div className="bg-blue-500/10 text-blue-700 dark:text-blue-400 text-xs p-2 rounded-md mb-2">
          ℹ Nessun contratto attivo - Richiedi un preventivo
        </div>
      );
    }
    return null;
  };

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      setIsOpen(false);
    }
  };

  // Render chat content (shared between embedded and floating modes)
  const renderChatContent = () => (
    <>
      {/* Resume Session Dialog */}
      {showResumeDialog && storedSession && (
        <ConversationResume
          session={storedSession}
          onResume={resumeSession}
          onNewChat={startNewChat}
        />
      )}

      {/* Welcome Phase */}
      {chatPhase === 'welcome' && !showResumeDialog && (
        <AnonymousWelcome
          companyName={companyName}
          primaryColor={primaryColor}
          onQuickStart={initAnonymousChat}
          onFullForm={() => setChatPhase('info_collection')}
        />
      )}

      {/* Machine Selection Phase (for logged-in customers) */}
      {chatPhase === 'machine_selection' && loggedInCustomer && customerMachines && !showResumeDialog && (
        <div className="flex-1 p-4 flex flex-col">
          <div className="text-center mb-4">
            <div 
              className="h-14 w-14 rounded-full mx-auto mb-3 flex items-center justify-center text-primary-foreground"
              style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
            >
              <User className="h-7 w-7" />
            </div>
            <h4 className="font-semibold text-base">Ciao {loggedInCustomer.firstName}!</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Seleziona la macchina per cui hai bisogno di assistenza
            </p>
          </div>

          <ScrollArea className="flex-1 -mx-1 px-1">
            <div className="space-y-2">
              {customerMachines.map((machine) => (
                <Button
                  key={machine.id}
                  variant="outline"
                  className="w-full justify-start h-auto py-3 px-3"
                  onClick={() => initLoggedInChat(machine)}
                  disabled={isLoading}
                >
                  <div className="flex items-center gap-3 w-full">
                    <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <Printer className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="text-left min-w-0 flex-1">
                      <div className="font-medium text-sm truncate">
                        {machine.brand} {machine.model}
                      </div>
                      <div className="text-xs text-muted-foreground font-mono truncate">
                        S/N: {machine.serialNumber}
                      </div>
                    </div>
                  </div>
                </Button>
              ))}
            </div>
          </ScrollArea>

          {formError && (
            <div className="bg-destructive/10 text-destructive text-xs p-2 rounded-lg mt-2">
              {formError}
            </div>
          )}

          <div className="mt-3 pt-3 border-t">
            <Button 
              variant="ghost" 
              className="w-full text-xs text-muted-foreground"
              onClick={initLoggedInChatGeneral}
              disabled={isLoading}
            >
              <MessageCircle className="h-3 w-3 mr-2" />
              Domanda generica (senza macchina specifica)
            </Button>
          </div>
        </div>
      )}

      {/* Info Collection Phase */}
      {(chatPhase === 'info_collection' || (chatPhase === 'checking' && !isAnonymous && !loggedInCustomer)) && !showResumeDialog && (
        <div className="flex-1 p-4 flex flex-col">
          <div className="text-center mb-6">
            <div 
              className="h-16 w-16 rounded-full mx-auto mb-4 flex items-center justify-center text-white"
              style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
            >
              <User className="h-8 w-8" />
            </div>
            <h4 className="font-semibold text-lg">Benvenuto!</h4>
            <p className="text-sm text-muted-foreground mt-1">
              Inserisci i tuoi dati e la matricola della macchina
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="firstName" className="text-xs">Nome *</Label>
                <Input
                  id="firstName"
                  placeholder="Mario"
                  value={customerInfo.firstName}
                  onChange={(e) => setCustomerInfo(prev => ({ ...prev, firstName: e.target.value }))}
                  disabled={chatPhase === 'checking'}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="lastName" className="text-xs">Cognome *</Label>
                <Input
                  id="lastName"
                  placeholder="Rossi"
                  value={customerInfo.lastName}
                  onChange={(e) => setCustomerInfo(prev => ({ ...prev, lastName: e.target.value }))}
                  disabled={chatPhase === 'checking'}
                  className="mt-1"
                />
              </div>
            </div>
            
            <div>
              <Label htmlFor="serialNumber" className="text-xs">Matricola Macchina (opzionale)</Label>
              <Input
                id="serialNumber"
                placeholder="Es: ABC123456"
                value={customerInfo.serialNumber}
                onChange={(e) => setCustomerInfo(prev => ({ 
                  ...prev, 
                  serialNumber: e.target.value.toUpperCase() 
                }))}
                disabled={chatPhase === 'checking'}
                className="mt-1 uppercase font-mono"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Se non la conosci, puoi continuare senza
              </p>
            </div>

            {formError && (
              <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg">
                {formError}
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full"
              style={primaryColor ? { backgroundColor: primaryColor } : undefined}
              disabled={chatPhase === 'checking'}
            >
              {chatPhase === 'checking' ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Verifica in corso...
                </>
              ) : (
                <>
                  <MessageCircle className="h-4 w-4 mr-2" />
                  Inizia Chat
                </>
              )}
            </Button>
          </form>
        </div>
      )}

      {/* AI Assistant Phase */}
      {chatPhase === 'ai_assistant' && !showResumeDialog && (
        <>
          <div 
            className="flex-1 p-4 overflow-y-auto relative" 
            ref={scrollContainerRef}
            onScroll={handleScroll}
          >
            {getContractStatusBanner()}
            
            {customerContext && customerContext.machineBrand && (
              <div className="bg-muted/50 text-xs p-2 rounded-md mb-3 flex items-center gap-2">
                <div className="flex-1">
                  <strong>{customerContext.machineBrand} {customerContext.machineModel}</strong>
                  {customerContext.clientName && (
                    <span className="text-muted-foreground"> • {customerContext.clientName}</span>
                  )}
                </div>
                {customerContext.hasDocumentation && (
                  <div className="flex items-center gap-1 text-primary mr-2" title="Documentazione tecnica disponibile">
                    <BookOpen className="h-3 w-3" />
                  </div>
                )}
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={startNewChat}
                  className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                  title="Inizia una nuova conversazione"
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Nuova Chat
                </Button>
              </div>
            )}
            
            <div className="space-y-4">
              {messages.map((message) => {
                // Check if message contains a video call invite
                const videoCallMatch = message.content.match(/\[VIDEOCALL:([^\]]+)\]/);

                if (videoCallMatch && message.role === 'assistant') {
                  const roomId = videoCallMatch[1];
                  const cleanContent = message.content
                    .replace(/\[VIDEOCALL:[^\]]+\]/, '')
                    .trim();

                  return (
                    <div key={message.id}>
                      {cleanContent && (
                        <CustomerChatMessage
                          id={message.id}
                          content={cleanContent}
                          role={message.role}
                          timestamp={message.timestamp}
                          primaryColor={primaryColor}
                          onAction={(action) => {
                            const m = action.match(/^remote_assist:([A-Z0-9]{6})$/);
                            if (m) setRemoteAssistSessionCode(m[1]);
                          }}
                        />
                      )}
                      <VideoCallInvite
                        roomId={roomId}
                        conversationId={aiConversationId || ''}
                        primaryColor={primaryColor}
                      />
                    </div>
                  );
                }

                return (
                  <CustomerChatMessage
                    key={message.id}
                    id={message.id}
                    content={message.content}
                    role={message.role}
                    timestamp={message.timestamp}
                    attachments={message.attachments}
                    isStreaming={message.isStreaming}
                    conversationId={aiConversationId}
                    primaryColor={primaryColor}
                    showRating={message.role === 'assistant' && message.id !== 'welcome'}
                    sources={messageSources[message.id]}
                    photoAnalysis={messagePhotoAnalysis[message.id]}
                    failed={message.failed}
                    onRetry={() => retryMessage(message)}
                    onAction={(action) => {
                      const m = action.match(/^remote_assist:([A-Z0-9]{6})$/);
                      if (m) setRemoteAssistSessionCode(m[1]);
                    }}
                  />
                );
              })}

              {/* Thinking Indicator */}
              {isLoading && thinkingStatus && (
                <ThinkingIndicator
                  status={thinkingStatus}
                  machineBrand={customerContext?.machineBrand}
                  machineModel={customerContext?.machineModel}
                  aiAssistantName={aiAssistantName}
                />
              )}
              
              {/* Scroll anchor for auto-scroll */}
              <div id="chat-bottom-anchor" />
            </div>

            {/* Dynamic Suggestions - now shown after each response */}
            {suggestions.length > 0 && !isLoading && (
              <DynamicSuggestions
                suggestions={suggestions}
                onSelect={handleSuggestionSelect}
                disabled={isLoading}
                className="mt-4"
              />
            )}

            {/* Scroll to Bottom Button */}
            {showScrollButton && (
              <Button
                variant="secondary"
                size="icon"
                className="absolute bottom-4 right-4 rounded-full shadow-lg h-8 w-8"
                onClick={scrollToBottom}
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Pending Photos Preview */}
          {pendingPhotos.length > 0 && (
            <div className="px-4 py-2 border-t bg-muted/30">
              <div className="flex gap-2 overflow-x-auto">
                {pendingPhotos.map((url, i) => (
                  <div key={i} className="relative shrink-0">
                    <img src={url} alt="" className="w-14 h-14 object-cover rounded-lg" />
                    <button
                      onClick={() => removePhoto(i)}
                      className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center text-xs"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Input Area - Improved UX */}
          <div className={cn(
            "border-t bg-background",
            isMobile && "pb-[env(safe-area-inset-bottom)]"
          )}>
            <form 
              onSubmit={handleSubmit} 
              className="p-3"
            >
              <div className="flex items-end gap-2 bg-muted/30 rounded-2xl p-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                
                {/* Photo button */}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading || isUploading || !isOnline}
                  className="shrink-0 h-9 w-9 rounded-full hover:bg-primary/10"
                >
                  {isUploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </Button>
                
                {/* Voice button - Telegram style */}
                <CustomerVoiceButton
                  onRecordingComplete={handleVoiceRecording}
                  disabled={isLoading || !isOnline || isUploading}
                />
                
                {/* Input field */}
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={isOnline ? "Come posso aiutarti?" : "Offline..."}
                  disabled={isLoading || !isOnline}
                  className="flex-1 border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground/60"
                />
                
                {/* Send button */}
                <Button 
                  type="submit" 
                  size="icon"
                  disabled={isLoading || (!inputValue.trim() && pendingPhotos.length === 0) || !isOnline}
                  className="shrink-0 h-9 w-9 rounded-full"
                  style={primaryColor ? { backgroundColor: primaryColor } : undefined}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </div>
        </>
      )}
    </>
  );

  // Embedded mode
  if (embedded) {
    return (
      <>
        {remoteAssistSessionCode && (
          <RemoteAssistanceHost
            sessionCode={remoteAssistSessionCode}
            onEnd={() => setRemoteAssistSessionCode(null)}
          />
        )}

        <div className="w-full h-full flex flex-col overflow-hidden">
          {/* Header - Migliorato */}
          <div 
            className="flex items-center justify-between p-3 text-white relative shadow-md"
            style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center relative">
                <MessageCircle className="h-5 w-5" />
                {/* Online indicator */}
                {isOnline && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-current" />
                )}
              </div>
              <div>
                <h3 className="font-semibold">{companyName}</h3>
                <p className="text-xs opacity-80 flex items-center gap-1">
                  {aiAssistantName} • {isOnline ? 'Online' : 'Offline'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <ExportChatButton
                messages={messages}
                customerName={`${customerInfo.firstName} ${customerInfo.lastName}`.trim()}
                machineInfo={customerContext ? {
                  brand: customerContext.machineBrand,
                  model: customerContext.machineModel,
                  serial: customerInfo.serialNumber
                } : undefined}
                companyName={companyName}
                disabled={messages.length === 0}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={handleClose}
                className="text-white hover:bg-white/20 rounded-full"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            {/* Offline Indicator */}
            {!isOnline && (
              <div className="absolute top-full left-0 right-0 bg-amber-500 text-white text-xs py-1.5 px-3 text-center flex items-center justify-center gap-2 z-10">
                <WifiOff className="h-3 w-3" />
                Connessione assente
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 flex flex-col overflow-hidden bg-muted/20">
            {renderChatContent()}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {remoteAssistSessionCode && (
        <RemoteAssistanceHost
          sessionCode={remoteAssistSessionCode}
          onEnd={() => setRemoteAssistSessionCode(null)}
        />
      )}

      {/* Floating Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 sm:bottom-6 right-6 z-50 h-14 w-14 rounded-full shadow-lg flex items-center justify-center text-white transition-transform hover:scale-110"
          style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {/* Chat Window - Responsive for Mobile */}
      {isOpen && (
        <div 
          className={cn(
            "fixed z-50 bg-background flex flex-col overflow-hidden",
            isMobile 
              ? "inset-0" // Full screen on mobile
              : "bottom-6 right-6 w-[360px] h-[520px] border rounded-xl shadow-2xl"
          )}
        >
          {/* Header */}
          {/* Header - Migliorato */}
          <div 
            className="flex items-center justify-between p-3 text-white relative shadow-md"
            style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center relative">
                <MessageCircle className="h-5 w-5" />
                {isOnline && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-current" />
                )}
              </div>
              <div>
                <h3 className="font-semibold">{companyName}</h3>
                <p className="text-xs opacity-80 flex items-center gap-1">
                  {aiAssistantName} • {isOnline ? 'Online' : 'Offline'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <ExportChatButton
                messages={messages}
                customerName={`${customerInfo.firstName} ${customerInfo.lastName}`.trim()}
                machineInfo={customerContext ? {
                  brand: customerContext.machineBrand,
                  model: customerContext.machineModel,
                  serial: customerInfo.serialNumber
                } : undefined}
                companyName={companyName}
                disabled={messages.length === 0}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={handleClose}
                className="text-white hover:bg-white/20 rounded-full"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            {/* Offline Indicator */}
            {!isOnline && (
              <div className="absolute top-full left-0 right-0 bg-amber-500 text-white text-xs py-1.5 px-3 text-center flex items-center justify-center gap-2 z-10">
                <WifiOff className="h-3 w-3" />
                Connessione assente
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 flex flex-col overflow-hidden bg-muted/20">
            {renderChatContent()}
          </div>
        </div>
      )}

      {/* Review Modal */}
      <ChatReviewModal
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        onSubmit={handleReviewSubmit}
        aiAssistantName={aiAssistantName}
        primaryColor={primaryColor}
      />
    </>
  );
}
