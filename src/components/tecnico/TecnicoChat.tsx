import { useState, useRef, useEffect } from "react";
import { ArrowLeft, Send, Paperclip, Camera, AlertTriangle, Image as ImageIcon, X, Loader2, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  useBackOfficeConversation, 
  useTecnicoMessages, 
  useSendTecnicoMessage,
  TecnicoMessage 
} from "@/hooks/useTecnicoChat";
import { TecnicoAssistanceRequest } from "./TecnicoAssistanceRequest";
import { TecnicoCustomerChats } from "./TecnicoCustomerChats";
import { CustomerAIChatView } from "@/components/chat/CustomerAIChatView";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface TecnicoChatProps {
  ticketId?: string;
  onBack?: () => void;
}

export function TecnicoChat({ ticketId, onBack }: TecnicoChatProps) {
  const [message, setMessage] = useState("");
  const [chatTab, setChatTab] = useState<'backoffice' | 'customers'>('backoffice');
  const [selectedCustomerConv, setSelectedCustomerConv] = useState<string | null>(null);
  const [showAssistanceDialog, setShowAssistanceDialog] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<{ file_name: string; file_url: string; file_type: string }[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const { conversation, isLoading: loadingConversation, createConversation } = useBackOfficeConversation();
  const { data: messages, isLoading: loadingMessages } = useTecnicoMessages(conversation?.id || null);
  const sendMessage = useSendTecnicoMessage();

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Create conversation if it doesn't exist (once only)
  const hasAttemptedCreate = useRef(false);

  useEffect(() => {
    if (
      !loadingConversation &&
      !conversation &&
      !hasAttemptedCreate.current &&
      !createConversation.isPending
    ) {
      hasAttemptedCreate.current = true;
      createConversation.mutate(undefined, {
        onError: () => {
          // Allow retry on next mount
          hasAttemptedCreate.current = false;
          toast({
            title: "Errore",
            description: "Impossibile inizializzare la chat assistenza. Riprova.",
            variant: "destructive",
          });
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingConversation, conversation]);

  const handleSend = async () => {
    if ((!message.trim() && pendingAttachments.length === 0) || !conversation?.id) return;

    try {
      await sendMessage.mutateAsync({
        conversationId: conversation.id,
        content: message.trim() || (pendingAttachments.length > 0 ? "📎 Allegato" : ""),
        attachments: pendingAttachments.length > 0 ? pendingAttachments : undefined,
      });
      setMessage("");
      setPendingAttachments([]);
    } catch (error) {
      toast({
        title: "Errore",
        description: "Impossibile inviare il messaggio",
        variant: "destructive",
      });
    }
  };

  const handleFileUpload = async (files: FileList | null, fromCamera = false) => {
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const uploadedFiles: { file_name: string; file_url: string; file_type: string }[] = [];

      for (const file of Array.from(files)) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `chat-attachments/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('chat-attachments')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('chat-attachments')
          .getPublicUrl(filePath);

        uploadedFiles.push({
          file_name: file.name,
          file_url: publicUrl,
          file_type: file.type,
        });
      }

      setPendingAttachments(prev => [...prev, ...uploadedFiles]);
    } catch (error) {
      toast({
        title: "Errore upload",
        description: "Impossibile caricare il file",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = (index: number) => {
    setPendingAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (loadingConversation) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // If viewing a customer conversation
  if (selectedCustomerConv) {
    return (
      <CustomerAIChatView
        conversationId={selectedCustomerConv}
        onBack={() => setSelectedCustomerConv(null)}
      />
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-180px)]">
      <Tabs value={chatTab} onValueChange={(v) => setChatTab(v as any)} className="flex flex-col h-full">
        <TabsList className="mx-4 mt-2 grid grid-cols-2">
          <TabsTrigger value="backoffice">Back-Office</TabsTrigger>
          <TabsTrigger value="customers" className="flex items-center gap-1">
            <Bot className="h-3.5 w-3.5" />
            Clienti
          </TabsTrigger>
        </TabsList>

        <TabsContent value="backoffice" className="flex-1 flex flex-col mt-0 overflow-hidden">
          <div className="flex items-center gap-3 p-4 border-b bg-background">
            {onBack && (
              <Button variant="ghost" size="icon" onClick={onBack}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
            )}
            <div className="flex-1">
              <h2 className="font-semibold">Chat Back-Office</h2>
              <p className="text-xs text-muted-foreground">Supporto tecnico interno</p>
            </div>
          </div>

          <div className="p-2 border-b bg-muted/30">
            <Button
              variant="outline"
              className="w-full border-destructive/30 text-destructive hover:bg-destructive/5"
              onClick={() => setShowAssistanceDialog(true)}
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Richiedi Assistenza Urgente
            </Button>
          </div>

          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            {loadingMessages ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : messages?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>Nessun messaggio</p>
                <p className="text-sm">Inizia una conversazione con il back-office</p>
              </div>
            ) : (
              <div className="space-y-4">
                {messages?.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}
              </div>
            )}
          </ScrollArea>

          {pendingAttachments.length > 0 && (
            <div className="px-4 py-2 border-t bg-muted/30">
              <div className="flex gap-2 flex-wrap">
                {pendingAttachments.map((att, index) => (
                  <div key={index} className="flex items-center gap-1 bg-background rounded-full px-3 py-1 text-sm">
                    <ImageIcon className="h-3 w-3" />
                    <span className="truncate max-w-[100px]">{att.file_name}</span>
                    <button onClick={() => removeAttachment(index)}>
                      <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-4 border-t bg-background">
            <div className="flex gap-2">
              <input type="file" ref={fileInputRef} className="hidden" multiple accept="image/*,application/pdf,.doc,.docx" onChange={(e) => handleFileUpload(e.target.files)} />
              <input type="file" ref={cameraInputRef} className="hidden" accept="image/*" capture="environment" onChange={(e) => handleFileUpload(e.target.files, true)} />
              <Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                <Paperclip className="h-5 w-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => cameraInputRef.current?.click()} disabled={uploading}>
                <Camera className="h-5 w-5" />
              </Button>
              <Input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Scrivi un messaggio..."
                className="flex-1"
                disabled={uploading || sendMessage.isPending}
              />
              <Button
                onClick={handleSend}
                disabled={(!message.trim() && pendingAttachments.length === 0) || uploading || sendMessage.isPending}
                size="icon"
              >
                {sendMessage.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="customers" className="flex-1 mt-0">
          <div className="p-4">
            <h3 className="font-semibold mb-3">Chat Clienti Assegnate</h3>
            <TecnicoCustomerChats onSelectConversation={setSelectedCustomerConv} />
          </div>
        </TabsContent>
      </Tabs>

      <TecnicoAssistanceRequest
        open={showAssistanceDialog}
        onOpenChange={setShowAssistanceDialog}
        conversationId={conversation?.id}
        ticketId={ticketId}
      />
    </div>
  );
}

function MessageBubble({ message }: { message: TecnicoMessage }) {
  const isSystem = message.message_type === "system";

  return (
    <div className={cn("flex", message.is_me ? "justify-end" : "justify-start")}>
      <Card
        className={cn(
          "max-w-[85%] p-3",
          message.is_me
            ? "bg-primary text-primary-foreground"
            : isSystem
            ? "bg-orange-100 dark:bg-orange-950 border-orange-300"
            : "bg-muted"
        )}
      >
        {!message.is_me && (
          <p className={cn("text-xs font-medium mb-1", isSystem ? "text-orange-600" : "text-muted-foreground")}>
            {message.sender_name}
          </p>
        )}
        
        <p className="text-sm whitespace-pre-wrap">{message.content}</p>

        {/* Attachments */}
        {message.attachments && message.attachments.length > 0 && (
          <div className="mt-2 space-y-1">
            {message.attachments.map((att) => (
              <a
                key={att.id}
                href={att.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex items-center gap-2 text-xs underline",
                  message.is_me ? "text-primary-foreground/80" : "text-primary"
                )}
              >
                {att.file_type?.startsWith("image/") ? (
                  <img
                    src={att.file_url}
                    alt={att.file_name}
                    className="max-w-[200px] max-h-[150px] rounded object-cover"
                  />
                ) : (
                  <>
                    <Paperclip className="h-3 w-3" />
                    {att.file_name}
                  </>
                )}
              </a>
            ))}
          </div>
        )}

        <p className={cn("text-xs mt-1", message.is_me ? "text-primary-foreground/70" : "text-muted-foreground")}>
          {format(new Date(message.created_at), "HH:mm", { locale: it })}
        </p>
      </Card>
    </div>
  );
}
