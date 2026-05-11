import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Pause } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AudioPlayerProps {
  src: string;
  duration?: number;
  isOwn?: boolean;
  className?: string;
}

export function AudioPlayer({ src, duration: propDuration, isOwn, className }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(propDuration || 0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      if (audio.duration && isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setIsPlaying(!isPlaying);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className={cn("flex items-center gap-2 min-w-[160px] sm:min-w-[200px]", className)}>
      <audio ref={audioRef} src={src} preload="metadata" />

      <Button
        variant="ghost"
        size="icon"
        className={cn(
          "h-8 w-8 rounded-full flex-shrink-0",
          isOwn
            ? "text-primary-foreground hover:bg-primary-foreground/20"
            : "text-foreground hover:bg-background"
        )}
        onClick={togglePlay}
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4 ml-0.5" />
        )}
      </Button>

      {/* Waveform / Progress */}
      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div
          className={cn(
            "h-6 flex items-center gap-[2px] cursor-pointer rounded overflow-hidden"
          )}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width;
            if (audioRef.current && duration > 0) {
              audioRef.current.currentTime = x * duration;
              setCurrentTime(x * duration);
            }
          }}
        >
          {Array.from({ length: 30 }).map((_, i) => {
            const barProgress = ((i + 1) / 30) * 100;
            const height = [4, 8, 6, 12, 8, 14, 10, 6, 10, 14, 8, 12, 6, 10, 8, 14, 6, 10, 12, 8, 14, 10, 6, 8, 12, 10, 6, 14, 8, 10][i % 30];
            return (
              <div
                key={i}
                className={cn(
                  "w-[3px] rounded-full transition-colors",
                  barProgress <= progress
                    ? isOwn ? "bg-primary-foreground" : "bg-primary"
                    : isOwn ? "bg-primary-foreground/30" : "bg-muted-foreground/30"
                )}
                style={{ height: `${height}px` }}
              />
            );
          })}
        </div>
        <span className={cn(
          "text-[10px]",
          isOwn ? "text-primary-foreground/70" : "text-muted-foreground"
        )}>
          {isPlaying || currentTime > 0 ? formatTime(currentTime) : formatTime(duration)}
        </span>
      </div>
    </div>
  );
}
