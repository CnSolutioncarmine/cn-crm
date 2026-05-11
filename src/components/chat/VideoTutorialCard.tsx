import React, { useState } from 'react';
import { Play, Clock, ExternalLink, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface VideoTutorial {
  id: string;
  title: string;
  description?: string;
  video_url: string;
  thumbnail_url?: string;
  duration_seconds?: number;
}

interface VideoTutorialCardProps {
  tutorial: VideoTutorial;
  onPlay?: (tutorialId: string) => void;
  compact?: boolean;
}

function formatDuration(seconds?: number): string {
  if (!seconds) return '';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getEmbedUrl(url: string): string {
  // Convert YouTube URLs to embed format
  const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]+)/);
  if (youtubeMatch) {
    return `https://www.youtube.com/embed/${youtubeMatch[1]}?autoplay=1`;
  }
  
  // Convert Vimeo URLs
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`;
  }
  
  return url;
}

function getThumbnail(tutorial: VideoTutorial): string {
  if (tutorial.thumbnail_url) return tutorial.thumbnail_url;
  
  // Auto-generate YouTube thumbnail
  const youtubeMatch = tutorial.video_url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]+)/);
  if (youtubeMatch) {
    return `https://img.youtube.com/vi/${youtubeMatch[1]}/mqdefault.jpg`;
  }
  
  return '/placeholder.svg';
}

export function VideoTutorialCard({ tutorial, onPlay, compact = false }: VideoTutorialCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const thumbnail = getThumbnail(tutorial);

  const handlePlay = () => {
    setIsOpen(true);
    onPlay?.(tutorial.id);
  };

  if (compact) {
    return (
      <>
        <button
          onClick={handlePlay}
          className="flex items-center gap-3 p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors w-full text-left group"
        >
          <div className="relative w-16 h-10 rounded overflow-hidden flex-shrink-0">
            <img 
              src={thumbnail} 
              alt={tutorial.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/30 transition-colors">
              <Play className="w-4 h-4 text-white fill-current" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{tutorial.title}</p>
            {tutorial.duration_seconds && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDuration(tutorial.duration_seconds)}
              </p>
            )}
          </div>
        </button>

        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="max-w-3xl p-0 overflow-hidden">
            <DialogHeader className="p-4 pb-0">
              <DialogTitle>{tutorial.title}</DialogTitle>
            </DialogHeader>
            <div className="aspect-video w-full">
              <iframe
                src={getEmbedUrl(tutorial.video_url)}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <>
      <div className="rounded-lg border bg-card overflow-hidden">
        <div 
          className="relative aspect-video cursor-pointer group"
          onClick={handlePlay}
        >
          <img 
            src={thumbnail} 
            alt={tutorial.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/30 transition-colors">
            <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center">
              <Play className="w-7 h-7 text-primary fill-current ml-1" />
            </div>
          </div>
          {tutorial.duration_seconds && (
            <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 rounded text-xs text-white">
              {formatDuration(tutorial.duration_seconds)}
            </div>
          )}
        </div>
        <div className="p-3">
          <h4 className="font-medium text-sm line-clamp-2">{tutorial.title}</h4>
          {tutorial.description && (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{tutorial.description}</p>
          )}
        </div>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>{tutorial.title}</DialogTitle>
          </DialogHeader>
          <div className="aspect-video w-full">
            <iframe
              src={getEmbedUrl(tutorial.video_url)}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          {tutorial.description && (
            <div className="p-4 pt-0">
              <p className="text-sm text-muted-foreground">{tutorial.description}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

interface VideoTutorialListProps {
  tutorials: VideoTutorial[];
  onPlay?: (tutorialId: string) => void;
  title?: string;
  compact?: boolean;
}

export function VideoTutorialList({ tutorials, onPlay, title = "Video Tutorial", compact = false }: VideoTutorialListProps) {
  if (!tutorials || tutorials.length === 0) return null;

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium flex items-center gap-2">
        <Play className="w-4 h-4" />
        {title}
      </h4>
      <div className={cn(
        compact ? "space-y-2" : "grid gap-3",
        !compact && tutorials.length > 1 && "grid-cols-2"
      )}>
        {tutorials.map(tutorial => (
          <VideoTutorialCard 
            key={tutorial.id} 
            tutorial={tutorial} 
            onPlay={onPlay}
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}
