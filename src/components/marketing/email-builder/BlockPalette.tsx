import { useDraggable } from "@dnd-kit/core";
import { 
  Type, 
  Heading, 
  Image, 
  MousePointer, 
  Minus, 
  MoveVertical,
  AlertCircle,
  Columns,
  Share2,
  PenTool,
  ClipboardList,
  Table,
   GripVertical,
   FileText,
   Activity,
   Building2,
   FileCheck,
   Receipt,
   ClipboardCheck,
   CreditCard,
   Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BlockType, BLOCK_DEFINITIONS } from "./types";
import { ScrollArea } from "@/components/ui/scroll-area";
 import { Badge } from "@/components/ui/badge";

const iconMap: Record<string, React.ElementType> = {
  Type,
  Heading,
  Image,
  MousePointer,
  Minus,
  MoveVertical,
  AlertCircle,
  Columns,
  Share2,
  PenTool,
  ClipboardList,
   Table,
   // Smart Block Icons
   FileText,
   Activity,
   Building2,
   FileContract: FileCheck,
   Receipt,
   ClipboardCheck,
   CreditCard
};

interface DraggableBlockProps {
  type: BlockType;
  label: string;
  icon: string;
   isSmart?: boolean;
}

 function DraggableBlock({ type, label, icon, isSmart = false }: DraggableBlockProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${type}`,
    data: { type, isNew: true }
  });

  const Icon = iconMap[icon] || Type;

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        "flex items-center gap-3 p-3 rounded-lg border border-border bg-card",
        "cursor-grab hover:bg-accent/50 hover:border-primary/50 transition-all",
        "group select-none",
         isDragging && "opacity-50 cursor-grabbing",
         isSmart && "border-l-4 border-l-purple-500 bg-purple-50/50 dark:bg-purple-950/20"
      )}
    >
       <div className={cn(
         "flex items-center justify-center w-8 h-8 rounded",
         isSmart ? "bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300" : "bg-primary/10 text-primary"
       )}>
        <Icon className="w-4 h-4" />
      </div>
       <div className="flex-1">
         <span className="text-sm font-medium">{label}</span>
         {isSmart && (
           <Badge variant="outline" className="ml-2 text-[9px] px-1 py-0 bg-purple-100 text-purple-700 border-purple-200">
             SMART
           </Badge>
         )}
       </div>
      <GripVertical className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  );
}

interface BlockPaletteProps {
  favoriteBlocks?: BlockType[];
  onToggleFavorite?: (type: BlockType) => void;
}

export function BlockPalette({ favoriteBlocks = [], onToggleFavorite }: BlockPaletteProps) {
  const blockGroups = [
    {
      label: "Contenuto",
      blocks: ['text', 'heading', 'image', 'button'] as BlockType[]
    },
    {
      label: "Layout",
      blocks: ['divider', 'spacer', 'two-columns'] as BlockType[]
    },
    {
      label: "Speciali",
      blocks: ['highlight-box', 'order-summary', 'table'] as BlockType[]
    },
    {
      label: "Footer",
      blocks: ['social', 'signature'] as BlockType[]
    }
  ];

   // Smart Blocks with CRM variables pre-configured
   const smartBlocks: BlockType[] = [
     'ticket-summary',
     'mps-status',
     'client-info',
     'contract-details',
     'quote-summary',
     'intervention-report',
     'invoice-reminder'
   ];
 
  return (
    <div className="w-72 border-r border-border bg-muted/30 flex flex-col h-full">
      <div className="p-4 border-b border-border">
        <h3 className="font-semibold text-sm">Blocchi</h3>
        <p className="text-xs text-muted-foreground mt-1">
          Trascina i blocchi nel canvas
        </p>
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {favoriteBlocks.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                ⭐ Preferiti
              </h4>
              <div className="space-y-2">
                {favoriteBlocks.map(type => {
                  const def = BLOCK_DEFINITIONS[type];
                  return (
                    <DraggableBlock 
                      key={type} 
                      type={type} 
                      label={def.label} 
                      icon={def.icon} 
                    />
                  );
                })}
              </div>
            </div>
          )}

           {/* Smart Blocks Section */}
           <div>
             <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
               <Sparkles className="h-3.5 w-3.5 text-purple-500" />
               Smart Blocks
             </h4>
             <p className="text-[10px] text-muted-foreground mb-3 -mt-1">
               Blocchi preconfigurati con variabili CRM
             </p>
             <div className="space-y-2">
               {smartBlocks.map(type => {
                 const def = BLOCK_DEFINITIONS[type];
                 if (!def) return null;
                 return (
                   <DraggableBlock 
                     key={type} 
                     type={type} 
                     label={def.label} 
                     icon={def.icon}
                     isSmart={true}
                   />
                 );
               })}
             </div>
           </div>
 
          {blockGroups.map(group => (
            <div key={group.label}>
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                {group.label}
              </h4>
              <div className="space-y-2">
                {group.blocks.map(type => {
                  const def = BLOCK_DEFINITIONS[type];
                  return (
                    <DraggableBlock 
                      key={type} 
                      type={type} 
                      label={def.label} 
                      icon={def.icon} 
                    />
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
