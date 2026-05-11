import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PdfStyleConfig } from "@/types/pdfTemplate";

interface PdfStylePanelProps {
  styleConfig: PdfStyleConfig;
  onChange: (config: PdfStyleConfig) => void;
}

export function PdfStylePanel({ styleConfig, onChange }: PdfStylePanelProps) {
  const handleColorChange = (key: keyof PdfStyleConfig, value: string) => {
    onChange({ ...styleConfig, [key]: value });
  };

  const handleFontSizeChange = (key: keyof PdfStyleConfig["fontSize"], value: number) => {
    onChange({ 
      ...styleConfig, 
      fontSize: { ...styleConfig.fontSize, [key]: value } 
    });
  };

  return (
    <div className="space-y-6">
      {/* Colors */}
      <div className="space-y-3">
        <h4 className="font-semibold text-sm">Colori</h4>
        
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Primario</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={styleConfig.primaryColor}
                onChange={(e) => handleColorChange("primaryColor", e.target.value)}
                className="w-10 h-8 p-1 cursor-pointer"
              />
              <Input
                value={styleConfig.primaryColor}
                onChange={(e) => handleColorChange("primaryColor", e.target.value)}
                className="h-8 text-xs flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Secondario</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={styleConfig.secondaryColor}
                onChange={(e) => handleColorChange("secondaryColor", e.target.value)}
                className="w-10 h-8 p-1 cursor-pointer"
              />
              <Input
                value={styleConfig.secondaryColor}
                onChange={(e) => handleColorChange("secondaryColor", e.target.value)}
                className="h-8 text-xs flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Testo</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={styleConfig.textColor}
                onChange={(e) => handleColorChange("textColor", e.target.value)}
                className="w-10 h-8 p-1 cursor-pointer"
              />
              <Input
                value={styleConfig.textColor}
                onChange={(e) => handleColorChange("textColor", e.target.value)}
                className="h-8 text-xs flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Secondario</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={styleConfig.mutedColor}
                onChange={(e) => handleColorChange("mutedColor", e.target.value)}
                className="w-10 h-8 p-1 cursor-pointer"
              />
              <Input
                value={styleConfig.mutedColor}
                onChange={(e) => handleColorChange("mutedColor", e.target.value)}
                className="h-8 text-xs flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Sfondo Header</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={styleConfig.headerBgColor}
                onChange={(e) => handleColorChange("headerBgColor", e.target.value)}
                className="w-10 h-8 p-1 cursor-pointer"
              />
              <Input
                value={styleConfig.headerBgColor}
                onChange={(e) => handleColorChange("headerBgColor", e.target.value)}
                className="h-8 text-xs flex-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Bordi</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={styleConfig.borderColor}
                onChange={(e) => handleColorChange("borderColor", e.target.value)}
                className="w-10 h-8 p-1 cursor-pointer"
              />
              <Input
                value={styleConfig.borderColor}
                onChange={(e) => handleColorChange("borderColor", e.target.value)}
                className="h-8 text-xs flex-1"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Typography */}
      <div className="space-y-3">
        <h4 className="font-semibold text-sm">Tipografia</h4>
        
        <div>
          <Label className="text-xs">Font</Label>
          <Select 
            value={styleConfig.fontFamily} 
            onValueChange={(value) => onChange({ ...styleConfig, fontFamily: value as "helvetica" | "times" | "courier" })}
          >
            <SelectTrigger className="h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="helvetica">Helvetica (Sans-serif)</SelectItem>
              <SelectItem value="times">Times (Serif)</SelectItem>
              <SelectItem value="courier">Courier (Monospace)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Titolo (pt)</Label>
            <Input
              type="number"
              value={styleConfig.fontSize.title}
              onChange={(e) => handleFontSizeChange("title", Number(e.target.value))}
              className="h-8"
              min={8}
              max={24}
            />
          </div>
          <div>
            <Label className="text-xs">Intestazione (pt)</Label>
            <Input
              type="number"
              value={styleConfig.fontSize.header}
              onChange={(e) => handleFontSizeChange("header", Number(e.target.value))}
              className="h-8"
              min={6}
              max={18}
            />
          </div>
          <div>
            <Label className="text-xs">Corpo (pt)</Label>
            <Input
              type="number"
              value={styleConfig.fontSize.body}
              onChange={(e) => handleFontSizeChange("body", Number(e.target.value))}
              className="h-8"
              min={6}
              max={14}
            />
          </div>
          <div>
            <Label className="text-xs">Piccolo (pt)</Label>
            <Input
              type="number"
              value={styleConfig.fontSize.small}
              onChange={(e) => handleFontSizeChange("small", Number(e.target.value))}
              className="h-8"
              min={5}
              max={10}
            />
          </div>
        </div>
      </div>

      {/* Preview */}
      <div className="space-y-3">
        <h4 className="font-semibold text-sm">Anteprima Colori</h4>
        <div className="grid grid-cols-3 gap-2">
          <div 
            className="h-12 rounded-lg flex items-center justify-center text-white text-xs font-medium"
            style={{ backgroundColor: styleConfig.primaryColor }}
          >
            Primario
          </div>
          <div 
            className="h-12 rounded-lg flex items-center justify-center text-white text-xs font-medium"
            style={{ backgroundColor: styleConfig.secondaryColor }}
          >
            Secondario
          </div>
          <div 
            className="h-12 rounded-lg flex items-center justify-center text-xs font-medium border"
            style={{ 
              backgroundColor: styleConfig.headerBgColor,
              color: styleConfig.textColor,
              borderColor: styleConfig.borderColor,
            }}
          >
            Header
          </div>
        </div>
      </div>
    </div>
  );
}
