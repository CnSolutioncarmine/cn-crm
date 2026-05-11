import React, { useState, useCallback, useEffect } from 'react';
import { MessageCircle, ArrowLeft, Building2, WifiOff, User, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomerAIChat, EscalationDepartment } from '@/components/chat/CustomerAIChat';
import { supabase } from '@/integrations/supabase/client';
import { useIsMobile } from '@/hooks/use-mobile';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useLoggedInCustomer, CustomerMachine } from '@/hooks/useLoggedInCustomer';
import { cn } from '@/lib/utils';

interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachments?: string[];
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

interface CustomerInfo {
  firstName: string;
  lastName: string;
  serialNumber: string;
}

type ChatState = 'form' | 'checking' | 'chat' | 'select_machine';

export default function CustomerSupportChat() {
  const isMobile = useIsMobile();
  const isOnline = useNetworkStatus();
  const { customer: loggedInCustomer, loading: customerLoading } = useLoggedInCustomer();
  const [chatState, setChatState] = useState<ChatState>('form');
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo>({
    firstName: '',
    lastName: '',
    serialNumber: '',
  });
  const [selectedMachine, setSelectedMachine] = useState<CustomerMachine | null>(null);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [customerContext, setCustomerContext] = useState<CustomerContext | null>(null);
  const [aiConversationId, setAiConversationId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Get company info from URL params or defaults
  const urlParams = new URLSearchParams(window.location.search);
  const companyId = urlParams.get('company') || undefined;
  const companyName = urlParams.get('name') || 'Assistenza Tecnica';
  const primaryColor = urlParams.get('color') || undefined;

  // Auto-fill form when logged in customer is detected
  useEffect(() => {
    if (loggedInCustomer && !customerLoading) {
      setCustomerInfo({
        firstName: loggedInCustomer.firstName,
        lastName: loggedInCustomer.lastName,
        serialNumber: '',
      });
      
      // If customer has machines, show machine selection
      if (loggedInCustomer.machines.length > 0) {
        setChatState('select_machine');
      }
    }
  }, [loggedInCustomer, customerLoading]);

  const startChatWithMachine = async (machine: CustomerMachine) => {
    setSelectedMachine(machine);
    setCustomerInfo(prev => ({
      ...prev,
      serialNumber: machine.serial_number,
    }));
    
    setChatState('checking');
    setFormError(null);

    try {
      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'initialize',
          customerName: `${loggedInCustomer?.firstName} ${loggedInCustomer?.lastName}`,
          serialNumber: machine.serial_number.toUpperCase(),
          companyName,
          companyId,
          isLoggedIn: true,
          clientId: loggedInCustomer?.clientId,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const data = response.data;

      setCustomerContext({
        identified: true,
        hasContract: data.contractStatus === 'active',
        clientName: data.clientName || loggedInCustomer?.clientName,
        machineCount: loggedInCustomer?.machines.length || 1,
        contractStatus: data.contractStatus,
        machineBrand: machine.brand,
        machineModel: machine.model,
      });

      setAiConversationId(data.conversationId);
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: data.welcomeMessage,
        timestamp: new Date(),
      }]);

      setChatState('chat');
    } catch (error) {
      console.error('Error initializing chat:', error);
      setFormError('Errore durante l\'avvio della chat. Riprova più tardi.');
      setChatState('select_machine');
    }
  };

  const validateAndStartChat = async () => {
    if (!customerInfo.firstName.trim() || !customerInfo.lastName.trim()) {
      setFormError('Inserisci nome e cognome');
      return;
    }
    // Serial number is now optional - removed validation

    setChatState('checking');
    setFormError(null);

    try {
      // Choose action based on whether serial number is provided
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
        setFormError('Matricola non trovata. Verifica il numero inserito.');
        setChatState('form');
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
      });

      setAiConversationId(data.conversationId);
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: data.welcomeMessage,
        timestamp: new Date(),
      }]);

      setChatState('chat');
    } catch (error) {
      console.error('Error initializing chat:', error);
      setFormError('Errore durante la verifica. Riprova più tardi.');
      setChatState('form');
    }
  };

  const handleSendMessage = useCallback(async (message: string, attachments?: string[]) => {
    if (!message.trim() && (!attachments || attachments.length === 0)) return;

    const userMessage: AIMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: message,
      timestamp: new Date(),
      attachments,
    };
    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);

    try {
      const apiMessages = [...messages, userMessage].map(m => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments,
      }));

      const response = await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'chat',
          messages: apiMessages,
          customerName: `${customerInfo.firstName} ${customerInfo.lastName}`,
          serialNumber: customerInfo.serialNumber.toUpperCase(),
          aiConversationId,
          companyName,
          companyId,
          contractStatus: customerContext?.contractStatus,
        },
      });

      const aiContent = response.data?.content || response.data?.message || 'Mi scuso, non sono riuscito a elaborare la risposta.';

      setMessages(prev => [...prev, {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: aiContent,
        timestamp: new Date(),
      }]);
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Mi scuso, si è verificato un errore. Riprova tra qualche istante.',
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
    }
  }, [messages, customerInfo, aiConversationId, companyName, companyId, customerContext]);

  const handleEscalate = useCallback(async (department?: EscalationDepartment) => {
    setIsTyping(true);
    try {
      const response = await supabase.functions.invoke('customer-support-ai', {
        body: { 
          action: 'escalate', 
          messages, 
          customerName: `${customerInfo.firstName} ${customerInfo.lastName}`, 
          serialNumber: customerInfo.serialNumber, 
          aiConversationId, 
          companyName, 
          companyId,
          department // Pass the selected department to the edge function
        },
      });
      
      const responseData = response.data || {};
      const departmentName = responseData.departmentName || 'un operatore';
      
      setMessages(prev => [...prev, {
        id: `escalate-${Date.now()}`,
        role: 'assistant',
        content: responseData.message || `Ho inoltrato la tua richiesta a ${departmentName}.`,
        timestamp: new Date(),
      }]);
    } catch (error) {
      console.error('Error escalating:', error);
      setMessages(prev => [...prev, {
        id: `escalate-error-${Date.now()}`,
        role: 'assistant',
        content: 'Mi dispiace, si è verificato un errore. Riprova o contatta direttamente l\'assistenza.',
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
    }
  }, [messages, customerInfo, aiConversationId, companyName, companyId]);

  const handleBack = () => {
    if (loggedInCustomer && loggedInCustomer.machines.length > 0) {
      setChatState('select_machine');
    } else {
      setChatState('form');
    }
    setMessages([]);
    setCustomerContext(null);
    setFormError(null);
    setSelectedMachine(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed top-0 left-0 right-0 bg-warning text-warning-foreground text-sm py-2 px-4 text-center flex items-center justify-center gap-2 z-50">
          <WifiOff className="h-4 w-4" />
          Connessione assente - Attendi per inviare messaggi
        </div>
      )}
      
      {/* Header */}
      <header 
        className={cn(
          "sticky z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
          !isOnline && "top-10" // Offset for offline banner
        )}
        style={primaryColor ? { borderColor: primaryColor } : undefined}
      >
        <div className="container flex h-14 md:h-16 items-center gap-4 px-4">
          {(chatState === 'chat' || chatState === 'select_machine') && (
            <Button variant="ghost" size="icon" onClick={handleBack} className="md:hidden">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          {/* Logged in indicator */}
          {loggedInCustomer && (
            <div className="hidden md:flex items-center gap-2 ml-auto text-sm text-muted-foreground">
              <User className="h-4 w-4" />
              {loggedInCustomer.firstName} {loggedInCustomer.lastName}
            </div>
          )}
          <div className="flex items-center gap-3">
            <div 
              className="h-10 w-10 rounded-full flex items-center justify-center text-white"
              style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
            >
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-semibold text-lg">{companyName}</h1>
              <p className="text-xs text-muted-foreground">Assistenza Clienti</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container px-4 py-6 md:py-10">
        {/* Machine Selection State - for logged in customers */}
        {chatState === 'select_machine' && loggedInCustomer && (
          <div className="max-w-md mx-auto">
            <Card className="p-6 md:p-8">
              <div className="text-center mb-8">
                <div 
                  className="h-16 w-16 rounded-full flex items-center justify-center text-primary-foreground mx-auto mb-4 bg-primary"
                  style={primaryColor ? { backgroundColor: primaryColor } : undefined}
                >
                  <User className="h-8 w-8" />
                </div>
                <h2 className="text-2xl font-bold mb-2">
                  Ciao {loggedInCustomer.firstName}!
                </h2>
                <p className="text-muted-foreground">
                  Seleziona la macchina per cui hai bisogno di assistenza
                </p>
              </div>

              <div className="space-y-3">
                {loggedInCustomer.machines.map((machine) => (
                  <Button
                    key={machine.id}
                    variant="outline"
                    className="w-full h-auto py-4 px-4 justify-start text-left"
                    onClick={() => startChatWithMachine(machine)}
                  >
                    <div className="flex items-center gap-3 w-full">
                      <div 
                        className="h-10 w-10 rounded-lg flex items-center justify-center bg-primary/10"
                      >
                        <MessageCircle className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">
                          {machine.brand} {machine.model}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono">
                          S/N: {machine.serial_number}
                        </p>
                      </div>
                      <ChevronDown className="h-4 w-4 text-muted-foreground rotate-[-90deg]" />
                    </div>
                  </Button>
                ))}
              </div>

              {formError && (
                <div className="bg-destructive/10 text-destructive text-sm p-4 rounded-lg mt-4">
                  {formError}
                </div>
              )}

              <div className="mt-6 pt-6 border-t">
                <p className="text-xs text-muted-foreground text-center mb-3">
                  Oppure inserisci manualmente una matricola diversa
                </p>
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => setChatState('form')}
                >
                  Inserisci matricola manualmente
                </Button>
              </div>
            </Card>
          </div>
        )}

        {/* Form State */}
        {(chatState === 'form' || chatState === 'checking') && !customerLoading && (
          <div className="max-w-md mx-auto">
            <Card className="p-6 md:p-8">
              <div className="text-center mb-8">
                <div 
                  className="h-16 w-16 rounded-full flex items-center justify-center text-white mx-auto mb-4"
                  style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
                >
                  <MessageCircle className="h-8 w-8" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Benvenuto!</h2>
                <p className="text-muted-foreground">
                  Per assisterti al meglio, inserisci i tuoi dati e la matricola della macchina
                </p>
              </div>

              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="firstName">Nome *</Label>
                    <Input
                      id="firstName"
                      value={customerInfo.firstName}
                      onChange={(e) => setCustomerInfo(prev => ({ ...prev, firstName: e.target.value }))}
                      placeholder="Mario"
                      className="mt-1.5"
                      disabled={chatState === 'checking'}
                    />
                  </div>
                  <div>
                    <Label htmlFor="lastName">Cognome *</Label>
                    <Input
                      id="lastName"
                      value={customerInfo.lastName}
                      onChange={(e) => setCustomerInfo(prev => ({ ...prev, lastName: e.target.value }))}
                      placeholder="Rossi"
                      className="mt-1.5"
                      disabled={chatState === 'checking'}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="serialNumber">Matricola Macchina (opzionale)</Label>
                  <Input
                    id="serialNumber"
                    value={customerInfo.serialNumber}
                    onChange={(e) => setCustomerInfo(prev => ({ 
                      ...prev, 
                      serialNumber: e.target.value.toUpperCase() 
                    }))}
                    placeholder="Es: ABC123456"
                    className="mt-1.5 uppercase font-mono"
                    disabled={chatState === 'checking'}
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    La matricola si trova sull'etichetta frontale o posteriore della macchina. Se non la conosci, puoi continuare senza.
                  </p>
                </div>

                {formError && (
                  <div className="bg-destructive/10 text-destructive text-sm p-4 rounded-lg">
                    {formError}
                  </div>
                )}

                <Button
                  onClick={validateAndStartChat}
                  className="w-full h-12 text-base"
                  style={primaryColor ? { backgroundColor: primaryColor } : undefined}
                  disabled={chatState === 'checking'}
                >
                  {chatState === 'checking' ? (
                    <>
                      <span className="animate-spin mr-2">⏳</span>
                      Verifica in corso...
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-5 h-5 mr-2" />
                      Inizia Chat
                    </>
                  )}
                </Button>
              </div>
            </Card>

            {/* Info Section */}
            <div className="mt-8 text-center text-sm text-muted-foreground space-y-2">
              <p>💬 Chat con AI per risolvere problemi comuni</p>
              <p>📸 Puoi allegare foto del problema</p>
              <p>👤 Possibilità di parlare con un operatore</p>
            </div>
          </div>
        )}

        {/* Chat State - Full Screen */}
        {chatState === 'chat' && (
          <div className={cn(
            "mx-auto",
            isMobile ? "h-[calc(100vh-8rem)]" : "max-w-3xl"
          )}>
            <Card className={cn(
              "flex flex-col overflow-hidden",
              isMobile ? "h-full rounded-none -mx-4" : "h-[calc(100vh-12rem)] min-h-[500px]"
            )}>
              <CustomerAIChat
                messages={messages}
                isTyping={isTyping}
                customerContext={customerContext}
                onSendMessage={handleSendMessage}
                onEscalate={handleEscalate}
                primaryColor={primaryColor}
                companyId={companyId}
              />
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
