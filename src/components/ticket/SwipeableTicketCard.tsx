import React, { useState, useRef, useCallback } from 'react';
import { UserPlus, XCircle, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { hapticFeedback } from '@/lib/haptics';
import { Badge } from '@/components/ui/badge';
import type { Ticket } from '@/hooks/useTickets';

interface SwipeableTicketCardProps {
  ticket: Ticket;
  onAssign: (ticket: Ticket) => void;
  onClose: (ticket: Ticket) => void;
  onTap: (ticket: Ticket) => void;
  priorityConfig: Record<string, { label: string; color: string; bgColor: string }>;
  statusConfig: Record<string, { label: string; color: string; bgColor: string }>;
}

export function SwipeableTicketCard({
  ticket,
  onAssign,
  onClose,
  onTap,
  priorityConfig,
  statusConfig,
}: SwipeableTicketCardProps) {
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const isHorizontalSwipe = useRef<boolean | null>(null);
  const thresholdReached = useRef(false);
  const didSwipe = useRef(false);
  const latestSwipeX = useRef(0);

  const SWIPE_THRESHOLD = 100;
  const MAX_SWIPE = 150;
  const TAP_TOLERANCE = 8;

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    isHorizontalSwipe.current = null;
    thresholdReached.current = false;
    didSwipe.current = false;
    latestSwipeX.current = 0;
    setIsSwiping(true);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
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
      latestSwipeX.current = clampedX;
      setSwipeX(clampedX);

      if (Math.abs(clampedX) >= SWIPE_THRESHOLD && !thresholdReached.current) {
        thresholdReached.current = true;
        hapticFeedback.light();
      }
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    setIsSwiping(false);
    const finalX = latestSwipeX.current;

    if (finalX >= SWIPE_THRESHOLD) {
      hapticFeedback.medium();
      onAssign(ticket);
    } else if (finalX <= -SWIPE_THRESHOLD) {
      hapticFeedback.medium();
      onClose(ticket);
    }

    latestSwipeX.current = 0;
    setSwipeX(0);
    isHorizontalSwipe.current = null;
  }, [ticket, onAssign, onClose]);

  const handleClickCapture = useCallback((e: React.MouseEvent) => {
    if (didSwipe.current) {
      e.stopPropagation();
      e.preventDefault();
      didSwipe.current = false;
    }
  }, []);

  const handleClick = useCallback(() => {
    if (!didSwipe.current) {
      onTap(ticket);
    }
  }, [ticket, onTap]);

  const priorityInfo = priorityConfig[ticket.priority] || priorityConfig.media;
  const statusInfo = statusConfig[ticket.status] || statusConfig.aperto;

  const rightProgress = Math.min(swipeX / SWIPE_THRESHOLD, 1);
  const leftProgress = Math.min(-swipeX / SWIPE_THRESHOLD, 1);

  return (
    <div className="relative overflow-hidden rounded-lg mb-3">
      {/* Left action indicator (Close) - shown when swiping left */}
      <div
        className={cn(
          "absolute inset-y-0 right-0 flex items-center justify-end px-4 bg-destructive text-destructive-foreground transition-opacity",
          leftProgress > 0 ? "opacity-100" : "opacity-0"
        )}
        style={{ width: `${Math.abs(swipeX) + 20}px` }}
      >
        <div className="flex flex-col items-center gap-1">
          <XCircle
            className="h-6 w-6"
            style={{
              transform: `scale(${0.8 + leftProgress * 0.4})`,
              opacity: leftProgress,
            }}
          />
          {leftProgress >= 1 && (
            <span className="text-xs font-medium">Chiudi</span>
          )}
        </div>
      </div>

      {/* Right action indicator (Assign) - shown when swiping right */}
      <div
        className={cn(
          "absolute inset-y-0 left-0 flex items-center justify-start px-4 bg-green-500 text-white transition-opacity",
          rightProgress > 0 ? "opacity-100" : "opacity-0"
        )}
        style={{ width: `${Math.abs(swipeX) + 20}px` }}
      >
        <div className="flex flex-col items-center gap-1">
          <UserPlus
            className="h-6 w-6"
            style={{
              transform: `scale(${0.8 + rightProgress * 0.4})`,
              opacity: rightProgress,
            }}
          />
          {rightProgress >= 1 && (
            <span className="text-xs font-medium">Assegna</span>
          )}
        </div>
      </div>

      {/* Card content */}
      <div
        className={cn(
          "relative bg-card border rounded-lg p-4 cursor-pointer touch-pan-y",
          "transition-shadow hover:shadow-md",
          isSwiping ? "" : "transition-transform duration-200"
        )}
        style={{
          transform: `translateX(${swipeX}px)`,
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClickCapture={handleClickCapture}
        onClick={handleClick}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-medium text-muted-foreground">
                #{ticket.ticket_number}
              </span>
              <Badge
                variant="outline"
                className={cn("text-xs", priorityInfo.color, priorityInfo.bgColor)}
              >
                {priorityInfo.label}
              </Badge>
            </div>

            <h3 className="font-medium text-sm line-clamp-2 mb-1">
              {ticket.subject}
            </h3>

            <p className="text-xs text-muted-foreground line-clamp-1">
              {ticket.client?.company_name || 'Cliente non specificato'}
            </p>

            <div className="flex items-center gap-2 mt-2">
              <Badge
                variant="secondary"
                className={cn("text-xs", statusInfo.color, statusInfo.bgColor)}
              >
                {statusInfo.label}
              </Badge>
              {ticket.assignee && (
                <span className="text-xs text-muted-foreground">
                  → {ticket.assignee.first_name}
                </span>
              )}
            </div>
          </div>

          <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-1" />
        </div>
      </div>
    </div>
  );
}
