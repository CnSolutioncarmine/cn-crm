import { sanitizeHtmlStrict } from '@/lib/sanitize';
import { useDroppable, useDraggable } from "@dnd-kit/core";
import { 
  SortableContext, 
  verticalListSortingStrategy,
  useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";
import { EmailBlock, TemplateSettings, DYNAMIC_VARIABLES } from "./types";
import { Trash2, GripVertical, Copy, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

interface SortableBlockProps {
  block: EmailBlock;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  isLocked?: boolean;
  previewMode: 'desktop' | 'mobile';
}

function SortableBlock({ 
  block, 
  isSelected, 
  onSelect, 
  onDelete, 
  onDuplicate,
  isLocked,
  previewMode 
}: SortableBlockProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: block.id, disabled: isLocked });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };

  // Check visibility settings
  if (previewMode === 'mobile' && block.settings.hideOnMobile) return null;
  if (previewMode === 'desktop' && block.settings.hideOnDesktop) return null;

  const renderBlockContent = () => {
    const { type, content, settings } = block;
    
    const baseStyle: React.CSSProperties = {
      textAlign: settings.alignment || 'left',
      padding: `${settings.padding || 16}px`,
      backgroundColor: settings.backgroundColor || 'transparent',
      color: settings.textColor || 'inherit',
      marginTop: settings.marginTop ? `${settings.marginTop}px` : undefined,
      marginBottom: settings.marginBottom ? `${settings.marginBottom}px` : undefined,
      borderRadius: settings.borderRadius ? `${settings.borderRadius}px` : undefined,
    };

    // Replace dynamic variables with example values for preview
    const replaceVariables = (text: string) => {
      let result = text;
      DYNAMIC_VARIABLES.forEach(v => {
        result = result.replace(new RegExp(`{{${v.key}}}`, 'g'), `<span class="bg-primary/20 text-primary px-1 rounded text-sm">${v.example}</span>`);
      });
      return result;
    };

    switch (type) {
      case 'text':
        return (
          <div style={baseStyle}>
            <p 
              className={cn(
                settings.fontSize === 'small' && 'text-sm',
                settings.fontSize === 'large' && 'text-lg',
                settings.fontWeight === 'bold' && 'font-bold'
              )}
              dangerouslySetInnerHTML={{ __html: sanitizeHtmlStrict(replaceVariables(content.text || '')) }}
            />
          </div>
        );
      
      case 'heading':
        return (
          <div style={baseStyle}>
            <h2 
              className="text-xl font-bold"
              dangerouslySetInnerHTML={{ __html: sanitizeHtmlStrict(replaceVariables(content.text || '')) }}
            />
          </div>
        );
      
      case 'image':
        return (
          <div style={baseStyle}>
            {content.imageUrl ? (
              <img 
                src={content.imageUrl} 
                alt={content.imageAlt || ''} 
                className="max-w-full h-auto mx-auto"
              />
            ) : (
              <div className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-8 text-center text-muted-foreground">
                <p>Clicca per aggiungere un'immagine</p>
              </div>
            )}
          </div>
        );
      
      case 'button':
        return (
          <div style={{ ...baseStyle, textAlign: settings.alignment || 'center' }}>
            <a 
              href={content.buttonUrl || '#'}
              className="inline-block px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
              style={{ borderRadius: settings.borderRadius || 8 }}
            >
              {content.buttonText || 'Clicca qui'}
            </a>
          </div>
        );
      
      case 'divider':
        return (
          <div style={baseStyle}>
            <hr className="border-border" />
          </div>
        );
      
      case 'spacer':
        return (
          <div style={{ height: settings.padding || 32 }} className="bg-muted/20" />
        );
      
      case 'highlight-box':
        return (
          <div 
            style={baseStyle}
            className="border-l-4 border-warning"
          >
            <p dangerouslySetInnerHTML={{ __html: sanitizeHtmlStrict(replaceVariables(content.text || '')) }} />
          </div>
        );
      
      case 'two-columns':
        return (
          <div style={baseStyle}>
            <div className={cn(
              "grid gap-4",
              previewMode === 'mobile' ? 'grid-cols-1' : 'grid-cols-2'
            )}>
              <div className="p-4 border border-dashed border-muted-foreground/30 rounded">
                <p dangerouslySetInnerHTML={{ __html: sanitizeHtmlStrict(replaceVariables(content.leftColumn || '')) }} />
              </div>
              <div className="p-4 border border-dashed border-muted-foreground/30 rounded">
                <p dangerouslySetInnerHTML={{ __html: sanitizeHtmlStrict(replaceVariables(content.rightColumn || '')) }} />
              </div>
            </div>
          </div>
        );
      
      case 'social':
        return (
          <div style={baseStyle} className="flex justify-center gap-4">
            {content.socialLinks?.map((link, i) => (
              <a 
                key={i} 
                href={link.url} 
                className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
              >
                {link.type.charAt(0).toUpperCase()}
              </a>
            ))}
          </div>
        );
      
      case 'signature':
        return (
          <div 
            style={baseStyle}
            dangerouslySetInnerHTML={{ __html: sanitizeHtmlStrict(content.html || '') }}
          />
        );
      
      case 'order-summary':
      case 'table':
        return (
          <div style={baseStyle}>
            <table className="w-full border-collapse">
              <tbody>
                {content.rows?.map((row, i) => (
                  <tr key={i} className={i === 0 ? 'bg-muted font-medium' : ''}>
                    {row.cells.map((cell, j) => (
                      <td key={j} className="border border-border p-2 text-sm">
                        <span dangerouslySetInnerHTML={{ __html: sanitizeHtmlStrict(replaceVariables(cell)) }} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      
      default:
        return <div style={baseStyle}>Blocco sconosciuto</div>;
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative group",
        isDragging && "opacity-50",
        isSelected && "ring-2 ring-primary ring-offset-2",
        !isLocked && "cursor-pointer"
      )}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Block controls */}
      <div className={cn(
        "absolute -left-12 top-1/2 -translate-y-1/2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity",
        isLocked && "hidden"
      )}>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-8 w-8 cursor-grab"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </Button>
      </div>

      <div className={cn(
        "absolute -right-12 top-1/2 -translate-y-1/2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity",
        isLocked && "hidden"
      )}>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); onDuplicate(); }}>
          <Copy className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      {isLocked && (
        <div className="absolute -left-8 top-1/2 -translate-y-1/2">
          <Lock className="h-4 w-4 text-muted-foreground" />
        </div>
      )}

      {renderBlockContent()}
    </div>
  );
}

interface EmailCanvasProps {
  blocks: EmailBlock[];
  selectedBlockId: string | null;
  onSelectBlock: (id: string | null) => void;
  onDeleteBlock: (id: string) => void;
  onDuplicateBlock: (id: string) => void;
  settings: TemplateSettings;
  previewMode: 'desktop' | 'mobile';
  lockedSections?: { header: boolean; footer: boolean };
}

export function EmailCanvas({
  blocks,
  selectedBlockId,
  onSelectBlock,
  onDeleteBlock,
  onDuplicateBlock,
  settings,
  previewMode,
  lockedSections
}: EmailCanvasProps) {
  const { setNodeRef, isOver } = useDroppable({ id: 'canvas' });

  const canvasWidth = previewMode === 'mobile' ? 375 : settings.contentWidth || 600;

  return (
    <div className="flex-1 bg-muted/50 overflow-hidden flex flex-col">
      <ScrollArea className="flex-1">
        <div 
          className="min-h-full p-8 flex justify-center"
          onClick={() => onSelectBlock(null)}
        >
          <div
            ref={setNodeRef}
            className={cn(
              "bg-white shadow-lg rounded-lg overflow-hidden transition-all",
              isOver && "ring-2 ring-primary ring-dashed"
            )}
            style={{ 
              width: canvasWidth,
              backgroundColor: settings.backgroundColor || '#FFFFFF',
              fontFamily: settings.fontFamily || 'Arial, sans-serif'
            }}
          >
            {blocks.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground border-2 border-dashed border-muted-foreground/30 m-4 rounded-lg">
                <p className="text-lg font-medium mb-2">Trascina i blocchi qui</p>
                <p className="text-sm">Inizia a costruire la tua email</p>
              </div>
            ) : (
              <SortableContext items={blocks.map(b => b.id)} strategy={verticalListSortingStrategy}>
                <div className="px-4">
                  {blocks.map((block, index) => (
                    <SortableBlock
                      key={block.id}
                      block={block}
                      isSelected={selectedBlockId === block.id}
                      onSelect={() => onSelectBlock(block.id)}
                      onDelete={() => onDeleteBlock(block.id)}
                      onDuplicate={() => onDuplicateBlock(block.id)}
                      isLocked={
                        (index === 0 && lockedSections?.header) ||
                        (index === blocks.length - 1 && lockedSections?.footer)
                      }
                      previewMode={previewMode}
                    />
                  ))}
                </div>
              </SortableContext>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
