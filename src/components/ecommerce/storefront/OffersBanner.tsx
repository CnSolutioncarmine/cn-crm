import React, { useState, useEffect } from 'react';
import { Gift, Percent, Zap, Timer, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface ActiveOffer {
  id: string;
  title: string;
  description?: string;
  discount?: number;
  type: 'percentage' | 'bundle' | 'flash' | 'gift';
  validUntil?: Date;
  code?: string;
}

interface OffersBannerProps {
  offers: ActiveOffer[];
  onOfferClick?: (offer: ActiveOffer) => void;
  onDismiss?: () => void;
  autoRotate?: boolean;
  rotateInterval?: number;
  className?: string;
}

const iconMap = {
  percentage: Percent,
  bundle: Gift,
  flash: Zap,
  gift: Gift,
};

const bgMap = {
  percentage: 'from-green-500 to-emerald-600',
  bundle: 'from-purple-500 to-violet-600',
  flash: 'from-orange-500 to-red-500',
  gift: 'from-pink-500 to-rose-600',
};

export function OffersBanner({
  offers,
  onOfferClick,
  onDismiss,
  autoRotate = true,
  rotateInterval = 5000,
  className,
}: OffersBannerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState<string | null>(null);

  useEffect(() => {
    if (!autoRotate || offers.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % offers.length);
    }, rotateInterval);

    return () => clearInterval(interval);
  }, [autoRotate, offers.length, rotateInterval]);

  // Calculate time left for flash sales
  useEffect(() => {
    const currentOffer = offers[currentIndex];
    if (!currentOffer?.validUntil) {
      setTimeLeft(null);
      return;
    }

    const updateTimer = () => {
      const now = new Date();
      const end = new Date(currentOffer.validUntil!);
      const diff = end.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeLeft(null);
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      setTimeLeft(`${hours}h ${minutes}m`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 60000);
    return () => clearInterval(interval);
  }, [currentIndex, offers]);

  if (offers.length === 0) return null;

  const currentOffer = offers[currentIndex];
  const Icon = iconMap[currentOffer.type];
  const bg = bgMap[currentOffer.type];

  return (
    <div 
      className={cn(
        "relative overflow-hidden rounded-xl",
        "bg-gradient-to-r",
        bg,
        "text-white shadow-lg",
        className
      )}
    >
      <div className="relative z-10 p-3 flex items-center gap-3">
        {/* Icon */}
        <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
          <Icon className="h-5 w-5" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-sm truncate">{currentOffer.title}</h4>
            {currentOffer.discount && (
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-xs font-bold">
                -{currentOffer.discount}%
              </span>
            )}
          </div>
          {currentOffer.description && (
            <p className="text-xs text-white/80 truncate mt-0.5">
              {currentOffer.description}
            </p>
          )}
        </div>

        {/* Timer or CTA */}
        <div className="flex items-center gap-2 shrink-0">
          {timeLeft && (
            <div className="flex items-center gap-1 bg-white/20 px-2 py-1 rounded-lg text-xs">
              <Timer className="h-3 w-3" />
              <span className="font-mono font-bold">{timeLeft}</span>
            </div>
          )}
          <Button
            size="sm"
            variant="secondary"
            className="h-7 text-xs bg-white text-foreground hover:bg-white/90"
            onClick={() => onOfferClick?.(currentOffer)}
          >
            Scopri
            <ChevronRight className="h-3 w-3 ml-0.5" />
          </Button>
        </div>

        {/* Dismiss */}
        {onDismiss && (
          <Button
            size="icon"
            variant="ghost"
            className="h-6 w-6 absolute top-1 right-1 text-white/60 hover:text-white hover:bg-white/20"
            onClick={onDismiss}
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>

      {/* Dots indicator */}
      {offers.length > 1 && (
        <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 flex gap-1">
          {offers.map((_, i) => (
            <button
              key={i}
              className={cn(
                "w-1.5 h-1.5 rounded-full transition-all",
                i === currentIndex ? "bg-white w-3" : "bg-white/40"
              )}
              onClick={() => setCurrentIndex(i)}
            />
          ))}
        </div>
      )}

      {/* Decorative elements */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_-20%,rgba(255,255,255,0.2),transparent_50%)]" />
      <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/5 rounded-full" />
    </div>
  );
}
