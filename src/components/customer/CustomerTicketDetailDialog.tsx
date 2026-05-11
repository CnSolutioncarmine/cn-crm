import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { 
  Loader2, 
  Send, 
  Paperclip, 
  CheckCircle, 
  Clock, 
  AlertCircle,
  FileText,
  Image as ImageIcon,
  X,
  Download
} from 'lucide-react';

interface Ticket {
  id: string;
  ticket_number: string;
  subject: string;
  description: string | null;
  status: string;
  priority: string;
  created_at: string;
  machines?: {
    brand: string;
    model: string;
  } | null;
}

interface Reply {
  id: string;
  content: string;
  is_from_customer: boolean;
  sender_name: string | null;
  created_at: string;
}

interface Attachment {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string | null;
  created_at: string;
  uploaded_by_customer: boolean;
}

interface CustomerTicketDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: Ticket | null;
  onTicketUpdated: () => void;
}

export function CustomerTicketDetailDialog({
  open,
  onOpenChange,
  ticket,
  onTicketUpdated,
}: CustomerTicketDetailDialogProps) {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [newReply, setNewReply] = useState('');
  const [loading, setLoading] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [resolvingTicket, setResolvingTicket] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && ticket) {
      loadRepliesAndAttachments();
    }
  }, [open, ticket]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [replies]);

  const loadRepliesAndAttachments = async () => {
    if (!ticket) return;
    setLoading(true);

    try {
      const [repliesRes, attachmentsRes] = await Promise.all([
        supabase
          .from('ticket_replies')
          .select('*')
          .eq('ticket_id', ticket.id)
          .order('created_at', { ascending: true }),
        supabase
          .from('ticket_attachments')
          .select('*')
          .eq('ticket_id', ticket.id)
          .order('created_at', { ascending: false })
      ]);

      if (repliesRes.data) setReplies(repliesRes.data);
      if (attachmentsRes.data) setAttachments(attachmentsRes.data);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const sendReply = async () => {
    if (!newReply.trim() || !ticket) return;

    setSendingReply(true);
    try {
      const { error } = await supabase.from('ticket_replies').insert([{
        ticket_id: ticket.id,
        content: newReply.trim(),
        is_from_customer: true,
        sender_name: 'Cliente',
      }]);

      if (error) throw error;

      setNewReply('');
      await loadRepliesAndAttachments();
      toast.success('Risposta inviata');
    } catch (error: any) {
      console.error('Error sending reply:', error);
      toast.error('Errore nell\'invio della risposta');
    } finally {
      setSendingReply(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !ticket) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Il file non può superare 10MB');
      return;
    }

    setUploadingFile(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${ticket.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('ticket-attachments')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('ticket-attachments')
        .getPublicUrl(fileName);

      const { error: dbError } = await supabase.from('ticket_attachments').insert([{
        ticket_id: ticket.id,
        file_name: file.name,
        file_url: urlData.publicUrl,
        file_type: file.type,
        file_size: file.size,
        uploaded_by_customer: true,
      }]);

      if (dbError) throw dbError;

      await loadRepliesAndAttachments();
      toast.success('Allegato caricato');
    } catch (error: any) {
      console.error('Error uploading file:', error);
      toast.error('Errore nel caricamento del file');
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const resolveTicket = async () => {
    if (!ticket) return;

    setResolvingTicket(true);
    try {
      const { error } = await supabase
        .from('tickets')
        .update({ 
          status: 'risolto' as const, 
          resolved_at: new Date().toISOString() 
        })
        .eq('id', ticket.id);

      if (error) throw error;

      toast.success('Ticket segnato come risolto');
      onTicketUpdated();
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error resolving ticket:', error);
      toast.error('Errore nella chiusura del ticket');
    } finally {
      setResolvingTicket(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ReactNode }> = {
      aperto: { label: 'Aperto', variant: 'destructive', icon: <AlertCircle className="h-3 w-3" /> },
      assegnato: { label: 'Assegnato', variant: 'secondary', icon: <Clock className="h-3 w-3" /> },
      in_lavorazione: { label: 'In Lavorazione', variant: 'secondary', icon: <Clock className="h-3 w-3" /> },
      in_attesa_ricambi: { label: 'In Attesa Ricambi', variant: 'outline', icon: <Clock className="h-3 w-3" /> },
      risolto: { label: 'Risolto', variant: 'default', icon: <CheckCircle className="h-3 w-3" /> },
      chiuso: { label: 'Chiuso', variant: 'outline', icon: <CheckCircle className="h-3 w-3" /> },
    };
    const c = config[status] || { label: status, variant: 'outline' as const, icon: null };
    return (
      <Badge variant={c.variant} className="gap-1">
        {c.icon}
        {c.label}
      </Badge>
    );
  };

  const getPriorityBadge = (priority: string) => {
    const config: Record<string, { label: string; className: string }> = {
      bassa: { label: 'Bassa', className: 'bg-green-100 text-green-800' },
      normale: { label: 'Normale', className: 'bg-blue-100 text-blue-800' },
      alta: { label: 'Alta', className: 'bg-orange-100 text-orange-800' },
      fermo_macchina: { label: 'Fermo Macchina', className: 'bg-red-100 text-red-800' },
    };
    const c = config[priority] || { label: priority, className: '' };
    return <Badge className={c.className}>{c.label}</Badge>;
  };

  const getFileIcon = (fileType: string | null) => {
    if (fileType?.startsWith('image/')) return <ImageIcon className="h-4 w-4" />;
    return <FileText className="h-4 w-4" />;
  };

  const isTicketOpen = ticket?.status === 'aperto' || ticket?.status === 'assegnato' || ticket?.status === 'in_lavorazione' || ticket?.status === 'in_attesa_ricambi';

  if (!ticket) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl h-[85vh] flex flex-col z-[60]" onClick={(e) => e.stopPropagation()}>
        <DialogHeader className="shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="text-lg">{ticket.subject}</DialogTitle>
              <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                <span>{ticket.ticket_number}</span>
                {ticket.machines && (
                  <>
                    <span>•</span>
                    <span>{ticket.machines.brand} {ticket.machines.model}</span>
                  </>
                )}
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              {getPriorityBadge(ticket.priority)}
              {getStatusBadge(ticket.status)}
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 flex flex-col min-h-0">
          {/* Description */}
          {ticket.description && (
            <div className="p-3 bg-muted rounded-lg mb-3 shrink-0">
              <p className="text-sm whitespace-pre-wrap">{ticket.description}</p>
              <p className="text-xs text-muted-foreground mt-2">
                Creato il {format(new Date(ticket.created_at), 'dd MMM yyyy HH:mm', { locale: it })}
              </p>
            </div>
          )}

          {/* Attachments */}
          {attachments.length > 0 && (
            <div className="mb-3 shrink-0">
              <p className="text-xs font-medium text-muted-foreground mb-2">Allegati ({attachments.length})</p>
              <div className="flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <a
                    key={att.id}
                    href={att.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-lg text-sm hover:bg-muted/80 transition-colors"
                  >
                    {getFileIcon(att.file_type)}
                    <span className="max-w-[150px] truncate">{att.file_name}</span>
                    <Download className="h-3 w-3 opacity-50" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <Separator className="shrink-0" />

          {/* Replies */}
          <div className="flex-1 min-h-0 py-3">
            <p className="text-xs font-medium text-muted-foreground mb-2">Conversazione</p>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : (
              <ScrollArea className="h-full" ref={scrollRef}>
                <div className="space-y-3 pr-4">
                  {replies.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Nessun messaggio. Scrivi per iniziare la conversazione.
                    </p>
                  ) : (
                    replies.map((reply) => (
                      <div
                        key={reply.id}
                        className={`p-3 rounded-lg ${
                          reply.is_from_customer
                            ? 'bg-primary/10 ml-8'
                            : 'bg-muted mr-8'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium">
                            {reply.is_from_customer ? 'Tu' : reply.sender_name || 'Supporto'}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(reply.created_at), 'dd/MM HH:mm')}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{reply.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            )}
          </div>

          {/* Actions */}
          {isTicketOpen && (
            <div className="shrink-0 pt-3 border-t space-y-3">
              {/* Reply input */}
              <div className="flex gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={handleFileUpload}
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingFile}
                >
                  {uploadingFile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                </Button>
                <Textarea
                  value={newReply}
                  onChange={(e) => setNewReply(e.target.value)}
                  placeholder="Scrivi una risposta..."
                  className="flex-1 min-h-[60px] max-h-[120px]"
                />
                <Button
                  onClick={sendReply}
                  disabled={!newReply.trim() || sendingReply}
                >
                  {sendingReply ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>

              {/* Resolve button */}
              <Button
                variant="outline"
                className="w-full"
                onClick={resolveTicket}
                disabled={resolvingTicket}
              >
                {resolvingTicket ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
                Segna come Risolto
              </Button>
            </div>
          )}

          {!isTicketOpen && (
            <div className="shrink-0 pt-3 border-t">
              <div className="flex items-center justify-center gap-2 py-3 text-sm text-muted-foreground">
                <CheckCircle className="h-4 w-4" />
                Questo ticket è stato chiuso
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
