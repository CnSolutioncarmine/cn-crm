 import { useState, useMemo } from "react";
import { EmailBlock, BlockSettings, DYNAMIC_VARIABLES, BRAND_COLORS, BlockContent } from "./types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
 import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { 
  AlignLeft, 
  AlignCenter, 
  AlignRight, 
  ChevronDown,
   ChevronRight,
  Variable,
  Eye,
  EyeOff,
  Smartphone,
   Monitor,
   Search,
   Star,
   Copy,
   Check
} from "lucide-react";
import { cn } from "@/lib/utils";

 // Category icons and colors for visual distinction
 const CATEGORY_CONFIG: Record<string, { icon: string; color: string }> = {
   'Cliente': { icon: '🏢', color: 'bg-blue-100 text-blue-800' },
   'Ticket': { icon: '🎫', color: 'bg-orange-100 text-orange-800' },
   'MPS Monitor': { icon: '📊', color: 'bg-purple-100 text-purple-800' },
   'Macchina': { icon: '🖨️', color: 'bg-gray-100 text-gray-800' },
   'Contratto': { icon: '📋', color: 'bg-green-100 text-green-800' },
   'Preventivo': { icon: '📝', color: 'bg-amber-100 text-amber-800' },
   'Fattura': { icon: '💰', color: 'bg-red-100 text-red-800' },
   'Opportunità': { icon: '🎯', color: 'bg-indigo-100 text-indigo-800' },
   'Intervento': { icon: '🔧', color: 'bg-cyan-100 text-cyan-800' },
   'Azienda': { icon: '🏠', color: 'bg-emerald-100 text-emerald-800' },
 };
 
 // Frequently used variables (shown at top)
 const FREQUENT_VARIABLES = [
   'cliente_ragione_sociale',
   'cliente_nome',
   'ticket_numero',
   'ticket_oggetto',
   'macchina_modello',
   'contratto_numero',
   'preventivo_totale',
   'fattura_importo',
 ];

