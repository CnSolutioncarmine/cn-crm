import { 
  FileText, 
  Receipt, 
  Truck, 
  Euro, 
  File,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { TemplatePreset } from "./templatePresets";

interface TemplatePresetCardProps {
  preset: TemplatePreset;
  isSelected: boolean;
  onSelect: () => void;
}

const THUMBNAIL_STYLES: Record<string, { bg: string; accent: string; icon: React.ComponentType<{ className?: string }> }> = {
  quote: { bg: 'from-emerald-50 to-emerald-100', accent: 'bg-emerald-500', icon: Receipt },
  contract: { bg: 'from-blue-50 to-blue-100', accent: 'bg-blue-500', icon: FileText },
  delivery: { bg: 'from-green-50 to-green-100', accent: 'bg-green-500', icon: Truck },
  invoice: { bg: 'from-amber-50 to-amber-100', accent: 'bg-amber-500', icon: Euro },
  minimal: { bg: 'from-gray-50 to-gray-100', accent: 'bg-gray-400', icon: File },
};

function MiniPreview({ type, accent }: { type: string; accent: string }) {
  return (
    <div className="w-full h-full p-2 flex flex-col gap-1.5">
      {/* Header */}
      <div className="flex items-center gap-1.5">
        <div className={cn("w-6 h-4 rounded-sm", accent, "opacity-80")} />
        <div className="flex-1 space-y-0.5">
          <div className="h-1.5 bg-gray-300 rounded w-3/4" />
          <div className="h-1 bg-gray-200 rounded w-1/2" />
        </div>
      </div>
      
      {/* Content lines */}
      <div className="flex-1 space-y-1.5 pt-1">
        <div className="h-1.5 bg-gray-200 rounded w-full" />
        <div className="h-1.5 bg-gray-200 rounded w-5/6" />
        <div className="h-1.5 bg-gray-200 rounded w-4/6" />
        
        {type !== 'minimal' && (
          <>
            <div className="h-3 bg-gray-100 rounded mt-2 border border-gray-200" />
            <div className="h-1.5 bg-gray-200 rounded w-3/4" />
            <div className="h-1.5 bg-gray-200 rounded w-2/3" />
          </>
        )}
      </div>
      
      {/* Footer */}
      <div className="flex gap-2 pt-1">
        <div className="flex-1 h-4 border-b border-gray-300" />
        <div className="flex-1 h-4 border-b border-gray-300" />
      </div>
    </div>
  );
}

export function TemplatePresetCard({ preset, isSelected, onSelect }: TemplatePresetCardProps) {
  const style = THUMBNAIL_STYLES[preset.thumbnail] || THUMBNAIL_STYLES.minimal;
  const Icon = style.icon;

  return (
    <button
      onClick={onSelect}
      className={cn(
        "relative flex flex-col rounded-xl border-2 overflow-hidden transition-all duration-200 text-left",
        "hover:shadow-lg hover:scale-[1.02]",
        isSelected 
          ? "border-primary ring-2 ring-primary/20 shadow-md" 
          : "border-border hover:border-primary/50"
      )}
    >
      {/* Selection indicator */}
      {isSelected && (
        <div className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-primary flex items-center justify-center shadow-lg">
          <Check className="h-4 w-4 text-primary-foreground" />
        </div>
      )}

      {/* Thumbnail Preview */}
      <div className={cn(
        "h-32 bg-gradient-to-br relative",
        style.bg
      )}>
        {/* Document mockup */}
        <div className="absolute inset-3 bg-white rounded-lg shadow-md overflow-hidden">
          <MiniPreview type={preset.thumbnail} accent={style.accent} />
        </div>
      </div>

      {/* Info */}
      <div className="p-3 bg-card">
        <div className="flex items-start gap-2">
          <div className={cn("p-1.5 rounded-md", style.accent, "text-white")}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-sm truncate">{preset.name}</h4>
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
              {preset.description}
            </p>
          </div>
        </div>
        
        {/* Element count badge */}
        {preset.elements.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            <span className="text-[10px] px-1.5 py-0.5 bg-muted rounded text-muted-foreground">
              {preset.elements.length} moduli preconfigurati
            </span>
          </div>
        )}
      </div>
    </button>
  );
}
