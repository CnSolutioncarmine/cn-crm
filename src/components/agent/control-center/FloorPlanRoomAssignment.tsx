import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload, Save, Trash2, Move, ImageOff } from "lucide-react";
import { toast } from "sonner";

export interface FloorPlanDevice {
  id: string;
  label: string;
  brand?: string | null;
  model?: string | null;
  /** 0..1 percentage coordinates */
  x?: number;
  y?: number;
  category?: string;
}

interface Props {
  devices: FloorPlanDevice[];
  initialImageUrl?: string | null;
  onSave?: (data: { imageDataUrl: string | null; positions: Record<string, { x: number; y: number }> }) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  printer: "bg-blue-500",
  voip: "bg-violet-500",
  camera: "bg-amber-500",
  ups: "bg-rose-500",
  nas: "bg-emerald-500",
  switch: "bg-cyan-500",
  default: "bg-primary",
};

/**
 * Floor Plan room assignment — upload an image, drag & drop devices on it,
 * persist normalized (0..1) coordinates via onSave.
 */
export function FloorPlanRoomAssignment({ devices, initialImageUrl, onSave }: Props) {
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl || null);
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>(() => {
    const init: Record<string, { x: number; y: number }> = {};
    for (const d of devices) {
      if (d.x != null && d.y != null) init[d.id] = { x: d.x, y: d.y };
    }
    return init;
  });
  const [dragId, setDragId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!dragId || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      setPositions((p) => ({ ...p, [dragId]: { x, y } }));
      setDirty(true);
    }
    function onMouseUp() { setDragId(null); }
    if (dragId) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
      return () => {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };
    }
  }, [dragId]);

  function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Immagine troppo grande (max 5 MB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageUrl(String(reader.result));
      setDirty(true);
    };
    reader.readAsDataURL(file);
  }

  function clearImage() {
    setImageUrl(null);
    setPositions({});
    setDirty(true);
  }

  function save() {
    onSave?.({ imageDataUrl: imageUrl, positions });
    setDirty(false);
    toast.success("Planimetria e posizioni salvate");
  }

  // Devices not yet placed
  const unplaced = devices.filter((d) => !positions[d.id]);

  function addDeviceToCenter(id: string) {
    setPositions((p) => ({ ...p, [id]: { x: 0.5, y: 0.5 } }));
    setDirty(true);
  }

  return (
    <Card>
      <CardHeader className="pb-3 flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="text-sm flex items-center gap-2">
            <Move className="h-4 w-4 text-primary" />
            Planimetria — assegnazione dispositivi
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Carica una mappa, trascina i dispositivi nelle stanze corrispondenti
          </p>
        </div>
        <div className="flex gap-2">
          <label>
            <input type="file" accept="image/*" className="hidden" onChange={onUpload} />
            <Button variant="outline" size="sm" asChild>
              <span><Upload className="h-3.5 w-3.5 mr-2" />Carica</span>
            </Button>
          </label>
          {imageUrl && (
            <Button variant="ghost" size="sm" onClick={clearImage}>
              <Trash2 className="h-3.5 w-3.5 mr-2" />Reset
            </Button>
          )}
          <Button size="sm" onClick={save} disabled={!dirty}>
            <Save className="h-3.5 w-3.5 mr-2" />Salva
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          ref={containerRef}
          className="relative w-full aspect-[16/10] rounded-md border-2 border-dashed bg-muted/20 overflow-hidden select-none"
          style={imageUrl ? { backgroundImage: `url(${imageUrl})`, backgroundSize: "contain", backgroundPosition: "center", backgroundRepeat: "no-repeat" } : {}}
        >
          {!imageUrl && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
              <ImageOff className="h-12 w-12 mb-2" />
              <p className="text-sm">Carica una planimetria per iniziare</p>
            </div>
          )}
          {Object.entries(positions).map(([id, pos]) => {
            const d = devices.find((x) => x.id === id);
            if (!d) return null;
            const color = CATEGORY_COLORS[d.category || "default"] || CATEGORY_COLORS.default;
            return (
              <div
                key={id}
                onMouseDown={() => setDragId(id)}
                className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-move group ${dragId === id ? "z-20" : "z-10"}`}
                style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }}
              >
                <div className={`h-6 w-6 rounded-full ${color} ring-2 ring-background shadow-md flex items-center justify-center text-[10px] text-white font-bold`}>
                  {d.label.charAt(0).toUpperCase()}
                </div>
                <div className="absolute left-1/2 top-full mt-1 -translate-x-1/2 px-1.5 py-0.5 rounded bg-popover text-popover-foreground text-[10px] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none border shadow-sm">
                  {d.label}
                </div>
              </div>
            );
          })}
        </div>

        {imageUrl && unplaced.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Dispositivi non posizionati ({unplaced.length}) · clicca per piazzarli al centro
            </p>
            <div className="flex flex-wrap gap-1.5">
              {unplaced.map((d) => {
                const color = CATEGORY_COLORS[d.category || "default"] || CATEGORY_COLORS.default;
                return (
                  <button
                    key={d.id}
                    onClick={() => addDeviceToCenter(d.id)}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded border hover:bg-muted text-xs transition-colors"
                  >
                    <span className={`h-2 w-2 rounded-full ${color}`} />
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {Object.keys(positions).length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground border-t pt-2">
            <Badge variant="outline" className="text-[10px]">
              {Object.keys(positions).length} dispositivi piazzati
            </Badge>
            <span>Trascina i pin per modificarne la posizione</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
