import { useDraggable } from "@dnd-kit/core";
import { useState } from "react";
import { 
  Layout, 
  FileText, 
  Table, 
  Type, 
  PenTool, 
  Settings,
  Minus,
  Image,
  ChevronDown,
  ChevronRight,
  Plus,
  Receipt,
  Truck,
  Euro,
  Box,
  GripVertical,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Collapsible, 
  CollapsibleContent, 
  CollapsibleTrigger 
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { PdfTemplateModule, ModuleType } from "@/types/pdfTemplate";
import { cn } from "@/lib/utils";
import { 
  PRECONFIGURED_MODULES, 
  MODULE_CATEGORIES,
  toPdfTemplateModule,
  type PreconfiguredModuleDefinition,
} from "./preconfiguredModules";

interface PdfModulePanelProps {
  modules: PdfTemplateModule[];
  onAddModule?: (module: PdfTemplateModule) => void;
}

const MODULE_ICONS: Record<ModuleType, React.ComponentType<{ className?: string }>> = {
  header: Layout,
  section: FileText,
  table: Table,
  text: Type,
  signature: PenTool,
  custom: Settings,
  spacer: Minus,
  image: Image,
};

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  quote: Receipt,
  contract: FileText,
  delivery: Truck,
  invoice: Euro,
  general: Box,
};

function DraggableModule({ 
  module, 
  onAdd 
}: { 
  module: PdfTemplateModule;
  onAdd?: (module: PdfTemplateModule) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `module-${module.id}`,
    data: { module },
  });

  const Icon = MODULE_ICONS[module.module_type as ModuleType] || Settings;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            ref={setNodeRef}
            className={cn(
              "group flex items-center gap-2 p-2.5 rounded-lg border bg-card hover:bg-accent/50 hover:border-primary/30 transition-all duration-200",
              isDragging && "opacity-50 ring-2 ring-primary shadow-lg scale-105"
            )}
          >
            {/* Drag Handle */}
            <div
              {...listeners}
              {...attributes}
              className="cursor-grab active:cursor-grabbing p-1 -m-1 hover:bg-muted rounded"
            >
              <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            
            {/* Icon */}
            <div className={cn(
              "p-1.5 rounded-md transition-colors",
              "bg-primary/10 text-primary group-hover:bg-primary/20"
            )}>
              <Icon className="h-3.5 w-3.5" />
            </div>
            
            {/* Content */}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-xs truncate">{module.name}</p>
            </div>
            
            {/* Quick Add Button */}
            {onAdd && (
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-primary hover:text-primary-foreground"
                onClick={(e) => {
                  e.stopPropagation();
                  onAdd(module);
                }}
              >
                <Plus className="h-3 w-3" />
              </Button>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="right" className="max-w-[200px]">
          <p className="font-medium">{module.name}</p>
          {module.description && (
            <p className="text-xs text-muted-foreground mt-1">{module.description}</p>
          )}
          <p className="text-xs text-muted-foreground mt-2 italic">
            Trascina o clicca + per aggiungere
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function PdfModulePanel({ modules, onAddModule }: PdfModulePanelProps) {
  const [expandedCategories, setExpandedCategories] = useState<string[]>(["quote", "contract"]);
  
  // Combine preconfigured modules with custom modules
  const customModules = modules.filter(m => !m.is_system);
  
  // Group preconfigured by category
  const groupedPreconfigured = PRECONFIGURED_MODULES.reduce((acc, mod) => {
    if (!acc[mod.category]) acc[mod.category] = [];
    acc[mod.category].push(mod);
    return acc;
  }, {} as Record<string, PreconfiguredModuleDefinition[]>);

  const toggleCategory = (category: string) => {
    setExpandedCategories(prev => 
      prev.includes(category) 
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  // Order categories with quote first
  const categoryOrder = ['quote', 'contract', 'delivery', 'invoice', 'general'];
  const sortedCategories = Object.entries(groupedPreconfigured).sort(
    ([a], [b]) => categoryOrder.indexOf(a) - categoryOrder.indexOf(b)
  );

  return (
    <div className="p-3 space-y-3">
      <div className="px-2 py-1">
        <p className="text-xs text-muted-foreground">
          Trascina i moduli nel canvas oppure clicca <Plus className="h-3 w-3 inline" /> per aggiungerli
        </p>
      </div>

      {/* Preconfigured Modules by Category */}
      {sortedCategories.map(([category, categoryModules]) => {
        const categoryInfo = MODULE_CATEGORIES[category];
        const isExpanded = expandedCategories.includes(category);
        const CategoryIcon = CATEGORY_ICONS[category] || Box;
        
        return (
          <Collapsible
            key={category}
            open={isExpanded}
            onOpenChange={() => toggleCategory(category)}
          >
            <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-muted/50 transition-colors group">
              <div className="flex items-center gap-2">
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground transition-transform" />
                )}
                <div className={cn("p-1 rounded", categoryInfo?.color)}>
                  <CategoryIcon className="h-3.5 w-3.5" />
                </div>
                <span className="text-sm font-medium">{categoryInfo?.label || category}</span>
              </div>
              <Badge variant="secondary" className="text-[10px] h-5">
                {categoryModules.length}
              </Badge>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-1.5 pl-2 space-y-1.5 animate-in slide-in-from-top-2 duration-200">
              {categoryModules.map(mod => (
                <DraggableModule 
                  key={mod.id} 
                  module={toPdfTemplateModule(mod)} 
                  onAdd={onAddModule}
                />
              ))}
            </CollapsibleContent>
          </Collapsible>
        );
      })}

      {/* Custom Modules */}
      {customModules.length > 0 && (
        <div className="space-y-1.5 pt-3 border-t">
          <h4 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-2">
            Moduli Personalizzati
          </h4>
          <div className="space-y-1.5">
            {customModules.map(module => (
              <DraggableModule 
                key={module.id} 
                module={module}
                onAdd={onAddModule}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
