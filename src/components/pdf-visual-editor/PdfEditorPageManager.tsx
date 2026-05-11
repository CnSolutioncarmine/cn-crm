import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Plus, Copy, Trash2, FileUp } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PageInfo {
  id: string;
  width: number;
  height: number;
  orientation: "portrait" | "landscape";
  format: "a4" | "a3" | "letter";
  background?: string; // data URL from imported PDF
}

interface PdfEditorPageManagerProps {
  pages: PageInfo[];
  currentPage: number;
  onSelectPage: (index: number) => void;
  onAddPage: () => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onImportPdf: () => void;
}

export function PdfEditorPageManager({
  pages,
  currentPage,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onImportPdf,
}: PdfEditorPageManagerProps) {
  return (
    <div className="border-t bg-muted/30 px-3 py-2">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-medium text-muted-foreground">Pagine</span>
        <div className="flex-1" />
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onImportPdf} title="Importa PDF">
          <FileUp className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onAddPage} title="Aggiungi pagina">
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>

      <ScrollArea className="w-full">
        <div className="flex items-center gap-2 pb-1">
          {pages.map((page, index) => (
            <div
              key={page.id}
              className={cn(
                "group relative shrink-0 cursor-pointer rounded border-2 bg-white transition-all",
                index === currentPage
                  ? "border-primary shadow-sm"
                  : "border-transparent hover:border-muted-foreground/30"
              )}
              style={{
                width: 48,
                height: page.orientation === "landscape" ? 34 : 68,
              }}
              onClick={() => onSelectPage(index)}
            >
              {page.background && (
                <img
                  src={page.background}
                  alt={`Pagina ${index + 1}`}
                  className="absolute inset-0 w-full h-full object-cover rounded"
                />
              )}
              <span className="absolute bottom-0 left-0 right-0 text-[8px] text-center bg-black/50 text-white rounded-b">
                {index + 1}
              </span>

              <div className="absolute -top-1 -right-1 hidden group-hover:flex gap-0.5">
                <button
                  className="h-4 w-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center"
                  onClick={(e) => { e.stopPropagation(); onDuplicatePage(index); }}
                  title="Duplica"
                >
                  <Copy className="h-2.5 w-2.5" />
                </button>
                {pages.length > 1 && (
                  <button
                    className="h-4 w-4 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"
                    onClick={(e) => { e.stopPropagation(); onDeletePage(index); }}
                    title="Elimina"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}
