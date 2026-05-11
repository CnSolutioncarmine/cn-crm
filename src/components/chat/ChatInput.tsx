import React, { useState, useRef, KeyboardEvent, useEffect } from 'react';
import { useSendMessage, Message } from '@/hooks/useChat';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { 
  Send, 
  Paperclip, 
  Smile, 
  X,
  Mic,
  Image as ImageIcon,
  FileText
} from 'lucide-react';
import { VoiceRecorder } from './VoiceRecorder';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { EmojiPicker } from './EmojiPicker';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';

interface ChatInputProps {
  conversationId: string;
  replyTo?: Message | null;
  onCancelReply?: () => void;
  onTypingChange?: (isTyping: boolean) => void;
}

export function ChatInput({ conversationId, replyTo, onCancelReply, onTypingChange }: ChatInputProps) {
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();
  const { startTyping, stopTyping } = useTypingIndicator(conversationId);

  const sendMessage = useSendMessage();

  // Handle typing indicator
  const handleContentChange = (value: string) => {
    setContent(value);
    if (value.length > 0) {
      startTyping();
    } else {
      stopTyping();
    }
  };

  // Stop typing when component unmounts or message is sent
  useEffect(() => {
    return () => {
      stopTyping();
    };
  }, [stopTyping]);

  const handleEmojiSelect = (emoji: string) => {
    setContent((prev) => prev + emoji);
    setShowEmojiPicker(false);
    textareaRef.current?.focus();
  };

  const handleSubmit = async () => {
    if (!content.trim() && attachments.length === 0) return;

    try {
      setIsUploading(true);

      // Upload attachments first
      const uploadedAttachments = [];
      for (const file of attachments) {
        const filePath = `chat/${conversationId}/${Date.now()}-${file.name}`;
        const { data, error } = await supabase.storage
          .from('chat-attachments')
          .upload(filePath, file);

        if (error) {
          console.error('Upload error:', error);
          continue;
        }

        const { data: urlData } = supabase.storage
          .from('chat-attachments')
          .getPublicUrl(filePath);

        uploadedAttachments.push({
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
          fileUrl: urlData.publicUrl,
        });
      }

      await sendMessage.mutateAsync({
        conversationId,
        content: content.trim(),
        messageType: attachments.length > 0 && !content.trim() 
          ? (attachments[0].type.startsWith('image/') ? 'image' : 'file')
          : 'text',
        replyToId: replyTo?.id,
        attachments: uploadedAttachments,
      });

      setContent('');
      setAttachments([]);
      stopTyping();
      onCancelReply?.();
      textareaRef.current?.focus();
    } catch (error) {
      toast({
        title: "Errore",
        description: "Impossibile inviare il messaggio",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setAttachments(prev => [...prev, ...files].slice(0, 5)); // Max 5 files
    }
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return ImageIcon;
    return FileText;
  };

  const handleVoiceSend = async (audioBlob: Blob, duration: number) => {
    try {
      setIsUploading(true);
      const fileName = `voice-${Date.now()}.webm`;
      const filePath = `chat/${conversationId}/${fileName}`;
      
      const { error: uploadError } = await supabase.storage
        .from('chat-attachments')
        .upload(filePath, audioBlob, { contentType: 'audio/webm' });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('chat-attachments')
        .getPublicUrl(filePath);

      await sendMessage.mutateAsync({
        conversationId,
        content: `🎤 Messaggio vocale (${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')})`,
        messageType: 'voice',
        replyToId: replyTo?.id,
        attachments: [{
          fileName,
          fileType: 'audio/webm',
          fileSize: audioBlob.size,
          fileUrl: urlData.publicUrl,
        }],
      });

      setIsRecordingVoice(false);
      onCancelReply?.();
    } catch (error) {
      toast({
        title: "Errore",
        description: "Impossibile inviare il messaggio vocale",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="border-t p-2 sm:p-4 bg-background flex-shrink-0 pb-[env(safe-area-inset-bottom,8px)]">
      {/* Reply Preview */}
      {replyTo && (
        <div className="flex items-center gap-2 mb-2 p-2 bg-muted rounded-lg">
          <div className="flex-1 border-l-2 border-primary pl-2 min-w-0">
            <p className="text-xs font-medium">Rispondendo a</p>
            <p className="text-sm text-muted-foreground truncate">{replyTo.content}</p>
          </div>
          <Button variant="ghost" size="icon" className="h-6 w-6 flex-shrink-0" onClick={onCancelReply}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Attachments Preview */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {attachments.map((file, index) => {
            const Icon = getFileIcon(file.type);
            return (
              <div
                key={index}
                className="flex items-center gap-2 bg-muted rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 max-w-[200px]"
              >
                <Icon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-xs sm:text-sm truncate">{file.name}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 flex-shrink-0"
                  onClick={() => removeAttachment(index)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Input Area */}
      {isRecordingVoice ? (
        <VoiceRecorder
          onSend={handleVoiceSend}
          onCancel={() => setIsRecordingVoice(false)}
          isUploading={isUploading}
        />
      ) : (
        <div className="flex items-end gap-1 sm:gap-2">
          {/* Attachment Button */}
          <Button
            variant="ghost"
            size="icon"
            className="flex-shrink-0 h-9 w-9 sm:h-10 sm:w-10"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
          >
            <Paperclip className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFileSelect}
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          />

          {/* Text Input */}
          <Textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={stopTyping}
            placeholder="Scrivi un messaggio..."
            className="min-h-[40px] sm:min-h-[44px] max-h-28 sm:max-h-32 resize-none flex-1 text-sm sm:text-base py-2"
            rows={1}
            disabled={isUploading}
          />

          {/* Emoji Button - hidden on small screens */}
          <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="flex-shrink-0 h-9 w-9 sm:h-10 sm:w-10 hidden sm:flex"
                disabled={isUploading}
              >
                <Smile className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end" side="top">
              <EmojiPicker onSelect={handleEmojiSelect} />
            </PopoverContent>
          </Popover>

          {/* Mic / Send Button */}
          {content.trim() || attachments.length > 0 ? (
            <Button
              size="icon"
              className="flex-shrink-0 h-9 w-9 sm:h-10 sm:w-10"
              onClick={handleSubmit}
              disabled={isUploading || sendMessage.isPending}
            >
              <Send className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="flex-shrink-0 h-9 w-9 sm:h-10 sm:w-10"
              onClick={() => setIsRecordingVoice(true)}
              disabled={isUploading}
            >
              <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
