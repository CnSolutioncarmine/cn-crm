import React, { useRef, useEffect, useCallback, useState } from 'react';
import type { Annotation, AnnotationPoint } from '@/types/remote-assistance';
import { cn } from '@/lib/utils';

interface AnnotationCanvasProps {
  annotations: Annotation[];
  isDrawing?: boolean;
  currentTool?: 'circle' | 'arrow' | 'freehand' | 'rectangle' | null;
  currentColor?: string;
  onAnnotationComplete?: (annotation: Annotation) => void;
  className?: string;
  containerRef?: React.RefObject<HTMLElement>;
}

export function AnnotationCanvas({
  annotations,
  isDrawing = false,
  currentTool = null,
  currentColor = '#ef4444',
  onAnnotationComplete,
  className,
  containerRef,
}: AnnotationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<AnnotationPoint | null>(null);
  const [currentPoints, setCurrentPoints] = useState<AnnotationPoint[]>([]);

  // Get normalized coordinates (0-1)
  const getNormalizedCoords = useCallback((e: MouseEvent | React.MouseEvent): AnnotationPoint => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  }, []);

  // Draw all annotations
  const drawAnnotations = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw each annotation
    annotations.forEach(annotation => {
      drawAnnotation(ctx, annotation, canvas.width, canvas.height);
    });

    // Draw current drawing preview
    if (drawing && currentTool && startPoint && currentPoints.length > 0) {
      const previewAnnotation: Annotation = {
        id: 'preview',
        shape: currentTool,
        points: currentTool === 'freehand' ? currentPoints : [startPoint, currentPoints[currentPoints.length - 1]],
        color: currentColor,
        createdAt: Date.now(),
      };
      drawAnnotation(ctx, previewAnnotation, canvas.width, canvas.height, true);
    }
  }, [annotations, drawing, currentTool, startPoint, currentPoints, currentColor]);

  // Draw a single annotation
  const drawAnnotation = (
    ctx: CanvasRenderingContext2D,
    annotation: Annotation,
    width: number,
    height: number,
    isPreview = false
  ) => {
    ctx.strokeStyle = annotation.color;
    ctx.fillStyle = `${annotation.color}22`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isPreview) {
      ctx.setLineDash([5, 5]);
    } else {
      ctx.setLineDash([]);
    }

    const points = annotation.points.map(p => ({
      x: p.x * width,
      y: p.y * height,
    }));

    switch (annotation.shape) {
      case 'circle': {
        if (points.length >= 2) {
          const [start, end] = points;
          const radius = Math.sqrt(
            Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2)
          );
          ctx.beginPath();
          ctx.arc(start.x, start.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'rectangle': {
        if (points.length >= 2) {
          const [start, end] = points;
          const w = end.x - start.x;
          const h = end.y - start.y;
          ctx.beginPath();
          ctx.rect(start.x, start.y, w, h);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'arrow': {
        if (points.length >= 2) {
          const [start, end] = points;
          
          // Draw line
          ctx.beginPath();
          ctx.moveTo(start.x, start.y);
          ctx.lineTo(end.x, end.y);
          ctx.stroke();

          // Draw arrowhead
          const angle = Math.atan2(end.y - start.y, end.x - start.x);
          const headLength = 20;
          
          ctx.beginPath();
          ctx.moveTo(end.x, end.y);
          ctx.lineTo(
            end.x - headLength * Math.cos(angle - Math.PI / 6),
            end.y - headLength * Math.sin(angle - Math.PI / 6)
          );
          ctx.moveTo(end.x, end.y);
          ctx.lineTo(
            end.x - headLength * Math.cos(angle + Math.PI / 6),
            end.y - headLength * Math.sin(angle + Math.PI / 6)
          );
          ctx.stroke();
        }
        break;
      }

      case 'freehand': {
        if (points.length > 1) {
          ctx.beginPath();
          ctx.moveTo(points[0].x, points[0].y);
          for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
          }
          ctx.stroke();
        }
        break;
      }
    }
  };

  // Handle mouse events
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!isDrawing || !currentTool) return;
    
    const point = getNormalizedCoords(e);
    setDrawing(true);
    setStartPoint(point);
    setCurrentPoints([point]);
  }, [isDrawing, currentTool, getNormalizedCoords]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!drawing || !currentTool) return;
    
    const point = getNormalizedCoords(e);
    
    if (currentTool === 'freehand') {
      setCurrentPoints(prev => [...prev, point]);
    } else {
      setCurrentPoints([point]);
    }
  }, [drawing, currentTool, getNormalizedCoords]);

  const handleMouseUp = useCallback(() => {
    if (!drawing || !currentTool || !startPoint) return;

    const finalPoints = currentTool === 'freehand' 
      ? currentPoints 
      : [startPoint, currentPoints[currentPoints.length - 1] || startPoint];

    if (finalPoints.length >= 2) {
      const annotation: Annotation = {
        id: crypto.randomUUID(),
        shape: currentTool,
        points: finalPoints,
        color: currentColor,
        createdAt: Date.now(),
        duration: 10000, // Auto-fade after 10 seconds
      };
      onAnnotationComplete?.(annotation);
    }

    setDrawing(false);
    setStartPoint(null);
    setCurrentPoints([]);
  }, [drawing, currentTool, startPoint, currentPoints, currentColor, onAnnotationComplete]);

  // Resize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef?.current || canvas?.parentElement;
    if (!canvas || !container) return;

    const resizeObserver = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      drawAnnotations();
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [containerRef, drawAnnotations]);

  // Redraw on annotations change
  useEffect(() => {
    drawAnnotations();
  }, [drawAnnotations]);

  return (
    <canvas
      ref={canvasRef}
      className={cn(
        'absolute inset-0 z-[9998]',
        isDrawing && currentTool ? 'cursor-crosshair' : 'pointer-events-none',
        className
      )}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    />
  );
}
