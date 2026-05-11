import React, { useRef, useState, useCallback, useEffect } from 'react';
import { useRemoteAssistance } from '@/hooks/useRemoteAssistance';
import { RemoteAssistanceToolbar } from './RemoteAssistanceToolbar';
import { AnnotationCanvas } from './AnnotationCanvas';
import { Loader2, MonitorOff } from 'lucide-react';
import type { Annotation, RemotePointerEvent } from '@/types/remote-assistance';
import { cn } from '@/lib/utils';

interface RemoteAssistanceViewerProps {
  sessionCode: string;
  onEnd?: () => void;
  className?: string;
}

type Tool = 'pointer' | 'circle' | 'arrow' | 'freehand' | 'rectangle' | null;

export function RemoteAssistanceViewer({
  sessionCode,
  onEnd,
  className,
}: RemoteAssistanceViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activeTool, setActiveTool] = useState<Tool>('pointer');
  const [activeColor, setActiveColor] = useState('#ef4444');

  const {
    status,
    screenStream,
    annotations,
    startSession,
    endSession,
    sendPointerUpdate,
    addAnnotation,
    clearAnnotations,
  } = useRemoteAssistance({
    sessionCode,
    role: 'operator',
    onDisconnect: onEnd,
  });

  // Start session on mount
  useEffect(() => {
    startSession();
  }, [startSession]);

  // Attach stream to video element
  useEffect(() => {
    if (videoRef.current && screenStream) {
      videoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  // Handle mouse move for pointer
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (activeTool !== 'pointer' || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    sendPointerUpdate({
      type: 'pointer',
      x,
      y,
      action: 'move',
    });
  }, [activeTool, sendPointerUpdate]);

  // Handle click for pointer highlight
  const handleClick = useCallback((e: React.MouseEvent) => {
    if (activeTool !== 'pointer' || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    sendPointerUpdate({
      type: 'pointer',
      x,
      y,
      action: 'click',
    });

    // Reset to move after a short delay
    setTimeout(() => {
      sendPointerUpdate({
        type: 'pointer',
        x,
        y,
        action: 'move',
      });
    }, 500);
  }, [activeTool, sendPointerUpdate]);

  const handleAnnotationComplete = useCallback((annotation: Annotation) => {
    addAnnotation(annotation);
    // After drawing, switch back to pointer
    setActiveTool('pointer');
  }, [addAnnotation]);

  const handleEndSession = useCallback(() => {
    endSession();
    onEnd?.();
  }, [endSession, onEnd]);

  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting';
  const hasStream = !!screenStream;

  return (
    <div className={cn('relative flex h-full flex-col', className)}>
      {/* Toolbar - sticky at top, not absolute */}
      <div className="sticky top-0 z-10 flex justify-center py-2">
        <RemoteAssistanceToolbar
          activeTool={activeTool}
          onToolChange={setActiveTool}
          activeColor={activeColor}
          onColorChange={setActiveColor}
          onClearAnnotations={clearAnnotations}
          onEndSession={handleEndSession}
          isConnected={isConnected}
        />
      </div>

      {/* Video container */}
      <div
        ref={containerRef}
        className="relative flex-1 overflow-hidden bg-black"
        onMouseMove={handleMouseMove}
        onClick={handleClick}
      >
        {isConnecting && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white">
            <Loader2 className="h-12 w-12 animate-spin" />
            <p>Connessione in corso...</p>
            <p className="text-sm text-white/60">
              In attesa che il cliente condivida lo schermo
            </p>
          </div>
        )}

        {isConnected && !hasStream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white">
            <MonitorOff className="h-12 w-12" />
            <p>In attesa della condivisione schermo</p>
            <p className="text-sm text-white/60">
              Il cliente deve cliccare su "Condividi schermo"
            </p>
          </div>
        )}

        {hasStream && (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-contain"
          />
        )}

        {/* Annotation canvas */}
        <AnnotationCanvas
          annotations={annotations}
          isDrawing={activeTool !== 'pointer' && activeTool !== null}
          currentTool={activeTool === 'pointer' ? null : activeTool}
          currentColor={activeColor}
          onAnnotationComplete={handleAnnotationComplete}
          containerRef={containerRef}
        />
      </div>
    </div>
  );
}
