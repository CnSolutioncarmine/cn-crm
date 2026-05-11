import { useEffect, useState } from "react";
import { FabricObject, Textbox } from "fabric";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight,
} from "lucide-react";

interface PdfEditorPropertiesPanelProps {
  selectedObject: FabricObject | null;
  onUpdate: () => void;
}

export function PdfEditorPropertiesPanel({ selectedObject, onUpdate }: PdfEditorPropertiesPanelProps) {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    forceUpdate((n) => n + 1);
  }, [selectedObject]);

  if (!selectedObject) {
    return (
      <div className="w-64 border-l bg-background flex items-center justify-center p-6">
        <p className="text-sm text-muted-foreground text-center">
          Seleziona un elemento per modificarne le proprietà
        </p>
      </div>
    );
  }

  const isText = selectedObject instanceof Textbox;
  const obj = selectedObject;

  const updateProp = (key: string, value: any) => {
    obj.set(key as any, value);
    obj.setCoords();
    obj.canvas?.renderAll();
    onUpdate();
    forceUpdate((n) => n + 1);
  };

  return (
    <div className="w-64 border-l bg-background flex flex-col h-full">
      <div className="p-3 border-b">
        <h3 className="font-semibold text-sm">Proprietà</h3>
        <p className="text-[10px] text-muted-foreground mt-0.5">
          {obj.type || "Oggetto"}
        </p>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {/* Posizione */}
          <Section title="Posizione">
            <div className="grid grid-cols-2 gap-2">
              <PropInput label="X" value={Math.round(obj.left ?? 0)} onChange={(v) => updateProp("left", Number(v))} type="number" />
              <PropInput label="Y" value={Math.round(obj.top ?? 0)} onChange={(v) => updateProp("top", Number(v))} type="number" />
              <PropInput label="L" value={Math.round((obj.width ?? 0) * (obj.scaleX ?? 1))} onChange={(v) => {
                const w = Number(v);
                updateProp("scaleX", w / (obj.width ?? 1));
              }} type="number" />
              <PropInput label="A" value={Math.round((obj.height ?? 0) * (obj.scaleY ?? 1))} onChange={(v) => {
                const h = Number(v);
                updateProp("scaleY", h / (obj.height ?? 1));
              }} type="number" />
            </div>
          </Section>

          {/* Rotazione */}
          <Section title="Rotazione">
            <PropInput label="°" value={Math.round(obj.angle ?? 0)} onChange={(v) => updateProp("angle", Number(v))} type="number" />
          </Section>

          {/* Testo */}
          {isText && (
            <>
              <Separator />
              <Section title="Testo">
                <div className="space-y-2">
                  <Select
                    value={(obj as Textbox).fontFamily || "Helvetica"}
                    onValueChange={(v) => updateProp("fontFamily", v)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Helvetica">Helvetica</SelectItem>
                      <SelectItem value="Times New Roman">Times New Roman</SelectItem>
                      <SelectItem value="Courier New">Courier New</SelectItem>
                      <SelectItem value="Arial">Arial</SelectItem>
                      <SelectItem value="Georgia">Georgia</SelectItem>
                    </SelectContent>
                  </Select>

                  <div className="grid grid-cols-2 gap-2">
                    <PropInput
                      label="Dim."
                      value={(obj as Textbox).fontSize ?? 14}
                      onChange={(v) => updateProp("fontSize", Number(v))}
                      type="number"
                    />
                    <PropInput
                      label="Interl."
                      value={((obj as Textbox).lineHeight ?? 1.2).toFixed(1)}
                      onChange={(v) => updateProp("lineHeight", parseFloat(v))}
                      type="number"
                      step="0.1"
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant={(obj as Textbox).fontWeight === "bold" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateProp("fontWeight", (obj as Textbox).fontWeight === "bold" ? "normal" : "bold")}
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant={(obj as Textbox).fontStyle === "italic" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateProp("fontStyle", (obj as Textbox).fontStyle === "italic" ? "normal" : "italic")}
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant={(obj as Textbox).underline ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateProp("underline", !(obj as Textbox).underline)}
                    >
                      <Underline className="h-3.5 w-3.5" />
                    </Button>
                    <Separator orientation="vertical" className="h-5 mx-1" />
                    <Button
                      variant={(obj as Textbox).textAlign === "left" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateProp("textAlign", "left")}
                    >
                      <AlignLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant={(obj as Textbox).textAlign === "center" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateProp("textAlign", "center")}
                    >
                      <AlignCenter className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant={(obj as Textbox).textAlign === "right" ? "secondary" : "ghost"}
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateProp("textAlign", "right")}
                    >
                      <AlignRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Section>
            </>
          )}

          {/* Colori */}
          <Separator />
          <Section title="Colori">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label className="text-[10px] w-12">Riempi</Label>
                <input
                  type="color"
                  value={String(obj.fill || "#000000")}
                  onChange={(e) => updateProp("fill", e.target.value)}
                  className="w-8 h-8 rounded border cursor-pointer"
                />
                <Input
                  value={String(obj.fill || "")}
                  onChange={(e) => updateProp("fill", e.target.value)}
                  className="h-7 text-xs flex-1"
                />
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-[10px] w-12">Bordo</Label>
                <input
                  type="color"
                  value={String(obj.stroke || "#000000")}
                  onChange={(e) => updateProp("stroke", e.target.value)}
                  className="w-8 h-8 rounded border cursor-pointer"
                />
                <Input
                  value={String(obj.stroke || "")}
                  onChange={(e) => updateProp("stroke", e.target.value)}
                  className="h-7 text-xs flex-1"
                />
              </div>
              <PropInput
                label="Sp. bordo"
                value={obj.strokeWidth ?? 0}
                onChange={(v) => updateProp("strokeWidth", Number(v))}
                type="number"
              />
            </div>
          </Section>

          {/* Opacita */}
          <Section title="Opacità">
            <Slider
              value={[(obj.opacity ?? 1) * 100]}
              onValueChange={([v]) => updateProp("opacity", v / 100)}
              min={0}
              max={100}
              step={1}
            />
            <span className="text-[10px] text-muted-foreground">{Math.round((obj.opacity ?? 1) * 100)}%</span>
          </Section>
        </div>
      </ScrollArea>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">{title}</p>
      {children}
    </div>
  );
}

function PropInput({
  label, value, onChange, type = "text", step,
}: {
  label: string; value: string | number; onChange: (v: string) => void;
  type?: string; step?: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <Label className="text-[10px] text-muted-foreground w-6 shrink-0">{label}</Label>
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 text-xs"
        step={step}
      />
    </div>
  );
}
