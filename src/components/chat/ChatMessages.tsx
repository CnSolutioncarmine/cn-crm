import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMessages, Message } from '@/hooks/useChat';
import { useAuthContext } from '@/contexts/AuthContext';
import { useEmployees } from '@/hooks/useEmployees';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  MoreVertical, 
  Reply, 
  Pin, 
  Trash2,
  FileText,
  Image as ImageIcon,
  Download,
  Mic,
  Video,
  Phone
} from 'lucide-react';
import { AudioPlayer } from './AudioPlayer';
import { JitsiMeetRoom } from '@/components/video/JitsiMeetRoom';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { TypingIndicator } from './TypingIndicator';

interface ChatMessagesProps {
  conversationId: string;
  onReply?: (message: Message) => void;
  typingUsers?: { userId: string; name: string }[];
}

export function ChatMessages({ conversationId, onReply, typingUsers = [] }: ChatMessagesProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { user, employee: currentEmployee } = useAuthContext();
  const [activeCallRoomId, setActiveCallRoomId] = useState<string | null>(null);
  const handleCloseCallOverlay = useCallback(() => setActiveCallRoomId(null), []);
  const { data: messages, isLoading } = useMessages(conversationId);
  const { data: employees } = useEmployees();

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typingUsers]);

  const getSender = (senderId: string | null) => {
    if (!senderId) return null;
    return employees?.find(e => e.user_id === senderId);
  };

  const formatMessageDate = (date: Date) => {
    if (isToday(date)) return 'Oggi';
    if (isYesterday(date)) return 'Ieri';
    return format(date, 'dd MMMM yyyy', { locale: it });
  };

  const shouldShowDateDivider = (currentMsg: Message, prevMsg: Message | undefined) => {
    if (!prevMsg) return true;
    return !isSameDay(new Date(currentMsg.created_at), new Date(prevMsg.created_at));
  };

  const isOwnMessage = (senderId: string | null) => {
    return senderId === user?.id;
  };

  if (isLoading) {
    return (
      <div className="flex-1 p-3 sm:p-4 space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-3">
            <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-16 w-48 sm:w-64 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!messages || messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-4">
        <p className="text-sm sm:text-base">Nessun messaggio. Inizia la conversazione!</p>
        {typingUsers.length > 0 && (
          <TypingIndicator typingUsers={typingUsers} className="mt-4" />
        )}
      </div>
    );
  }

  return (
    <>
      {/* Jitsi overlay for joined call */}
      {activeCallRoomId && (
        <JitsiMeetRoom
          roomId={activeCallRoomId}
          displayName={currentEmployee ? `${currentEmployee.first_name} ${currentEmployee.last_name}` : user?.email?.split('@')[0] || 'Utente'}
          audioOnly={activeCallRoomId.includes('audio')}
          onClose={handleCloseCallOverlay}
        />
      )}
    <div 
      ref={scrollRef}
      className="flex-1 overflow-y-auto p-3 sm:p-4 touch-pan-y"
    >
      <div className="space-y-3 sm:space-y-4">
        {messages.map((message, index) => {
          const sender = getSender(message.sender_id);
          const isOwn = isOwnMessage(message.sender_id);
          const showDate = shouldShowDateDivider(message, messages[index - 1]);
          const hasContent = !!message.content?.trim();
          const hasAttachments = message.attachments && message.attachments.length > 0;

          // Skip rendering empty messages with no content and no attachments
          if (!hasContent && !hasAttachments && message.message_type !== 'voice') {
            return null;
          }

          return (
            <React.Fragment key={message.id}>
              {/* Date Divider */}
              {showDate && (
                <div className="flex items-center gap-3 sm:gap-4 py-2">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-[11px] sm:text-xs text-muted-foreground font-medium whitespace-nowrap">
                    {formatMessageDate(new Date(message.created_at))}
                  </span>
                  <div className="flex-1 h-px bg-border" />
                </div>
              )}

              {/* Message */}
              <div
                className={cn(
                  "flex items-start gap-1.5 sm:gap-2 group",
                  isOwn && "flex-row-reverse"
                )}
              >
                {/* Avatar */}
                {!isOwn && (
                  <Avatar className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0">
                    <AvatarFallback className="text-[10px] sm:text-xs">
                      {sender ? `${sender.first_name[0]}${sender.last_name[0]}` : '??'}
                    </AvatarFallback>
                  </Avatar>
                )}

                {/* Message Content */}
                <div className={cn("max-w-[80%] sm:max-w-[70%]", isOwn && "items-end")}>
                  {/* Sender Name */}
                  {!isOwn && (
                    <p className="text-[11px] sm:text-xs font-medium text-muted-foreground mb-0.5 sm:mb-1">
                      {sender ? `${sender.first_name} ${sender.last_name}` : 'Utente'}
                    </p>
                  )}

                  {/* Reply Reference */}
                  {message.reply_to && (
                    <div className="text-xs bg-muted/50 rounded px-2 py-1 mb-1 border-l-2 border-primary">
                      <p className="text-muted-foreground truncate">
                        {message.reply_to.content}
                      </p>
                    </div>
                  )}

                  {/* Message Bubble */}
                  <div
                    className={cn(
                      "rounded-2xl px-3 py-2 sm:px-4 relative",
                      isOwn
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "bg-muted rounded-bl-md"
                    )}
                  >
                    {/* Voice Message */}
                    {message.message_type === 'voice' && message.attachments?.[0] ? (
                      <AudioPlayer
                        src={message.attachments[0].file_url}
                        isOwn={isOwn}
                      />
                    ) : hasContent ? (() => {
                      const callMatch = message.content?.match(/\[VIDEOCALL:([^\]]+)\]/);
                      if (callMatch) {
                        const callRoomId = callMatch[1];
                        const textWithoutTag = message.content!.replace(/\[VIDEOCALL:[^\]]+\]/, '').trim();
                        const isAudio = callRoomId.includes('audio');
                        const CallIcon = isAudio ? Phone : Video;
                        return (
                          <div className="space-y-2">
                            {textWithoutTag && (
                              <p className="whitespace-pre-wrap break-words text-sm sm:text-base">{textWithoutTag}</p>
                            )}
                            <div className={cn(
                              "flex items-center gap-2 p-2 rounded-lg border",
                              isOwn ? "border-primary-foreground/20 bg-primary-foreground/10" : "border-primary/20 bg-primary/5"
                            )}>
                              <CallIcon className="h-4 w-4 flex-shrink-0" />
                              <span className="text-xs sm:text-sm flex-1">
                                {isAudio ? 'Chiamata audio' : 'Videochiamata'}
                              </span>
                              {!isOwn && (
                                <Button
                                  size="sm"
                                  variant={isOwn ? "secondary" : "default"}
                                  className="h-7 px-3 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveCallRoomId(callRoomId);
                                  }}
                                >
                                  Partecipa
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      }
                      return <p className="whitespace-pre-wrap break-words text-sm sm:text-base">{message.content}</p>;
                    })() : null}

                    {/* Attachments (skip for voice messages) */}
                    {message.message_type !== 'voice' && hasAttachments && (
                      <div className="mt-2 space-y-2">
                        {message.attachments!.map((att) => (
                          att.file_type?.startsWith('image/') ? (
                            <Dialog key={att.id}>
                              <DialogTrigger asChild>
                                <button className="block cursor-pointer group">
                                  <img
                                    src={att.file_url}
                                    alt={att.file_name}
                                    className="max-w-[200px] max-h-[200px] object-cover rounded-lg border border-border/50 group-hover:opacity-90 transition-opacity"
                                  />
                                </button>
                              </DialogTrigger>
                              <DialogContent className="max-w-[95vw] sm:max-w-4xl p-2 bg-background border border-border rounded-xl [&>button]:text-foreground [&>button]:bg-background [&>button]:rounded-full [&>button]:h-10 [&>button]:w-10 [&>button]:opacity-100 [&>button]:shadow-lg [&>button]:border [&>button]:border-border [&>button]:-right-2 [&>button]:-top-2 [&>button]:z-50 [&>button>svg]:h-5 [&>button>svg]:w-5">
                                <img
                                  src={att.file_url}
                                  alt={att.file_name}
                                  className="w-full h-auto rounded-lg mt-6"
                                />
                              </DialogContent>
                            </Dialog>
                          ) : (
                            <div
                              key={att.id}
                              className={cn(
                                "flex items-center gap-2 p-2 rounded",
                                isOwn ? "bg-primary-foreground/10" : "bg-background"
                              )}
                            >
                              <FileText className="h-4 w-4 flex-shrink-0" />
                              <span className="text-xs sm:text-sm truncate flex-1">{att.file_name}</span>
                              <a
                                href={att.file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 hover:bg-background/50 rounded flex-shrink-0"
                              >
                                <Download className="h-4 w-4" />
                              </a>
                            </div>
                          )
                        ))}
                      </div>
                    )}

                    {/* Pinned Badge */}
                    {message.is_pinned && (
                      <Pin className="absolute -top-1 -right-1 h-3 w-3 text-amber-500" />
                    )}
                  </div>

                  {/* Time & Status */}
                  <div className={cn(
                    "flex items-center gap-1 mt-0.5 sm:mt-1",
                    isOwn && "justify-end"
                  )}>
                    <span className="text-[10px] sm:text-xs text-muted-foreground">
                      {format(new Date(message.created_at), 'HH:mm')}
                    </span>
                    {message.is_edited && (
                      <span className="text-[10px] sm:text-xs text-muted-foreground">(modificato)</span>
                    )}
                  </div>
                </div>

                {/* Actions - visible on hover (desktop) or long-press */}
                <div className={cn(
                  "opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0",
                  isOwn && "order-first"
                )}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6">
                        <MoreVertical className="h-3 w-3 sm:h-4 sm:w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align={isOwn ? "end" : "start"}>
                      <DropdownMenuItem onClick={() => onReply?.(message)}>
                        <Reply className="h-4 w-4 mr-2" />
                        Rispondi
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Pin className="h-4 w-4 mr-2" />
                        {message.is_pinned ? 'Rimuovi pin' : 'Fissa'}
                      </DropdownMenuItem>
                      {isOwn && (
                        <DropdownMenuItem className="text-destructive">
                          <Trash2 className="h-4 w-4 mr-2" />
                          Elimina
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </React.Fragment>
          );
        })}
        
        {/* Typing Indicator */}
        {typingUsers.length > 0 && (
          <TypingIndicator typingUsers={typingUsers} />
        )}
      </div>
    </div>
    </>
  );
}
