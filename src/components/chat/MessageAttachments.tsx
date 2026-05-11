import React, { useState } from 'react';
import { FileText, Download, ExternalLink, Play, Pause } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from '@/components/ui/dialog';

interface MessageAttachmentsProps {
  attachments: string[];
  className?: string;
}

function isImageUrl(url: string): boolean {
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'];
  const lowercaseUrl = url.toLowerCase();
  return imageExtensions.some(ext => lowercaseUrl.includes(ext));
}

function isAudioUrl(url: string): boolean {
  const audioExtensions = ['.mp3', '.wav', '.ogg', '.webm', '.m4a', '.aac'];
  const lowercaseUrl = url.toLowerCase();
  // Also check for voice recordings in chat-attachments/operator/voice-
  return audioExtensions.some(ext => lowercaseUrl.includes(ext)) ||
         lowercaseUrl.includes('/voice-');
}

function isVideoUrl(url: string): boolean {
  const videoExtensions = ['.mp4', '.mov', '.avi', '.mkv'];
  const lowercaseUrl = url.toLowerCase();
  return videoExtensions.some(ext => lowercaseUrl.includes(ext));
}

function getFileExtension(url: string): string {
  const parts = url.split('.');
  const ext = parts[parts.length - 1]?.split('?')[0];
  return ext?.toUpperCase() || 'FILE';
}

function getFileName(url: string): string {
  const parts = url.split('/');
  const filename = parts[parts.length - 1]?.split('?')[0];
  return filename || 'documento';
}

function AudioPlayer({ url }: { url: string }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = React.useRef<HTMLAudioElement>(null);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex items-center gap-2 bg-muted/50 rounded-xl p-2 min-w-[180px] max-w-[260px]">
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 flex-shrink-0"
        onClick={togglePlay}
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4 ml-0.5" />
        )}
      </Button>
      <audio 
        ref={audioRef} 
        src={url} 
        onEnded={handleEnded}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        preload="metadata"
        className="hidden"
      />
      <div className="flex-1 flex flex-col gap-1">
        <input
          type="range"
          min={0}
          max={duration || 100}
          value={currentTime}
          onChange={handleSeek}
          className="w-full h-1 bg-border rounded-full appearance-none cursor-pointer accent-primary"
          style={{
            background: `linear-gradient(to right, hsl(var(--primary)) ${(currentTime / (duration || 1)) * 100}%, hsl(var(--border)) ${(currentTime / (duration || 1)) * 100}%)`
          }}
        />
        <div className="flex justify-between text-[10px] text-muted-foreground">
          <span>{formatTime(currentTime)}</span>
          <span>{duration > 0 ? formatTime(duration) : '0:00'}</span>
        </div>
      </div>
    </div>
  );
}

function ImageAttachment({ url }: { url: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className="block cursor-pointer group">
          <img 
            src={url} 
            alt="Allegato" 
            className="max-w-[200px] max-h-[200px] object-cover rounded-lg border border-border/50 group-hover:opacity-90 transition-opacity"
          />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl p-0 bg-transparent border-none">
        <img 
          src={url} 
          alt="Allegato" 
          className="w-full h-auto rounded-lg"
        />
      </DialogContent>
    </Dialog>
  );
}

function DocumentAttachment({ url }: { url: string }) {
  const extension = getFileExtension(url);
  const fileName = getFileName(url);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 bg-muted/50 rounded-lg p-2 hover:bg-muted transition-colors group"
    >
      <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center">
        <FileText className="h-5 w-5 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{fileName}</div>
        <div className="text-xs text-muted-foreground">{extension}</div>
      </div>
      <ExternalLink className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </a>
  );
}

export function MessageAttachments({ attachments, className }: MessageAttachmentsProps) {
  if (!attachments || attachments.length === 0) return null;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {attachments.map((url, idx) => {
        if (isImageUrl(url)) {
          return <ImageAttachment key={idx} url={url} />;
        }
        if (isAudioUrl(url)) {
          return <AudioPlayer key={idx} url={url} />;
        }
        if (isVideoUrl(url)) {
          return (
            <video 
              key={idx}
              src={url} 
              controls
              className="max-w-[280px] rounded-lg"
            />
          );
        }
        return <DocumentAttachment key={idx} url={url} />;
      })}
    </div>
  );
}
