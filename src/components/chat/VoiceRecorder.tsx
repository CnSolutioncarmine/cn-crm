import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Mic, Square, Trash2, Send, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VoiceRecorderProps {
  onSend: (audioBlob: Blob, duration: number) => void;
  onCancel: () => void;
  isUploading?: boolean;
}

export function VoiceRecorder({ onSend, onCancel, isUploading }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(true);
  const [duration, setDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const startRecording = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;

        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm';

        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;
        chunksRef.current = [];

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };

        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: mimeType });
          setAudioBlob(blob);
          setAudioUrl(URL.createObjectURL(blob));
        };

        recorder.start(100);
        timerRef.current = setInterval(() => {
          setDuration(prev => prev + 1);
        }, 1000);
      } catch (err) {
        console.error('Mic access denied:', err);
        onCancel();
      }
    };

    startRecording();

    return () => {
      cancelled = true;
      if (timerRef.current) clearInterval(timerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop();
    };
  }, [onCancel]);

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const handleSend = () => {
    if (audioBlob) {
      onSend(audioBlob, duration);
    }
  };

  return (
    <div className="flex items-center gap-2 w-full">
      {/* Cancel / Delete */}
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0 text-destructive"
        onClick={() => {
          if (isRecording) stopRecording();
          onCancel();
        }}
        disabled={isUploading}
      >
        <Trash2 className="h-4 w-4 sm:h-5 sm:w-5" />
      </Button>

      {/* Recording indicator / Audio preview */}
      <div className="flex-1 flex items-center gap-2 min-w-0">
        {isRecording ? (
          <>
            <div className="h-3 w-3 rounded-full bg-destructive animate-pulse flex-shrink-0" />
            <span className="text-sm font-medium text-destructive">
              {formatDuration(duration)}
            </span>
            <div className="flex-1 flex items-center gap-0.5">
              {Array.from({ length: 20 }).map((_, i) => (
                <div
                  key={i}
                  className="w-1 bg-destructive/40 rounded-full animate-pulse"
                  style={{
                    height: `${Math.random() * 16 + 4}px`,
                    animationDelay: `${i * 50}ms`,
                  }}
                />
              ))}
            </div>
          </>
        ) : audioUrl ? (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <audio src={audioUrl} controls className="h-8 sm:h-10 flex-1 min-w-0" />
            <span className="text-xs text-muted-foreground flex-shrink-0">
              {formatDuration(duration)}
            </span>
          </div>
        ) : null}
      </div>

      {/* Stop / Send */}
      {isRecording ? (
        <Button
          size="icon"
          variant="outline"
          className="h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
          onClick={stopRecording}
        >
          <Square className="h-4 w-4" />
        </Button>
      ) : (
        <Button
          size="icon"
          className="h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0"
          onClick={handleSend}
          disabled={!audioBlob || isUploading}
        >
          {isUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4 sm:h-5 sm:w-5" />
          )}
        </Button>
      )}
    </div>
  );
}
