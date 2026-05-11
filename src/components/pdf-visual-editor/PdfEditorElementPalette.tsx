import { useState } from "react";
import { ELEMENT_PALETTE, type ElementType } from "./elements/elementFactory";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Type, AlignLeft, FileText, Square, Circle, Minus, Image,
  TextCursorInput, CheckSquare, PenTool, Calendar, Database, Search,
} from "lucide-react";

const ICON_MAP: Record<string, any> = {
  Type, AlignLeft, FileText, Square, Circle, Minus, Image,
  TextCursorInput, CheckSquare, PenTool, Calendar, Database,
};

interface PdfEditorElementPaletteProps {
  onAddElement: (type: ElementType) => void;
}

export function PdfEditorElementPalette({ onAddElement }: PdfEditorElementPaletteProps) {
  const [search, setSearch] = useState("");

  const categories = ELEMENT_PALETTE.reduce<Record<string, typeof ELEMENT_PALETTE>>((acc, el) => {
    if (!acc[el.category]) acc[el.category] = [];
    acc[el.category].push(el);
    return acc;
  }, {});

  const filteredCategories = Object.entries(categories)
    .map(([cat, elements]) => ({
      cat,
      elements: elements.filter(
        (e) => !search || e.label.toLowerCase().includes(search.toLowerCase())
      ),
    }))
    .filter((c) => c.elements.length > 0);

  return (
    <div className="w-56 border-r bg-background flex flex-col h-full">
      <div className="p-3 border-b">
        <h3 className="font-semibold text-sm mb-2">Elementi</h3>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Cerca..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-4">
          {filteredCategories.map(({ cat, elements }) => (
            <div key={cat}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 px-1">
                {cat}
              </p>
              <div className="grid grid-cols-2 gap-1">
                {elements.map((el) => {
                  const Icon = ICON_MAP[el.icon] || FileText;
                  return (
                    <Button
                      key={el.type}
                      variant="outline"
                      className="h-auto py-2 px-2 flex flex-col items-center gap-1 text-[10px] font-normal hover:bg-accent"
                      onClick={() => onAddElement(el.type)}
                    >
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span className="truncate w-full text-center">{el.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
