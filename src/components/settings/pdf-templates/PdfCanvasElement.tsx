import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import { 
  GripVertical, 
  Trash2, 
  Settings,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { PdfTemplateElement, PdfStyleConfig, ModuleType } from "@/types/pdfTemplate";
import { cn } from "@/lib/utils";

interface PdfCanvasElementProps {
  element: PdfTemplateElement;
  onUpdate: (id: string, updates: Partial<PdfTemplateElement>) => void;
  onDelete: (id: string) => void;
  styleConfig: PdfStyleConfig;
}

export function PdfCanvasElement({ element, onUpdate, onDelete, styleConfig }: PdfCanvasElementProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: element.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const renderPreview = () => {
    const variant = element.config?.variant as string;
    const title = element.config?.title as string;
    const content = element.config?.content as string;

    switch (element.type) {
      case "header":
        return (
          <div 
            className="p-4 rounded-lg"
            style={{ backgroundColor: styleConfig.headerBgColor }}
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-8 bg-primary/20 rounded flex items-center justify-center text-xs">
                LOGO
              </div>
              <div className="flex-1">
                <div className="font-bold" style={{ color: styleConfig.primaryColor }}>
                  {"{{company.name}}"}
                </div>
                <div className="text-xs" style={{ color: styleConfig.mutedColor }}>
                  {variant === "contract_header" ? "CONTRATTO N. {{contract.contract_number}}" : "{{company.address}}"}
                </div>
              </div>
              {variant === "contract_header" && (
                <div className="text-right text-xs" style={{ color: styleConfig.mutedColor }}>
                  Data: {"{{today}}"}
                </div>
              )}
            </div>
          </div>
        );
      
      case "section":
        return (
          <div className="space-y-2">
            <div 
              className="font-semibold text-sm border-b pb-1 flex items-center gap-2"
              style={{ 
                color: styleConfig.primaryColor,
                borderColor: styleConfig.borderColor,
              }}
            >
              {title || element.label}
              {variant === "unfair_clauses" && (
                <span className="text-xs font-normal" style={{ color: styleConfig.mutedColor }}>
                  (Doppia Firma)
                </span>
              )}
            </div>
            <div 
              className="text-xs whitespace-pre-line"
              style={{ color: styleConfig.textColor }}
            >
              {content ? (
                content.split('\n').slice(0, 4).map((line, i) => (
                  <div key={i} className="py-0.5">{line || '\u00A0'}</div>
                ))
              ) : (
                "Contenuto della sezione..."
              )}
              {content && content.split('\n').length > 4 && (
                <div className="text-muted-foreground italic">...altri campi</div>
              )}
            </div>
          </div>
        );
      
      case "table":
        const columns = element.config?.columns as Array<{ key: string; label: string; width?: number }>;
        return (
          <div className="border rounded" style={{ borderColor: styleConfig.borderColor }}>
            <div 
              className="px-2 py-1 border-b font-medium text-xs"
              style={{ 
                backgroundColor: styleConfig.headerBgColor,
                borderColor: styleConfig.borderColor,
              }}
            >
              {title || element.label}
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: styleConfig.headerBgColor }}>
                  {columns ? columns.slice(0, 4).map((col, i) => (
                    <th key={i} className="p-2 text-left">{col.label}</th>
                  )) : (
                    <>
                      <th className="p-2 text-left">Colonna 1</th>
                      <th className="p-2 text-left">Colonna 2</th>
                      <th className="p-2 text-left">Colonna 3</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {columns ? columns.slice(0, 4).map((col, i) => (
                    <td key={i} className="p-2 border-t" style={{ borderColor: styleConfig.borderColor }}>
                      {variant === "machines_table" ? `{{machine.${col.key}}}` : `Dato ${i + 1}`}
                    </td>
                  )) : (
                    <>
                      <td className="p-2 border-t" style={{ borderColor: styleConfig.borderColor }}>Dato 1</td>
                      <td className="p-2 border-t" style={{ borderColor: styleConfig.borderColor }}>Dato 2</td>
                      <td className="p-2 border-t" style={{ borderColor: styleConfig.borderColor }}>Dato 3</td>
                    </>
                  )}
                </tr>
              </tbody>
            </table>
          </div>
        );
      
      case "text":
        return (
          <div className="space-y-1">
            {title && (
              <div 
                className="font-medium text-sm"
                style={{ color: styleConfig.primaryColor }}
              >
                {title}
              </div>
            )}
            <div 
              className="text-xs p-2 bg-muted/30 rounded whitespace-pre-line"
              style={{ color: styleConfig.textColor }}
            >
              {content || "Testo personalizzabile..."}
            </div>
          </div>
        );
      
      case "signature":
        const fields = element.config?.fields as string[];
        const labels = element.config?.labels as string[];
        const layout = element.config?.layout as string;
        const signatureTitle = title || "FIRMA E TIMBRO DEL CLIENTE";
        const subtitle = element.config?.subtitle as string;
        
        return (
          <div 
            className="p-4 rounded-lg border-2 border-dashed"
            style={{ borderColor: styleConfig.primaryColor }}
          >
            <div className="font-semibold text-sm mb-1">{signatureTitle}</div>
            {subtitle && (
              <div className="text-xs mb-3" style={{ color: styleConfig.mutedColor }}>
                {subtitle}
              </div>
            )}
            <div className={cn("gap-6", layout === "horizontal" ? "flex" : "space-y-4")}>
              {(fields || ["signature", "date"]).slice(0, 3).map((field, i) => (
                <div key={i} className="flex-1 min-w-[100px]">
                  <div className="border-b mb-1 h-6" style={{ borderColor: styleConfig.textColor }}></div>
                  <div className="text-xs" style={{ color: styleConfig.mutedColor }}>
                    {labels?.[i] || (field === "signature" ? "Firma" : field === "date" ? "Data" : field === "stamp" ? "Timbro" : field)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      
      case "spacer":
        const isPageBreak = element.config?.pageBreak;
        return isPageBreak ? (
          <div className="border-t-2 border-dashed py-2 text-center" style={{ borderColor: styleConfig.primaryColor }}>
            <span className="text-xs bg-background px-2" style={{ color: styleConfig.mutedColor }}>
              ─ Nuova Pagina ─
            </span>
          </div>
        ) : (
          <div 
            className="border-t my-2" 
            style={{ borderColor: styleConfig.borderColor }}
          />
        );
      
      case "image":
        return (
          <div 
            className="h-20 bg-muted/30 rounded flex items-center justify-center"
            style={{ borderColor: styleConfig.borderColor }}
          >
            <span className="text-muted-foreground text-sm">Immagine</span>
          </div>
        );
      
      default:
        return (
          <div className="p-2 bg-muted rounded text-sm">
            {element.label}
          </div>
        );
    }
  };

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          "group relative mb-2 rounded-lg border bg-card transition-all",
          isDragging && "opacity-50 ring-2 ring-primary z-50",
          isExpanded && "ring-1 ring-primary"
        )}
      >
        {/* Drag Handle & Actions */}
        <div className="flex items-center gap-2 p-2 border-b bg-muted/30">
          <button
            {...attributes}
            {...listeners}
            className="cursor-grab p-1 hover:bg-muted rounded"
          >
            <GripVertical className="h-4 w-4 text-muted-foreground" />
          </button>
          <span className="flex-1 text-sm font-medium truncate">{element.label}</span>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                {isExpanded ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <Settings className="h-3 w-3" />
                )}
              </Button>
            </CollapsibleTrigger>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7 text-destructive hover:text-destructive"
              onClick={() => onDelete(element.id)}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>

        {/* Preview */}
        <div className="p-3">
          {renderPreview()}
        </div>

        {/* Settings Collapsible */}
        <CollapsibleContent>
          <div className="p-3 border-t bg-muted/20 space-y-3">
            <div>
              <Label className="text-xs">Etichetta</Label>
              <Input
                value={element.label}
                onChange={(e) => onUpdate(element.id, { label: e.target.value })}
                className="h-8 text-sm"
              />
            </div>
            
            {element.type === "text" && (
              <div>
                <Label className="text-xs">Contenuto</Label>
                <Textarea
                  value={(element.config?.content as string) || ""}
                  onChange={(e) => onUpdate(element.id, { 
                    config: { ...element.config, content: e.target.value } 
                  })}
                  className="text-sm"
                  rows={3}
                />
              </div>
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}