interface BlockPropertiesPanelProps {
  block: EmailBlock | null;
  onUpdateBlock: (id: string, updates: Partial<EmailBlock>) => void;
}

 // Searchable Variable Selector Component
 interface VariableSelectorProps {
   onSelect: (key: string) => void;
 }
 
 function VariableSelector({ onSelect }: VariableSelectorProps) {
   const [search, setSearch] = useState('');
   const [expandedCategories, setExpandedCategories] = useState<string[]>([]);
   const [copiedKey, setCopiedKey] = useState<string | null>(null);
 
   const toggleCategory = (category: string) => {
     setExpandedCategories(prev => 
       prev.includes(category) 
         ? prev.filter(c => c !== category)
         : [...prev, category]
     );
   };
 
   const handleCopyVariable = (key: string, e: React.MouseEvent) => {
     e.stopPropagation();
     navigator.clipboard.writeText(`{{${key}}}`);
     setCopiedKey(key);
     setTimeout(() => setCopiedKey(null), 1500);
   };
 
   const filteredVars = useMemo(() => {
     if (!search.trim()) return DYNAMIC_VARIABLES;
     const searchLower = search.toLowerCase();
     return DYNAMIC_VARIABLES.filter(v => 
       v.label.toLowerCase().includes(searchLower) ||
       v.key.toLowerCase().includes(searchLower) ||
       v.example.toLowerCase().includes(searchLower) ||
       v.category.toLowerCase().includes(searchLower)
     );
   }, [search]);
 
   const groupedVars = useMemo(() => {
     return filteredVars.reduce((acc, v) => {
       if (!acc[v.category]) acc[v.category] = [];
       acc[v.category].push(v);
       return acc;
     }, {} as Record<string, typeof DYNAMIC_VARIABLES>);
   }, [filteredVars]);
 
   const frequentVars = useMemo(() => {
     return DYNAMIC_VARIABLES.filter(v => FREQUENT_VARIABLES.includes(v.key));
   }, []);
 
   return (
     <div className="w-80">
       {/* Search Input */}
       <div className="p-2 border-b sticky top-0 bg-popover z-10">
         <div className="relative">
           <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
           <Input
             placeholder="Cerca tra 175+ variabili..."
             value={search}
             onChange={(e) => setSearch(e.target.value)}
             className="pl-9 h-9"
           />
         </div>
         <p className="text-[10px] text-muted-foreground mt-1.5 px-1">
           Clicca per inserire, doppio click per copiare
         </p>
       </div>
 
       <ScrollArea className="h-80">
         <div className="p-2 space-y-1">
           {/* Frequent Variables Section (only when not searching) */}
           {!search.trim() && (
             <div className="mb-3">
               <p className="text-xs font-semibold text-muted-foreground px-2 py-1.5 flex items-center gap-1.5">
                 <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                 Usate di frequente
               </p>
               <div className="grid grid-cols-2 gap-1">
                 {frequentVars.map(v => {
                   const config = CATEGORY_CONFIG[v.category] || { icon: '📄', color: 'bg-gray-100 text-gray-800' };
                   return (
                     <button
                       key={v.key}
                       className="text-left p-2 text-xs rounded-md hover:bg-accent transition-colors border border-transparent hover:border-border"
                       onClick={() => onSelect(v.key)}
                       onDoubleClick={(e) => handleCopyVariable(v.key, e)}
                     >
                       <div className="flex items-center gap-1.5">
                         <span className="text-[10px]">{config.icon}</span>
                         <span className="font-medium truncate">{v.label}</span>
                       </div>
                     </button>
                   );
                 })}
               </div>
             </div>
           )}
 
           {/* Search Results Count */}
           {search.trim() && (
             <p className="text-xs text-muted-foreground px-2 py-1">
               {filteredVars.length} risultat{filteredVars.length === 1 ? 'o' : 'i'} per "{search}"
             </p>
           )}
 
           {/* Categorized Variables */}
           {Object.entries(groupedVars).map(([category, vars]) => {
             const config = CATEGORY_CONFIG[category] || { icon: '📄', color: 'bg-gray-100 text-gray-800' };
             const isExpanded = expandedCategories.includes(category) || search.trim().length > 0;
             
             return (
               <Collapsible 
                 key={category} 
                 open={isExpanded}
                 onOpenChange={() => toggleCategory(category)}
               >
                 <CollapsibleTrigger className="w-full flex items-center justify-between py-2 px-2 hover:bg-accent rounded-md text-sm font-medium transition-colors">
                   <div className="flex items-center gap-2">
                     <span>{config.icon}</span>
                     <span>{category}</span>
                   </div>
                   <div className="flex items-center gap-2">
                     <Badge variant="secondary" className={cn("text-[10px] px-1.5 py-0", config.color)}>
                       {vars.length}
                     </Badge>
                     {isExpanded ? (
                       <ChevronDown className="h-4 w-4 text-muted-foreground" />
                     ) : (
                       <ChevronRight className="h-4 w-4 text-muted-foreground" />
                     )}
                   </div>
                 </CollapsibleTrigger>
                 <CollapsibleContent className="pl-2">
                   <div className="space-y-0.5 py-1">
                     {vars.map(v => (
                       <button
                         key={v.key}
                         onClick={() => onSelect(v.key)}
                         onDoubleClick={(e) => handleCopyVariable(v.key, e)}
                         className="w-full text-left px-3 py-2 text-xs rounded-md hover:bg-accent transition-colors group"
                       >
                         <div className="flex justify-between items-start gap-2">
                           <div className="flex-1 min-w-0">
                             <span className="font-medium block">{v.label}</span>
                             <span className="text-muted-foreground text-[10px] block mt-0.5 truncate">
                               {v.example}
                             </span>
                           </div>
                           <div className="flex items-center gap-1">
                             <code className="text-[9px] text-muted-foreground bg-muted px-1 py-0.5 rounded font-mono opacity-0 group-hover:opacity-100 transition-opacity">
                               {`{{${v.key}}}`}
                             </code>
                             <button
                               onClick={(e) => handleCopyVariable(v.key, e)}
                               className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-background rounded"
                               title="Copia variabile"
                             >
                               {copiedKey === v.key ? (
                                 <Check className="h-3 w-3 text-green-500" />
                               ) : (
                                 <Copy className="h-3 w-3 text-muted-foreground" />
                               )}
                             </button>
                           </div>
                         </div>
                       </button>
                     ))}
                   </div>
                 </CollapsibleContent>
               </Collapsible>
             );
           })}
 
           {/* No Results */}
           {filteredVars.length === 0 && (
             <div className="text-center py-8 text-muted-foreground">
               <p className="text-sm">Nessuna variabile trovata</p>
               <p className="text-xs mt-1">Prova con altri termini di ricerca</p>
             </div>
           )}
         </div>
       </ScrollArea>
     </div>
   );
 }

