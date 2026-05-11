import { useState, useRef, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PenTool, Check, X, Eraser, RotateCcw, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { hapticFeedback } from "@/lib/haptics";

interface TecnicoSignatureProps {
  onSave: (signature: string, signerName: string) => void;
  disabled?: boolean;
  existingSignature?: string | null;
  existingSignerName?: string | null;
}

export function TecnicoSignature({ 
  onSave, 
  disabled,
  existingSignature,
  existingSignerName 
}: TecnicoSignatureProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(!!existingSignature);
  const [signerName, setSignerName] = useState(existingSignerName || "");
  const [signature, setSignature] = useState<string | null>(existingSignature || null);
  const [canvasSize, setCanvasSize] = useState({ width: 400, height: 200 });
  const [isEditing, setIsEditing] = useState(!existingSignature);

  // Responsive canvas sizing - optimized for mobile
  useEffect(() => {
    const updateCanvasSize = () => {
      if (containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth;
        const width = containerWidth - 16; // Less padding for mobile
        const height = Math.min(220, Math.max(160, containerWidth * 0.5)); // Proportional height
        setCanvasSize({ width: Math.max(width, 260), height });
      }
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, []);

  // Initialize canvas context
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, [canvasSize]);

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
      if (disabled || !isEditing) return;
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
    [disabled, isEditing, getCoordinates]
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
    setSignature(null);
  };

  const saveSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasSignature || !signerName.trim()) return;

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
    setSignature(signatureData);
    onSave(signatureData, signerName.trim());
    setIsEditing(false);
  };

  const handleReset = () => {
    clearSignature();
    setSignerName(existingSignerName || "");
    if (existingSignature) {
      setSignature(existingSignature);
      setHasSignature(true);
      setIsEditing(false);
    }
  };

  // Show completed signature view
  if (signature && !isEditing) {
    return (
      <Card className="border-green-500/50 bg-green-50/50 dark:bg-green-950/20">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-green-500 flex items-center justify-center">
                <Check className="h-4 w-4 text-white" />
              </div>
              <div>
                <p className="font-medium text-sm">Firma acquisita</p>
                <p className="text-xs text-muted-foreground">{signerName}</p>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => setIsEditing(true)}
              disabled={disabled}
            >
              Modifica
            </Button>
          </div>
          
          <div className="border rounded-lg p-2 bg-white">
            <img 
              src={signature} 
              alt="Firma cliente" 
              className="h-16 mx-auto object-contain"
            />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card ref={containerRef} className="overflow-hidden">
      <CardContent className="p-3 sm:p-4 space-y-3">
        {/* Header - Compact for mobile */}
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <PenTool className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-sm sm:text-base">Firma Cliente</h3>
            <p className="text-[11px] sm:text-xs text-muted-foreground truncate">Tocca per confermare l'intervento</p>
          </div>
        </div>

        {/* Signer name input - Touch optimized */}
        <div className="relative">
          <User className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
            placeholder="Nome e cognome"
            disabled={disabled}
            className="pl-9 sm:pl-10 h-11 sm:h-12 text-sm sm:text-base"
          />
        </div>

        {/* Canvas area */}
        <div 
          className={cn(
            "relative rounded-xl overflow-hidden transition-all",
            signerName.trim() 
              ? "border-2 border-primary/30 bg-gradient-to-b from-slate-50 to-white" 
              : "border-2 border-dashed border-muted bg-muted/30"
          )}
        >
          <canvas
            ref={canvasRef}
            width={canvasSize.width}
            height={canvasSize.height}
            className={cn(
              "w-full cursor-crosshair touch-none",
              (disabled || !signerName.trim()) && "opacity-50 cursor-not-allowed"
            )}
            style={{ height: canvasSize.height }}
          />
          
          {/* Signature line */}
          <div className="absolute bottom-6 left-6 right-6 border-b-2 border-gray-300" />
          
          {/* X marker */}
          <div className="absolute bottom-4 left-3 text-xl text-gray-300">✕</div>

          {/* Placeholder text */}
          {!hasSignature && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <p className={cn(
                "text-sm",
                signerName.trim() ? "text-muted-foreground/60" : "text-muted-foreground/40"
              )}>
                {signerName.trim() ? "Tocca per firmare" : "Inserisci prima il nome"}
              </p>
            </div>
          )}
        </div>

        {/* Action buttons - Mobile optimized */}
        <div className="flex gap-2">
          {hasSignature && (
            <Button
              variant="outline"
              size="lg"
              className="flex-1 h-11 sm:h-12 text-sm"
              onClick={clearSignature}
              disabled={disabled}
            >
              <X className="h-4 w-4 mr-1.5" />
              <span className="hidden xs:inline">Cancella</span>
              <span className="xs:hidden">✕</span>
            </Button>
          )}
          
          <Button
            size="lg"
            className={cn(
              "h-11 sm:h-12 text-sm transition-all",
              hasSignature ? "flex-1" : "w-full"
            )}
            onClick={saveSignature}
            disabled={disabled || !hasSignature || !signerName.trim()}
          >
            <Check className="h-4 w-4 mr-1.5" />
            Conferma
          </Button>
        </div>

        {existingSignature && isEditing && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={handleReset}
          >
            <X className="h-4 w-4 mr-2" />
            Annulla modifiche
          </Button>
        )}

        <p className="text-[10px] sm:text-xs text-center text-muted-foreground">
          La firma conferma l'intervento
        </p>
      </CardContent>
    </Card>
  );
}
