import { useRef, useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Eraser, Check, RotateCcw, Maximize2, Minimize2, PenTool } from "lucide-react";
import { cn } from "@/lib/utils";
import { hapticFeedback } from "@/lib/haptics";

interface TabletSignaturePadProps {
  onSave: (signatureData: string) => void;
  disabled?: boolean;
  title?: string;
  description?: string;
  signerName?: string;
  documentTitle?: string;
  className?: string;
}

export function TabletSignaturePad({ 
  onSave, 
  disabled = false, 
  title = "Firma Digitale",
  description = "Usa il dito o una penna per firmare",
  signerName,
  documentTitle,
  className 
}: TabletSignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [penSize, setPenSize] = useState(3);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 300 });

  // Responsive canvas sizing
  useEffect(() => {
    const updateCanvasSize = () => {
      if (containerRef.current) {
        const width = Math.min(containerRef.current.offsetWidth - 32, 1200);
        const height = isFullscreen ? Math.min(window.innerHeight - 200, 500) : 300;
        setCanvasSize({ width, height });
      }
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, [isFullscreen]);

  // Reinitialize canvas context when size changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.strokeStyle = "#1a365d";
    ctx.lineWidth = penSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowBlur = 1;
    ctx.shadowColor = "rgba(0, 0, 0, 0.2)";
  }, [canvasSize, penSize]);

  const getCoordinates = useCallback(
    (e: MouseEvent | TouchEvent): { x: number; y: number } | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      if ("touches" in e) {
        const touch = e.touches[0];
        return {
          x: (touch.clientX - rect.left) * scaleX,
          y: (touch.clientY - rect.top) * scaleY,
        };
      } else {
        return {
          x: (e.clientX - rect.left) * scaleX,
          y: (e.clientY - rect.top) * scaleY,
        };
      }
    },
    []
  );

  const startDrawing = useCallback(
    (e: MouseEvent | TouchEvent) => {
      if (disabled) return;
      e.preventDefault();
      const coords = getCoordinates(e);
      if (!coords) return;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!ctx) return;

      hapticFeedback.light();
      setIsDrawing(true);
      ctx.beginPath();
      ctx.moveTo(coords.x, coords.y);
    },
    [disabled, getCoordinates]
  );

  const draw = useCallback(
    (e: MouseEvent | TouchEvent) => {
      if (!isDrawing || disabled) return;
      e.preventDefault();
      const coords = getCoordinates(e);
      if (!coords) return;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!ctx) return;

      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
      setHasSignature(true);
    },
    [isDrawing, disabled, getCoordinates]
  );

  const stopDrawing = useCallback(() => {
    if (isDrawing) {
      hapticFeedback.light();
    }
    setIsDrawing(false);
  }, [isDrawing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleMouseDown = (e: MouseEvent) => startDrawing(e);
    const handleMouseMove = (e: MouseEvent) => draw(e);
    const handleMouseUp = () => stopDrawing();
    const handleTouchStart = (e: TouchEvent) => startDrawing(e);
    const handleTouchMove = (e: TouchEvent) => draw(e);
    const handleTouchEnd = () => stopDrawing();

    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("mouseleave", handleMouseUp);
    canvas.addEventListener("touchstart", handleTouchStart, { passive: false });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: false });
    canvas.addEventListener("touchend", handleTouchEnd);

    return () => {
      canvas.removeEventListener("mousedown", handleMouseDown);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseup", handleMouseUp);
      canvas.removeEventListener("mouseleave", handleMouseUp);
      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      canvas.removeEventListener("touchend", handleTouchEnd);
    };
  }, [startDrawing, draw, stopDrawing]);

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    hapticFeedback.medium();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const saveSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasSignature) return;

    hapticFeedback.success();
    
    // Create a white background version
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    if (tempCtx) {
      tempCtx.fillStyle = '#ffffff';
      tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
      tempCtx.drawImage(canvas, 0, 0);
    }

    const signatureData = tempCanvas.toDataURL("image/png");
    onSave(signatureData);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
    hapticFeedback.light();
  };

  return (
    <Card 
      ref={containerRef}
      className={cn(
        "w-full transition-all duration-300",
        isFullscreen && "fixed inset-4 z-50 max-w-none",
        className
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <PenTool className="h-5 w-5" />
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleFullscreen}
            className="shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="h-5 w-5" />
            ) : (
              <Maximize2 className="h-5 w-5" />
            )}
          </Button>
        </div>
        
        {(signerName || documentTitle) && (
          <div className="flex flex-wrap gap-4 mt-2 text-sm">
            {signerName && (
              <div>
                <span className="text-muted-foreground">Firmatario:</span>{" "}
                <span className="font-medium">{signerName}</span>
              </div>
            )}
            {documentTitle && (
              <div>
                <span className="text-muted-foreground">Documento:</span>{" "}
                <span className="font-medium">{documentTitle}</span>
              </div>
            )}
          </div>
        )}
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Pen size selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Spessore:</span>
          {[2, 3, 5].map((size) => (
            <button
              key={size}
              onClick={() => { setPenSize(size); hapticFeedback.light(); }}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center transition-all",
                penSize === size 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-muted hover:bg-muted-foreground/20"
              )}
            >
              <div 
                className="rounded-full bg-current"
                style={{ width: size * 2, height: size * 2 }}
              />
            </button>
          ))}
        </div>

        {/* Canvas area */}
        <div className="relative border-2 border-dashed border-primary/30 rounded-xl overflow-hidden bg-gradient-to-b from-slate-50 to-white">
          <canvas
            ref={canvasRef}
            width={canvasSize.width}
            height={canvasSize.height}
            className={cn(
              "w-full cursor-crosshair touch-none",
              disabled && "opacity-50 cursor-not-allowed"
            )}
            style={{ height: canvasSize.height }}
          />
          
          {/* Signature line */}
          <div className="absolute bottom-8 left-8 right-8 border-b-2 border-gray-300" />
          <div className="absolute bottom-2 left-8 text-xs text-muted-foreground">
            Firma leggibile
          </div>
          
          {/* X marker */}
          <div className="absolute bottom-6 left-4 text-2xl font-serif text-gray-300">
            ✕
          </div>

          {!hasSignature && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <p className="text-muted-foreground/50 text-lg">
                Tocca e trascina per firmare
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={clearSignature}
              disabled={disabled || !hasSignature}
            >
              <Eraser className="h-4 w-4 mr-2" />
              Cancella
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={clearSignature}
              disabled={disabled || !hasSignature}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Ricomincia
            </Button>
          </div>
          
          <Button
            type="button"
            size="lg"
            onClick={saveSignature}
            disabled={disabled || !hasSignature}
            className="min-w-[160px]"
          >
            <Check className="h-5 w-5 mr-2" />
            Conferma Firma
          </Button>
        </div>
        
        <p className="text-xs text-center text-muted-foreground">
          Firmando questo documento, confermo di aver letto e accettato i termini e le condizioni.
        </p>
      </CardContent>
    </Card>
  );
}