export function BlockPropertiesPanel({ block, onUpdateBlock }: BlockPropertiesPanelProps) {
  const [openSections, setOpenSections] = useState<string[]>(['content', 'style']);

  const toggleSection = (section: string) => {
    setOpenSections(prev => 
      prev.includes(section) 
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  if (!block) {
    return (
      <div className="w-80 border-l border-border bg-muted/30 p-6 flex flex-col items-center justify-center text-center text-muted-foreground">
        <p className="text-sm">Seleziona un blocco per modificarlo</p>
      </div>
    );
  }

  const updateContent = (updates: Partial<BlockContent>) => {
    onUpdateBlock(block.id, {
      content: { ...block.content, ...updates }
    });
  };

  const updateSettings = (updates: Partial<BlockSettings>) => {
    onUpdateBlock(block.id, {
      settings: { ...block.settings, ...updates }
    });
  };

  const insertVariable = (key: string, targetField: 'text' | 'buttonText' | 'leftColumn' | 'rightColumn' | 'html') => {
    const variable = `{{${key}}}`;
    const currentValue = block.content[targetField] || '';
    updateContent({ [targetField]: currentValue + variable });
  };

   const VariableButton = ({ targetField }: { targetField: 'text' | 'buttonText' | 'leftColumn' | 'rightColumn' | 'html' }) => {
     const handleSelect = (key: string) => {
       insertVariable(key, targetField);
     };
 
     return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8">
          <Variable className="h-4 w-4 mr-1" />
          Variabile
        </Button>
      </PopoverTrigger>
       <PopoverContent className="w-auto p-0" align="end">
         <VariableSelector onSelect={handleSelect} />
      </PopoverContent>
    </Popover>
   );
   };

  const renderContentEditor = () => {
    switch (block.type) {
      case 'text':
      case 'heading':
      case 'highlight-box':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Testo</Label>
              <VariableButton targetField="text" />
            </div>
            <Textarea
              value={block.content.text || ''}
              onChange={(e) => updateContent({ text: e.target.value })}
              className="min-h-[100px]"
              placeholder="Inserisci il testo..."
            />
          </div>
        );

      case 'image':
        return (
          <div className="space-y-3">
            <div>
              <Label>URL Immagine</Label>
              <Input
                value={block.content.imageUrl || ''}
                onChange={(e) => updateContent({ imageUrl: e.target.value })}
                placeholder="https://..."
                className="mt-1"
              />
            </div>
            <div>
              <Label>Testo alternativo</Label>
              <Input
                value={block.content.imageAlt || ''}
                onChange={(e) => updateContent({ imageAlt: e.target.value })}
                placeholder="Descrizione immagine"
                className="mt-1"
              />
            </div>
          </div>
        );

      case 'button':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Testo Bottone</Label>
              <VariableButton targetField="buttonText" />
            </div>
            <Input
              value={block.content.buttonText || ''}
              onChange={(e) => updateContent({ buttonText: e.target.value })}
              placeholder="Clicca qui"
            />
            <div>
              <Label>Link (URL)</Label>
              <Input
                value={block.content.buttonUrl || ''}
                onChange={(e) => updateContent({ buttonUrl: e.target.value })}
                placeholder="https://..."
                className="mt-1"
              />
            </div>
          </div>
        );

      case 'two-columns':
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Colonna Sinistra</Label>
                <VariableButton targetField="leftColumn" />
              </div>
              <Textarea
                value={block.content.leftColumn || ''}
                onChange={(e) => updateContent({ leftColumn: e.target.value })}
                className="min-h-[80px]"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Colonna Destra</Label>
                <VariableButton targetField="rightColumn" />
              </div>
              <Textarea
                value={block.content.rightColumn || ''}
                onChange={(e) => updateContent({ rightColumn: e.target.value })}
                className="min-h-[80px]"
              />
            </div>
          </div>
        );

      case 'signature':
       case 'ticket-summary':
       case 'mps-status':
       case 'client-info':
       case 'contract-details':
       case 'quote-summary':
       case 'intervention-report':
       case 'invoice-reminder':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
               <Label>Contenuto HTML</Label>
              <VariableButton targetField="html" />
            </div>
            <Textarea
              value={block.content.html || ''}
              onChange={(e) => updateContent({ html: e.target.value })}
              className="min-h-[120px] font-mono text-xs"
              placeholder="<p>Firma...</p>"
            />
             <p className="text-[10px] text-muted-foreground">
               Questo blocco contiene variabili preconfigurate. Modificalo per personalizzarlo.
             </p>
          </div>
        );

      case 'spacer':
        return (
          <div className="space-y-3">
            <Label>Altezza (px)</Label>
            <Slider
              value={[block.settings.padding || 32]}
              onValueChange={([value]) => updateSettings({ padding: value })}
              min={8}
              max={100}
              step={4}
            />
            <p className="text-xs text-muted-foreground text-right">
              {block.settings.padding || 32}px
            </p>
          </div>
        );

      default:
        return (
          <p className="text-sm text-muted-foreground">
            Nessuna opzione di contenuto disponibile
          </p>
        );
    }
  };

  return (
    <div className="w-80 border-l border-border bg-muted/30 flex flex-col h-full">
      <div className="p-4 border-b border-border">
        <h3 className="font-semibold text-sm">Proprietà Blocco</h3>
        <p className="text-xs text-muted-foreground mt-1 capitalize">
          {block.type.replace('-', ' ')}
        </p>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Content Section */}
          <Collapsible open={openSections.includes('content')} onOpenChange={() => toggleSection('content')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full py-2 text-sm font-medium">
              Contenuto
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform",
                openSections.includes('content') && "rotate-180"
              )} />
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-2">
              {renderContentEditor()}
            </CollapsibleContent>
          </Collapsible>

          {/* Style Section */}
          <Collapsible open={openSections.includes('style')} onOpenChange={() => toggleSection('style')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full py-2 text-sm font-medium">
              Stile
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform",
                openSections.includes('style') && "rotate-180"
              )} />
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-2 space-y-4">
              {/* Alignment */}
              {block.type !== 'divider' && block.type !== 'spacer' && (
                <div className="space-y-2">
                  <Label>Allineamento</Label>
                  <div className="flex gap-1">
                    {(['left', 'center', 'right'] as const).map(align => (
                      <Button
                        key={align}
                        variant={block.settings.alignment === align ? 'default' : 'outline'}
                        size="icon"
                        className="h-9 w-9"
                        onClick={() => updateSettings({ alignment: align })}
                      >
                        {align === 'left' && <AlignLeft className="h-4 w-4" />}
                        {align === 'center' && <AlignCenter className="h-4 w-4" />}
                        {align === 'right' && <AlignRight className="h-4 w-4" />}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {/* Background Color */}
              <div className="space-y-2">
                <Label>Colore Sfondo</Label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(BRAND_COLORS).map(([name, color]) => (
                    <button
                      key={name}
                      className={cn(
                        "w-8 h-8 rounded border-2 transition-all",
                        block.settings.backgroundColor === color 
                          ? "border-primary scale-110" 
                          : "border-transparent hover:scale-105"
                      )}
                      style={{ backgroundColor: color }}
                      onClick={() => updateSettings({ backgroundColor: color })}
                      title={name}
                    />
                  ))}
                </div>
              </div>

              {/* Padding */}
              <div className="space-y-2">
                <Label>Spaziatura interna</Label>
                <Slider
                  value={[block.settings.padding || 16]}
                  onValueChange={([value]) => updateSettings({ padding: value })}
                  min={0}
                  max={48}
                  step={4}
                />
                <p className="text-xs text-muted-foreground text-right">
                  {block.settings.padding || 16}px
                </p>
              </div>

              {/* Border Radius (for buttons, boxes) */}
              {(block.type === 'button' || block.type === 'highlight-box') && (
                <div className="space-y-2">
                  <Label>Arrotondamento</Label>
                  <Slider
                    value={[block.settings.borderRadius || 8]}
                    onValueChange={([value]) => updateSettings({ borderRadius: value })}
                    min={0}
                    max={24}
                    step={2}
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    {block.settings.borderRadius || 8}px
                  </p>
                </div>
              )}

              {/* Font Size */}
              {(block.type === 'text' || block.type === 'heading') && (
                <div className="space-y-2">
                  <Label>Dimensione Testo</Label>
                  <Select 
                    value={block.settings.fontSize || 'medium'} 
                    onValueChange={(v: 'small' | 'medium' | 'large') => updateSettings({ fontSize: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="small">Piccolo</SelectItem>
                      <SelectItem value="medium">Medio</SelectItem>
                      <SelectItem value="large">Grande</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>

          {/* Visibility Section */}
          <Collapsible open={openSections.includes('visibility')} onOpenChange={() => toggleSection('visibility')}>
            <CollapsibleTrigger className="flex items-center justify-between w-full py-2 text-sm font-medium">
              Visibilità
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform",
                openSections.includes('visibility') && "rotate-180"
              )} />
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-2 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-muted-foreground" />
                  <Label className="font-normal">Nascondi su Mobile</Label>
                </div>
                <Switch
                  checked={block.settings.hideOnMobile || false}
                  onCheckedChange={(checked) => updateSettings({ hideOnMobile: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Monitor className="h-4 w-4 text-muted-foreground" />
                  <Label className="font-normal">Nascondi su Desktop</Label>
                </div>
                <Switch
                  checked={block.settings.hideOnDesktop || false}
                  onCheckedChange={(checked) => updateSettings({ hideOnDesktop: checked })}
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </ScrollArea>
    </div>
  );
}
