import React, { useState } from 'react';
import { Monitor, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { RemoteAssistanceViewer } from './RemoteAssistanceViewer';
import { RustDeskDialog } from './RustDeskDialog';

interface RemoteAssistanceButtonProps {
  conversationId: string;
  disabled?: boolean;
}

export function RemoteAssistanceButton({ conversationId, disabled }: RemoteAssistanceButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionCode, setSessionCode] = useState<string | null>(null);
  const [mode, setMode] = useState<'select' | 'guided' | 'rustdesk'>('select');
  const { toast } = useToast();

  const generateSessionCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const startGuidedSession = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non autenticato');

      // Get the employee's company_id
      const { data: employee } = await supabase
        .from('employees')
        .select('company_id')
        .eq('user_id', user.id)
        .single();

      if (!employee?.company_id) throw new Error('Company non trovata');

      const code = generateSessionCode();

      const { error, data: created } = await supabase
        .from('remote_assistance_sessions')
        .insert({
          conversation_id: conversationId,
          operator_id: user.id,
          session_code: code,
          status: 'pending',
          mode: 'guided',
          company_id: employee.company_id,
        })
        .select('id')
        .single();

      if (error) throw error;

      // Send instructions to customer (DB + broadcast fallback)
      const customerMessage = {
        conversation_id: conversationId,
        role: 'assistant' as const,
        sender_name: 'Operatore',
        // IMPORTANT: PublicChatWidget treats messages with sent_by_user_id as operator messages
        // and will display them reliably.
        sent_by_user_id: user.id,
        content: `🖥️ **Assistenza Remota (Guidata)**\n\nPer iniziare la sessione, clicca qui: [Avvia assistenza](action:remote_assist:${code})\n\n*Se non vedi il pulsante, aggiorna la pagina o attendi qualche secondo.*`,
      };

      // Persist message (works for logged-in customers / when RLS allows)
      await supabase.from('customer_ai_messages').insert(customerMessage);

      // Broadcast message (works even when DB realtime is blocked)
      const broadcastChannel = supabase.channel(`customer-chat-${conversationId}`);
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Realtime subscribe timeout')), 5000);
        broadcastChannel.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            clearTimeout(t);
            resolve();
          }
          if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
            clearTimeout(t);
            reject(new Error(`Realtime subscribe failed: ${status}`));
          }
        });
      });

      await broadcastChannel.send({
        type: 'broadcast',
        event: 'operator_message',
        payload: {
          id: `remote-assist-${created?.id || code}`,
          content: customerMessage.content,
          created_at: new Date().toISOString(),
          attachments: [],
        },
      });

      // Clean up channel (best-effort)
      supabase.removeChannel(broadcastChannel);

      setSessionCode(code);
      setMode('guided');

      toast({
        title: 'Sessione creata',
        description: `Codice sessione: ${code}`,
      });
    } catch (error) {
      console.error('Error creating session:', error);
      toast({
        title: 'Errore',
        description: 'Impossibile creare la sessione',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const startRustDeskSession = () => {
    setMode('rustdesk');
  };

  const handleClose = () => {
    setIsOpen(false);
    setMode('select');
    setSessionCode(null);
  };

  const handleEnd = async () => {
    if (sessionCode) {
      await supabase
        .from('remote_assistance_sessions')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('session_code', sessionCode);
    }
    handleClose();
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        disabled={disabled}
        className="gap-2"
      >
        <Monitor className="h-4 w-4" />
        Assistenza Remota
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          {mode === 'select' && (
            <>
              <DialogHeader>
                <DialogTitle>Assistenza Remota</DialogTitle>
                <DialogDescription>
                  Scegli il tipo di assistenza da fornire al cliente
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-4 py-4">
                {/* Guided Assistance */}
                <button
                  onClick={startGuidedSession}
                  disabled={isLoading}
                  className="flex flex-col items-center p-6 border-2 rounded-xl hover:border-primary hover:bg-primary/5 transition-all text-left"
                >
                  <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center mb-4">
                    <Monitor className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <h3 className="font-semibold mb-2">Assistenza Guidata</h3>
                  <p className="text-sm text-muted-foreground text-center">
                    Vedi lo schermo del cliente e guidalo con puntatore e annotazioni.
                    <span className="block mt-1 text-xs">Nessun software richiesto</span>
                  </p>
                  {isLoading && <Loader2 className="h-4 w-4 animate-spin mt-2" />}
                </button>

                {/* RustDesk Full Control */}
                <button
                  onClick={startRustDeskSession}
                  disabled={isLoading}
                  className="flex flex-col items-center p-6 border-2 rounded-xl hover:border-primary hover:bg-primary/5 transition-all text-left"
                >
                  <div className="w-12 h-12 rounded-full bg-orange-100 dark:bg-orange-950 flex items-center justify-center mb-4">
                    <svg className="h-6 w-6 text-orange-600 dark:text-orange-400" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                    </svg>
                  </div>
                  <h3 className="font-semibold mb-2">Controllo Completo</h3>
                  <p className="text-sm text-muted-foreground text-center">
                    Controlla mouse e tastiera del cliente tramite RustDesk.
                    <span className="block mt-1 text-xs">Richiede download software</span>
                  </p>
                </button>
              </div>
            </>
          )}

          {mode === 'guided' && sessionCode && (
            <RemoteAssistanceViewer sessionCode={sessionCode} onEnd={handleEnd} />
          )}

          {mode === 'rustdesk' && (
            <RustDeskDialog conversationId={conversationId} onClose={handleClose} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
