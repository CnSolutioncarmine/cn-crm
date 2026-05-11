import { useRef, useEffect, useCallback } from "react";
import { Canvas, FabricImage } from "fabric";
import { initCanvas, drawGrid, enableSnap } from "./utils/fabricHelpers";

interface PdfEditorCanvasProps {
  width: number;
  height: number;
  zoom: number;
  showGrid: boolean;
  snapEnabled: boolean;
  background?: string;
  onCanvasReady: (canvas: Canvas) => void;
  onSelectionChange: (hasSelection: boolean) => void;
  onObjectModified: () => void;
}

export function PdfEditorCanvas({
  width, height, zoom, showGrid, snapEnabled,
  background, onCanvasReady, onSelectionChange, onObjectModified,
}: PdfEditorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);

  useEffect(() => {
    if (!canvasRef.current || fabricRef.current) return;

    const canvas = initCanvas(canvasRef.current, width, height);
    fabricRef.current = canvas;

    canvas.on("selection:created", () => onSelectionChange(true));
    canvas.on("selection:updated", () => onSelectionChange(true));
    canvas.on("selection:cleared", () => onSelectionChange(false));
    canvas.on("object:modified", () => onObjectModified());

    onCanvasReady(canvas);

    return () => {
      canvas.dispose();
      fabricRef.current = null;
    };
  }, []);

  // Update dimensions
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.setDimensions({ width, height });
    canvas.renderAll();
  }, [width, height]);

  // Grid
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    drawGrid(canvas, showGrid);
  }, [showGrid, width, height]);

  // Snap
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    // Re-enable snap by removing old and adding new listener
    canvas.off("object:moving");
    enableSnap(canvas, snapEnabled);
  }, [snapEnabled]);

  // Background
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !background) return;

    FabricImage.fromURL(background).then((img) => {
      img.scaleToWidth(width);
      img.scaleToHeight(height);
      canvas.set("backgroundImage", img);
      canvas.renderAll();
    });
  }, [background, width, height]);

  return (
    <div
      className="relative overflow-auto flex items-center justify-center bg-muted/50 flex-1"
      style={{ minHeight: 0 }}
    >
      <div
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: "center center",
          boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
        }}
      >
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
