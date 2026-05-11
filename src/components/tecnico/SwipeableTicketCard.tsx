import React, { useState, useRef, useCallback } from 'react';
import { Navigation, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { hapticFeedback } from '@/lib/haptics';

interface SwipeableTicketCardProps {
  children: React.ReactNode;
  onSwipeRight?: () => void;
  onSwipeLeft?: () => void;
  rightLabel?: string;
  leftLabel?: string;
  className?: string;
}

export function SwipeableTicketCard({
  children,
  onSwipeRight,
  onSwipeLeft,
  rightLabel = 'Naviga',
  leftLabel = 'Chiama',
  className,
}: SwipeableTicketCardProps) {
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const isHorizontalSwipe = useRef<boolean | null>(null);
  const thresholdReached = useRef(false);
  const didSwipe = useRef(false);

  const SWIPE_THRESHOLD = 80;
  const MAX_SWIPE = 120;
  // Minimum movement to be considered a swipe (not a tap)
  const TAP_TOLERANCE = 8;

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    isHorizontalSwipe.current = null;
    thresholdReached.current = false;
    didSwipe.current = false;
    setIsSwiping(true);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isSwiping) return;

    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const deltaX = currentX - startX.current;
    const deltaY = currentY - startY.current;

    if (isHorizontalSwipe.current === null) {
      if (Math.abs(deltaX) > TAP_TOLERANCE || Math.abs(deltaY) > TAP_TOLERANCE) {
        isHorizontalSwipe.current = Math.abs(deltaX) > Math.abs(deltaY);
        if (isHorizontalSwipe.current) {
          didSwipe.current = true;
        }
      }
    }

    if (isHorizontalSwipe.current) {
      e.preventDefault();
      const clampedX = Math.max(-MAX_SWIPE, Math.min(MAX_SWIPE, deltaX));
      setSwipeX(clampedX);

      if (Math.abs(clampedX) >= SWIPE_THRESHOLD && !thresholdReached.current) {
        thresholdReached.current = true;
        hapticFeedback.light();
      }
    }
  }, [isSwiping]);

  const handleTouchEnd = useCallback(() => {
    if (!isSwiping) return;
    setIsSwiping(false);

    if (swipeX >= SWIPE_THRESHOLD && onSwipeRight) {
      hapticFeedback.medium();
      onSwipeRight();
    } else if (swipeX <= -SWIPE_THRESHOLD && onSwipeLeft) {
      hapticFeedback.medium();
      onSwipeLeft();
    }

    setSwipeX(0);
    isHorizontalSwipe.current = null;
  }, [isSwiping, swipeX, onSwipeRight, onSwipeLeft]);

  // Block click events on children when a swipe occurred
  const handleClickCapture = useCallback((e: React.MouseEvent) => {
    if (didSwipe.current) {
      e.stopPropagation();
      e.preventDefault();
      didSwipe.current = false;
    }
  }, []);

  const rightProgress = Math.min(swipeX / SWIPE_THRESHOLD, 1);
  const leftProgress = Math.min(-swipeX / SWIPE_THRESHOLD, 1);

  return (
    <div className={cn("relative overflow-hidden rounded-lg", className)}>
      {/* Right action (Navigate) - shown when swiping right */}
      {onSwipeRight && (
        <div
          className={cn(
            "absolute inset-y-0 left-0 flex items-center justify-start px-4 bg-blue-500 text-white transition-opacity",
            rightProgress > 0 ? "opacity-100" : "opacity-0"
          )}
          style={{ width: `${Math.abs(swipeX) + 20}px` }}
        >
          <div className="flex flex-col items-center gap-1">
            <Navigation
              className="h-5 w-5"
              style={{
                transform: `scale(${0.8 + rightProgress * 0.3})`,
                opacity: rightProgress,
              }}
            />
            {rightProgress >= 1 && (
              <span className="text-[10px] font-medium">{rightLabel}</span>
            )}
          </div>
        </div>
      )}

      {/* Left action (Call) - shown when swiping left */}
      {onSwipeLeft && (
        <div
          className={cn(
            "absolute inset-y-0 right-0 flex items-center justify-end px-4 bg-green-500 text-white transition-opacity",
            leftProgress > 0 ? "opacity-100" : "opacity-0"
          )}
          style={{ width: `${Math.abs(swipeX) + 20}px` }}
        >
          <div className="flex flex-col items-center gap-1">
            <Phone
              className="h-5 w-5"
              style={{
                transform: `scale(${0.8 + leftProgress * 0.3})`,
                opacity: leftProgress,
              }}
            />
            {leftProgress >= 1 && (
              <span className="text-[10px] font-medium">{leftLabel}</span>
            )}
          </div>
        </div>
      )}

      {/* Card content */}
      <div
        className={cn(
          "relative touch-pan-y",
          isSwiping ? "" : "transition-transform duration-200"
        )}
        style={{ transform: `translateX(${swipeX}px)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClickCapture={handleClickCapture}
      >
        {children}
      </div>
    </div>
  );
}
