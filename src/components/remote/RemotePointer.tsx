import React from 'react';
import { cn } from '@/lib/utils';

interface RemotePointerProps {
  x: number; // 0-1 percentage
  y: number;
  action?: 'move' | 'click' | 'highlight';
  color?: string;
  label?: string;
  className?: string;
}

export function RemotePointer({
  x,
  y,
  action = 'move',
  color = '#ef4444',
  label,
  className,
}: RemotePointerProps) {
  const isClick = action === 'click';
  const isHighlight = action === 'highlight';

  return (
    <div
      className={cn(
        'pointer-events-none fixed z-[9999] transition-all duration-75',
        className
      )}
      style={{
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        transform: 'translate(-50%, -50%)',
      }}
    >
      {/* Main pointer circle */}
      <div
        className={cn(
          'relative rounded-full border-2 transition-all',
          isClick && 'animate-ping',
          isHighlight && 'animate-pulse'
        )}
        style={{
          width: isHighlight ? 48 : 24,
          height: isHighlight ? 48 : 24,
          backgroundColor: `${color}33`,
          borderColor: color,
        }}
      >
        {/* Inner dot */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: 8,
            height: 8,
            backgroundColor: color,
          }}
        />
      </div>

      {/* Click ripple effect */}
      {isClick && (
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full"
          style={{
            width: 40,
            height: 40,
            backgroundColor: `${color}22`,
            borderColor: color,
            border: `2px solid ${color}`,
          }}
        />
      )}

      {/* Highlight ring */}
      {isHighlight && (
        <>
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full"
            style={{
              width: 64,
              height: 64,
              border: `3px dashed ${color}`,
            }}
          />
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full"
            style={{
              width: 80,
              height: 80,
              border: `2px solid ${color}44`,
              animationDelay: '0.2s',
            }}
          />
        </>
      )}

      {/* Label */}
      {label && (
        <div
          className="absolute left-full top-0 ml-2 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-white shadow-lg"
          style={{ backgroundColor: color }}
        >
          {label}
        </div>
      )}
    </div>
  );
}
