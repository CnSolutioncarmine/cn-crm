import React, { useState } from 'react';
import { Copy, ExternalLink, CheckCircle2, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface RustDeskDialogProps {
  conversationId: string;
  onClose: () => void;
}

const RUSTDESK_DOWNLOADS = {
  windows: 'https://github.com/rustdesk/rustdesk/releases/latest/download/rustdesk-1.3.7-x86_64.exe',
  mac: 'https://github.com/rustdesk/rustdesk/releases/latest/download/rustdesk-1.3.7-x86_64.dmg',
  linux: 'https://github.com/rustdesk/rustdesk/releases/latest/download/rustdesk-1.3.7-x86_64.deb',
  android: 'https://play.google.com/store/apps/details?id=com.carriez.flutter_hbb',
  ios: 'https://apps.apple.com/app/rustdesk-remote-desktop/id1581225015',
};

export function RustDeskDialog({ conversationId, onClose }: RustDeskDialogProps) {
  const [sessionId, setSessionId] = useState('');
  const [isSendingInstructions, setIsSendingInstructions] = useState(false);
  const [instructionsSent, setInstructionsSent] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const { toast } = useToast();

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: 'Copiato',
      description: 'ID copiato negli appunti',
    });
  };

  const sendInstructionsToCustomer = async () => {
    setIsSendingInstructions(true);
    try {
      // Send a message to the customer conversation with download instructions
      const { error } = await supabase
        .from('customer_ai_messages')
        .insert({
          conversation_id: conversationId,
          role: 'assistant',
          content: `🖥️ **Assistenza Remota con Controllo Completo**

Per permettermi di aiutarti direttamente sul tuo computer, segui questi passaggi:

1. **Scarica RustDesk** (gratuito e sicuro):
   - 🪟 Windows: [Scarica qui](${RUSTDESK_DOWNLOADS.windows})
   - 🍎 Mac: [Scarica qui](${RUSTDESK_DOWNLOADS.mac})
   - 📱 Android: [Google Play](${RUSTDESK_DOWNLOADS.android})

2. **Installa e apri** l'applicazione

3. **Comunicami il tuo ID** che vedi nella schermata principale (es: 847-293-156)

Una volta che avrò il tuo ID, potrò connettermi al tuo computer per risolvere il problema direttamente.

⚠️ *Potrai terminare la sessione in qualsiasi momento chiudendo RustDesk*`,
          sender_name: 'Operatore',
        });

      if (error) throw error;

      setInstructionsSent(true);
      toast({
        title: 'Istruzioni inviate',
        description: 'Il cliente riceverà le istruzioni per scaricare RustDesk',
      });
    } catch (error) {
      console.error('Error sending instructions:', error);
      toast({
        title: 'Errore',
        description: 'Impossibile inviare le istruzioni',
        variant: 'destructive',
      });
    } finally {
      setIsSendingInstructions(false);
    }
  };

  const connectToCustomer = () => {
    if (!sessionId.trim()) {
      toast({
        title: 'ID mancante',
        description: 'Inserisci l\'ID RustDesk del cliente',
        variant: 'destructive',
      });
      return;
    }

    setIsConnecting(true);
    
    // Open RustDesk with the customer's ID
    // RustDesk supports rustdesk:// protocol for direct connection
    const rustdeskUri = `rustdesk://connection/new/${sessionId.replace(/[^0-9]/g, '')}`;
    window.open(rustdeskUri, '_blank');

    toast({
      title: 'Connessione in corso',
      description: 'RustDesk si sta aprendo...',
    });

    setTimeout(() => {
      setIsConnecting(false);
    }, 2000);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <svg className="h-5 w-5 text-orange-600" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
          </svg>
          Controllo Remoto con RustDesk
        </DialogTitle>
        <DialogDescription>
          Connettiti al computer del cliente per il controllo completo
        </DialogDescription>
      </DialogHeader>

      <Tabs defaultValue="connect" className="mt-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="connect">Connetti</TabsTrigger>
          <TabsTrigger value="setup">Setup</TabsTrigger>
        </TabsList>

        <TabsContent value="connect" className="space-y-4 py-4">
          {/* Step 1: Send instructions */}
          <div className="p-4 bg-muted/50 rounded-lg space-y-3">
            <div className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${instructionsSent ? 'bg-green-500 text-white' : 'bg-primary text-primary-foreground'}`}>
                {instructionsSent ? <CheckCircle2 className="h-4 w-4" /> : '1'}
              </div>
              <h4 className="font-medium">Invia istruzioni al cliente</h4>
            </div>
            <p className="text-sm text-muted-foreground ml-8">
              Il cliente riceverà le istruzioni per scaricare e aprire RustDesk
            </p>
            <div className="ml-8">
              <Button
                onClick={sendInstructionsToCustomer}
                disabled={isSendingInstructions || instructionsSent}
                className="gap-2"
              >
                {isSendingInstructions ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : instructionsSent ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {instructionsSent ? 'Istruzioni inviate' : 'Invia istruzioni'}
              </Button>
            </div>
          </div>

          {/* Step 2: Enter customer ID */}
          <div className="p-4 bg-muted/50 rounded-lg space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                2
              </div>
              <h4 className="font-medium">Inserisci ID del cliente</h4>
            </div>
            <p className="text-sm text-muted-foreground ml-8">
              Il cliente ti comunicherà il suo ID RustDesk (visibile nella schermata principale)
            </p>
            <div className="ml-8 flex gap-2">
              <Input
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                placeholder="Es: 847-293-156"
                className="flex-1 font-mono"
              />
              <Button
                onClick={connectToCustomer}
                disabled={!sessionId.trim() || isConnecting}
                className="gap-2"
              >
                {isConnecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                Connetti
              </Button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            Assicurati di avere RustDesk installato sul tuo computer per connetterti
          </p>
        </TabsContent>

        <TabsContent value="setup" className="space-y-4 py-4">
          <div className="space-y-4">
            <div>
              <h4 className="font-medium mb-2">Scarica RustDesk (Operatore)</h4>
              <p className="text-sm text-muted-foreground mb-3">
                Scarica e installa RustDesk sul tuo computer per poter controllare i dispositivi dei clienti
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href={RUSTDESK_DOWNLOADS.windows} target="_blank" rel="noopener noreferrer">
                    🪟 Windows
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a href={RUSTDESK_DOWNLOADS.mac} target="_blank" rel="noopener noreferrer">
                    🍎 Mac
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a href={RUSTDESK_DOWNLOADS.linux} target="_blank" rel="noopener noreferrer">
                    🐧 Linux
                  </a>
                </Button>
              </div>
            </div>

            <div className="border-t pt-4">
              <h4 className="font-medium mb-2">Come funziona</h4>
              <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
                <li>Clicca "Invia istruzioni" per informare il cliente</li>
                <li>Il cliente scarica e apre RustDesk</li>
                <li>Il cliente ti comunica il suo ID (9 cifre)</li>
                <li>Inserisci l'ID e clicca "Connetti"</li>
                <li>RustDesk si apre e puoi controllare il suo PC</li>
              </ol>
            </div>

            <div className="border-t pt-4">
              <h4 className="font-medium mb-2">Server personalizzato (opzionale)</h4>
              <p className="text-sm text-muted-foreground mb-2">
                Per maggiore privacy, puoi configurare un server RustDesk privato
              </p>
              <Button variant="outline" size="sm" asChild>
                <a href="https://rustdesk.com/docs/en/self-host/" target="_blank" rel="noopener noreferrer">
                  Guida Self-Host <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end gap-2 pt-4 border-t">
        <Button variant="outline" onClick={onClose}>
          Chiudi
        </Button>
      </div>
    </>
  );
}
