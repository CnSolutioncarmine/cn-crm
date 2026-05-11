import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Image, Paperclip, Send, X, Loader2, FileText, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { VoiceRecordButton } from './VoiceRecordButton';
import { ManualImagesPicker } from './ManualImagesPicker';
import { CannedResponsesPicker } from './CannedResponsesPicker';
import { cn } from '@/lib/utils';

interface Attachment {
  id: string;
  url: string;
  type: 'image' | 'document' | 'audio';
  name: string;
  preview?: string;
}

interface OperatorChatInputProps {
  onSend: (content: string, attachments?: string[]) => Promise<void>;
  disabled?: boolean;
  placeholder?: string;
  machineId?: string | null;
  modelId?: string | null;
  initialValue?: string;
  onValueChange?: (value: string) => void;
}

export function OperatorChatInput({ 
  onSend, 
  disabled,
  placeholder = "Scrivi un messaggio al cliente...",
  machineId,
  modelId,
  initialValue,
  onValueChange,
}: OperatorChatInputProps) {
  const [input, setInputInternal] = useState(initialValue || '');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Sync internal state with external initialValue
  useEffect(() => {
    if (initialValue !== undefined && initialValue !== input) {
      setInputInternal(initialValue);
    }
  }, [initialValue]);

  const setInput = useCallback((value: string | ((prev: string) => string)) => {
    setInputInternal(prev => {
      const newValue = typeof value === 'function' ? value(prev) : value;
      onValueChange?.(newValue);
      return newValue;
    });
  }, [onValueChange]);

  const uploadFile = async (file: File): Promise<string | null> => {
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `operator/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('chat-attachments')
        .upload(fileName, file);

      if (uploadError) {
        console.error('Upload error:', uploadError);
        toast({
          title: 'Errore upload',
          description: 'Impossibile caricare il file',
          variant: 'destructive',
        });
        return null;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('chat-attachments')
        .getPublicUrl(fileName);

      return publicUrl;
    } catch (error) {
      console.error('Error uploading file:', error);
      return null;
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);

    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      
      const url = await uploadFile(file);
      if (url) {
        setAttachments(prev => [...prev, {
          id: `img-${Date.now()}-${Math.random()}`,
          url,
          type: 'image',
          name: file.name,
          preview: url,
        }]);
      }
    }

    setIsUploading(false);
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);

    for (const file of Array.from(files)) {
      const url = await uploadFile(file);
      if (url) {
        const isImage = file.type.startsWith('image/');
        const isAudio = file.type.startsWith('audio/');
        
        setAttachments(prev => [...prev, {
          id: `file-${Date.now()}-${Math.random()}`,
          url,
          type: isImage ? 'image' : isAudio ? 'audio' : 'document',
          name: file.name,
          preview: isImage ? url : undefined,
        }]);
      }
    }

    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleVoiceRecording = useCallback(async (audioBlob: Blob) => {
    setIsUploading(true);
    
    try {
      const fileName = `operator/voice-${Date.now()}.webm`;
      
      const { error: uploadError } = await supabase.storage
        .from('chat-attachments')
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
        .from('chat-attachments')
        .getPublicUrl(fileName);

      setAttachments(prev => [...prev, {
        id: `voice-${Date.now()}`,
        url: publicUrl,
        type: 'audio',
        name: 'Messaggio vocale',
      }]);
    } finally {
      setIsUploading(false);
    }
  }, [toast]);

  const handleManualImagesSelect = useCallback((images: { url: string; name: string }[]) => {
    const newAttachments = images.map(img => ({
      id: `manual-${Date.now()}-${Math.random()}`,
      url: img.url,
      type: 'image' as const,
      name: img.name,
      preview: img.url,
    }));
    setAttachments(prev => [...prev, ...newAttachments]);
  }, []);

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  const handleSend = async () => {
    if (!input.trim() && attachments.length === 0) return;
    
    setIsSending(true);
    try {
      await onSend(input.trim(), attachments.map(a => a.url));
      setInput('');
      setAttachments([]);
      textareaRef.current?.focus();
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isDisabled = disabled || isSending || isUploading;

  return (
    <div className="border-t p-3 bg-background flex-shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {/* Attachments preview */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {attachments.map((att) => (
            <div 
              key={att.id}
              className="relative group bg-muted rounded-lg p-1"
            >
              {att.type === 'image' && att.preview ? (
                <img 
                  src={att.preview} 
                  alt={att.name}
                  className="h-16 w-16 object-cover rounded"
                />
              ) : att.type === 'audio' ? (
                <div className="h-16 w-24 flex items-center justify-center bg-primary/10 rounded">
                  <Play className="h-6 w-6 text-primary" />
                  <span className="text-xs ml-1">Audio</span>
                </div>
              ) : (
                <div className="h-16 w-16 flex flex-col items-center justify-center bg-muted rounded">
                  <FileText className="h-6 w-6 text-muted-foreground" />
                  <span className="text-[10px] text-muted-foreground truncate w-14 text-center">
                    {att.name.split('.').pop()?.toUpperCase()}
                  </span>
                </div>
              )}
              <Button
                variant="destructive"
                size="icon"
                className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => removeAttachment(att.id)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}
          {isUploading && (
            <div className="h-16 w-16 flex items-center justify-center bg-muted rounded-lg">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      )}

      {/* Input row */}
      <div className="flex items-end gap-2">
        {/* Action buttons */}
        <div className="flex items-center gap-0.5">
          {/* Image button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            onClick={() => imageInputRef.current?.click()}
            disabled={isDisabled}
            title="Invia immagine"
          >
            <Image className="h-4 w-4" />
          </Button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleImageSelect}
          />

          {/* File/Document button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            onClick={() => fileInputRef.current?.click()}
            disabled={isDisabled}
            title="Invia documento"
          >
            <Paperclip className="h-4 w-4" />
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,audio/*"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />

          {/* Voice button */}
          <VoiceRecordButton
            onRecordingComplete={handleVoiceRecording}
            disabled={isDisabled}
            className="h-9 w-9"
          />

          {/* Manual Images Picker */}
          <ManualImagesPicker
            machineId={machineId}
            modelId={modelId}
            onSelectImages={handleManualImagesSelect}
            disabled={isDisabled}
          />

          {/* Canned Responses / Risposte Rapide */}
          <CannedResponsesPicker
            onSelect={(content) => setInput(prev => prev ? `${prev}\n${content}` : content)}
            disabled={isDisabled}
          />
        </div>

        {/* Text input */}
        <Textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-h-[44px] max-h-32 resize-none flex-1"
          rows={1}
          disabled={isDisabled}
        />

        {/* Send button */}
        <Button
          size="icon"
          onClick={handleSend}
          disabled={isDisabled || (!input.trim() && attachments.length === 0)}
        >
          {isSending ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Send className="h-5 w-5" />
          )}
        </Button>
      </div>
    </div>
  );
}
