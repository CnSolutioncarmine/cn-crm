import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Undo2, Redo2, ZoomIn, ZoomOut, Grid3X3, Save, Download,
  AlignHorizontalJustifyCenter, AlignVerticalJustifyCenter,
  AlignStartHorizontal, AlignEndHorizontal, AlignStartVertical, AlignEndVertical,
  Trash2, Copy, Lock, Unlock, ArrowUp, ArrowDown, Eye,
} from "lucide-react";

interface PdfEditorToolbarProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onExport: () => void;
  onPreview: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onToggleLock: () => void;
  onAlign: (alignment: string) => void;
  hasSelection: boolean;
  isLocked: boolean;
  isSaving: boolean;
}

export function PdfEditorToolbar({
  zoom, onZoomIn, onZoomOut,
  showGrid, onToggleGrid,
  snapEnabled, onToggleSnap,
  canUndo, canRedo, onUndo, onRedo,
  onSave, onExport, onPreview,
  onDelete, onDuplicate,
  onBringForward, onSendBackward, onToggleLock,
  onAlign, hasSelection, isLocked, isSaving,
}: PdfEditorToolbarProps) {
  const ToolBtn = ({ icon: Icon, label, onClick, disabled, active }: {
    icon: any; label: string; onClick: () => void; disabled?: boolean; active?: boolean;
  }) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant={active ? "secondary" : "ghost"}
          size="icon"
          className="h-8 w-8"
          onClick={onClick}
          disabled={disabled}
        >
          <Icon className="h-4 w-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom"><p>{label}</p></TooltipContent>
    </Tooltip>
  );

  return (
    <div className="flex items-center gap-1 px-3 py-1.5 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      {/* Undo/Redo */}
      <ToolBtn icon={Undo2} label="Annulla (Ctrl+Z)" onClick={onUndo} disabled={!canUndo} />
      <ToolBtn icon={Redo2} label="Ripristina (Ctrl+Y)" onClick={onRedo} disabled={!canRedo} />

      <Separator orientation="vertical" className="h-6 mx-1" />

      {/* Zoom */}
      <ToolBtn icon={ZoomOut} label="Zoom -" onClick={onZoomOut} />
      <span className="text-xs font-mono w-12 text-center text-muted-foreground">{Math.round(zoom * 100)}%</span>
      <ToolBtn icon={ZoomIn} label="Zoom +" onClick={onZoomIn} />

      <Separator orientation="vertical" className="h-6 mx-1" />

      {/* Grid & Snap */}
      <ToolBtn icon={Grid3X3} label="Griglia" onClick={onToggleGrid} active={showGrid} />
      <Button
        variant={snapEnabled ? "secondary" : "ghost"}
        size="sm"
        className="h-8 text-xs px-2"
        onClick={onToggleSnap}
      >
        Snap
      </Button>

      <Separator orientation="vertical" className="h-6 mx-1" />

      {/* Alignment */}
      <ToolBtn icon={AlignStartHorizontal} label="Allinea a sinistra" onClick={() => onAlign("left")} disabled={!hasSelection} />
      <ToolBtn icon={AlignHorizontalJustifyCenter} label="Allinea al centro" onClick={() => onAlign("center")} disabled={!hasSelection} />
      <ToolBtn icon={AlignEndHorizontal} label="Allinea a destra" onClick={() => onAlign("right")} disabled={!hasSelection} />
      <ToolBtn icon={AlignStartVertical} label="Allinea in alto" onClick={() => onAlign("top")} disabled={!hasSelection} />
      <ToolBtn icon={AlignVerticalJustifyCenter} label="Allinea al centro V" onClick={() => onAlign("middle")} disabled={!hasSelection} />
      <ToolBtn icon={AlignEndVertical} label="Allinea in basso" onClick={() => onAlign("bottom")} disabled={!hasSelection} />

      <Separator orientation="vertical" className="h-6 mx-1" />

      {/* Object actions */}
      <ToolBtn icon={ArrowUp} label="Porta avanti" onClick={onBringForward} disabled={!hasSelection} />
      <ToolBtn icon={ArrowDown} label="Porta dietro" onClick={onSendBackward} disabled={!hasSelection} />
      <ToolBtn icon={isLocked ? Unlock : Lock} label={isLocked ? "Sblocca" : "Blocca"} onClick={onToggleLock} disabled={!hasSelection} />
      <ToolBtn icon={Copy} label="Duplica" onClick={onDuplicate} disabled={!hasSelection} />
      <ToolBtn icon={Trash2} label="Elimina" onClick={onDelete} disabled={!hasSelection} />

      <div className="flex-1" />

      {/* Actions */}
      <ToolBtn icon={Eye} label="Anteprima" onClick={onPreview} />
      <Button variant="outline" size="sm" className="h-8 text-xs" onClick={onExport}>
        <Download className="h-3.5 w-3.5 mr-1" />
        Esporta
      </Button>
      <Button size="sm" className="h-8 text-xs" onClick={onSave} disabled={isSaving}>
        <Save className="h-3.5 w-3.5 mr-1" />
        {isSaving ? "Salvo..." : "Salva"}
      </Button>
    </div>
  );
}
