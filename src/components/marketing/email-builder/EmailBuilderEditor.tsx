import { useState, useCallback } from "react";
import { 
  DndContext, 
  DragEndEvent, 
  DragOverEvent,
  DragStartEvent,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { 
  EmailBlock, 
  BlockType, 
  TemplateSettings, 
  BLOCK_DEFINITIONS,
  PRESET_TEMPLATES,
  DYNAMIC_VARIABLES
} from "./types";
import { BlockPalette } from "./BlockPalette";
import { EmailCanvas } from "./EmailCanvas";
import { BlockPropertiesPanel } from "./BlockPropertiesPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Monitor, 
  Smartphone, 
  Save, 
  Send, 
  Eye,
  Undo2,
  Redo2,
  ChevronDown,
  FileText,
  Copy,
  History,
  Lock,
  Unlock,
  Download,
  AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

// Simple ID generator since we can't use external uuid
const generateId = () => Math.random().toString(36).substring(2, 15);

interface EmailBuilderEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTemplate?: any;
  onSave: (template: {
    name: string;
    subject: string;
    category: string;
    html_content: string;
    blocks: EmailBlock[];
  }) => void;
}

const defaultSettings: TemplateSettings = {
  backgroundColor: '#F9FAFB',
  contentWidth: 600,
  fontFamily: 'Arial, sans-serif',
  primaryColor: '#2563EB',
  secondaryColor: '#1E40AF'
};

export function EmailBuilderEditor({ 
  open, 
  onOpenChange, 
  initialTemplate,
  onSave 
}: EmailBuilderEditorProps) {
  const { toast } = useToast();
  const [blocks, setBlocks] = useState<EmailBlock[]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [settings, setSettings] = useState<TemplateSettings>(defaultSettings);
  const [templateName, setTemplateName] = useState(initialTemplate?.name || '');
  const [templateSubject, setTemplateSubject] = useState(initialTemplate?.subject || '');
  const [templateCategory, setTemplateCategory] = useState(initialTemplate?.category || 'general');
  const [lockedSections, setLockedSections] = useState({ header: false, footer: false });
  const [history, setHistory] = useState<EmailBlock[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showPresetDialog, setShowPresetDialog] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const selectedBlock = blocks.find(b => b.id === selectedBlockId) || null;

  const saveToHistory = useCallback((newBlocks: EmailBlock[]) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newBlocks);
    // Keep only last 20 states
    if (newHistory.length > 20) newHistory.shift();
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [history, historyIndex]);

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setBlocks(history[historyIndex - 1]);
    }
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setBlocks(history[historyIndex + 1]);
    }
  }, [history, historyIndex]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    // Check if dragging from palette (new block)
    const activeData = active.data.current;
    if (activeData?.isNew) {
      const blockType = activeData.type as BlockType;
      const definition = BLOCK_DEFINITIONS[blockType];
      
      const newBlock: EmailBlock = {
        id: generateId(),
        type: blockType,
        content: { ...definition.defaultContent },
        settings: { ...definition.defaultSettings }
      };

      const newBlocks = [...blocks, newBlock];
      setBlocks(newBlocks);
      saveToHistory(newBlocks);
      setSelectedBlockId(newBlock.id);
      return;
    }

    // Reordering existing blocks
    if (active.id !== over.id) {
      const oldIndex = blocks.findIndex(b => b.id === active.id);
      const newIndex = blocks.findIndex(b => b.id === over.id);
      
      if (oldIndex !== -1 && newIndex !== -1) {
        const newBlocks = arrayMove(blocks, oldIndex, newIndex);
        setBlocks(newBlocks);
        saveToHistory(newBlocks);
      }
    }
  };

  const handleDeleteBlock = (id: string) => {
    const newBlocks = blocks.filter(b => b.id !== id);
    setBlocks(newBlocks);
    saveToHistory(newBlocks);
    if (selectedBlockId === id) setSelectedBlockId(null);
  };

  const handleDuplicateBlock = (id: string) => {
    const blockIndex = blocks.findIndex(b => b.id === id);
    if (blockIndex === -1) return;

    const originalBlock = blocks[blockIndex];
    const newBlock: EmailBlock = {
      ...originalBlock,
      id: generateId(),
      content: { ...originalBlock.content },
      settings: { ...originalBlock.settings }
    };

    const newBlocks = [...blocks];
    newBlocks.splice(blockIndex + 1, 0, newBlock);
    setBlocks(newBlocks);
    saveToHistory(newBlocks);
    setSelectedBlockId(newBlock.id);
  };

  const handleUpdateBlock = (id: string, updates: Partial<EmailBlock>) => {
    const newBlocks = blocks.map(b => 
      b.id === id ? { ...b, ...updates } : b
    );
    setBlocks(newBlocks);
    saveToHistory(newBlocks);
  };

  const loadPresetTemplate = (presetId: string) => {
    const preset = PRESET_TEMPLATES.find(p => p.id === presetId);
    if (!preset) return;

    // Generate default blocks based on preset type
    const defaultBlocks: EmailBlock[] = [
      // Header with logo
      {
        id: generateId(),
        type: 'image',
        content: { imageUrl: '', imageAlt: 'Logo CN Solution' },
        settings: { alignment: 'center', padding: 24 }
      },
      // Main heading
      {
        id: generateId(),
        type: 'heading',
        content: { text: preset.name },
        settings: { alignment: 'center', padding: 16 }
      },
      // Body text
      {
        id: generateId(),
        type: 'text',
        content: { text: 'Gentile {{nome_cliente}},\\n\\n' + preset.description },
        settings: { padding: 16 }
      },
      // CTA Button
      {
        id: generateId(),
        type: 'button',
        content: { buttonText: 'Visualizza Dettagli', buttonUrl: '{{link_portale}}' },
        settings: { alignment: 'center', padding: 24, borderRadius: 8 }
      },
      // Signature
      {
        id: generateId(),
        type: 'signature',
        content: { 
          html: `<p style="margin: 0;"><strong>CN Solution</strong></p>
<p style="margin: 4px 0; font-size: 14px; color: #666;">Assistenza IT e Stampanti</p>
<p style="margin: 4px 0; font-size: 13px; color: #888;">Tel: +39 02 1234567 | Email: info@cnsolution.it</p>`
        },
        settings: { padding: 16 }
      }
    ];

    setBlocks(defaultBlocks);
    setTemplateName(preset.name);
    setTemplateSubject(preset.subject);
    setTemplateCategory(preset.category);
    setShowPresetDialog(false);
    saveToHistory(defaultBlocks);
  };

  const generateHtmlOutput = (): string => {
    // Generate email-compatible HTML
    let html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${templateSubject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${settings.backgroundColor}; font-family: ${settings.fontFamily};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
    <tr>
      <td align="center" style="padding: 20px 0;">
        <table role="presentation" width="${settings.contentWidth}" cellspacing="0" cellpadding="0" border="0" style="max-width: ${settings.contentWidth}px; width: 100%; background-color: #FFFFFF;">
`;

    blocks.forEach(block => {
      const { type, content, settings: blockSettings } = block;
      const style = `
        text-align: ${blockSettings.alignment || 'left'};
        padding: ${blockSettings.padding || 16}px;
        ${blockSettings.backgroundColor ? `background-color: ${blockSettings.backgroundColor};` : ''}
        ${blockSettings.textColor ? `color: ${blockSettings.textColor};` : ''}
      `;

      switch (type) {
        case 'text':
          html += `<tr><td style="${style}">${content.text || ''}</td></tr>`;
          break;
        case 'heading':
          html += `<tr><td style="${style}"><h2 style="margin: 0; font-size: 24px;">${content.text || ''}</h2></td></tr>`;
          break;
        case 'image':
          if (content.imageUrl) {
            html += `<tr><td style="${style}"><img src="${content.imageUrl}" alt="${content.imageAlt || ''}" style="max-width: 100%; height: auto;" /></td></tr>`;
          }
          break;
        case 'button':
          html += `<tr><td style="${style}"><a href="${content.buttonUrl || '#'}" style="display: inline-block; padding: 12px 24px; background-color: ${settings.primaryColor}; color: #FFFFFF; text-decoration: none; border-radius: ${blockSettings.borderRadius || 8}px; font-weight: bold;">${content.buttonText || 'Clicca qui'}</a></td></tr>`;
          break;
        case 'divider':
          html += `<tr><td style="${style}"><hr style="border: none; border-top: 1px solid #E5E7EB; margin: 0;" /></td></tr>`;
          break;
        case 'spacer':
          html += `<tr><td style="height: ${blockSettings.padding || 32}px;"></td></tr>`;
          break;
        case 'highlight-box':
          html += `<tr><td style="${style} border-left: 4px solid #F59E0B;">${content.text || ''}</td></tr>`;
          break;
        case 'signature':
          html += `<tr><td style="${style}">${content.html || ''}</td></tr>`;
          break;
        default:
          html += `<tr><td style="${style}"><!-- Block: ${type} --></td></tr>`;
      }
    });

    html += `
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    return html;
  };

  const validateTemplate = (): boolean => {
    const errors: string[] = [];
    
    if (!templateName.trim()) errors.push('Nome template richiesto');
    if (!templateSubject.trim()) errors.push('Oggetto email richiesto');
    if (blocks.length === 0) errors.push('Aggiungi almeno un blocco');

    // Check for unresolved variables
    const htmlContent = generateHtmlOutput();
    const variablePattern = /\{\{(\w+)\}\}/g;
    const matches = htmlContent.match(variablePattern) || [];
    const knownKeys = DYNAMIC_VARIABLES.map(v => v.key);
    
    matches.forEach(match => {
      const key = match.replace(/\{\{|\}\}/g, '');
      if (!knownKeys.includes(key)) {
        errors.push(`Variabile sconosciuta: ${match}`);
      }
    });

    setValidationErrors(errors);
    return errors.length === 0;
  };

  const handleSave = () => {
    if (!validateTemplate()) {
      toast({
        title: "Errori di validazione",
        description: "Correggi gli errori prima di salvare",
        variant: "destructive"
      });
      return;
    }

    onSave({
      name: templateName,
      subject: templateSubject,
      category: templateCategory,
      html_content: generateHtmlOutput(),
      blocks
    });

    toast({
      title: "Template salvato",
      description: "Il template è stato salvato con successo"
    });
  };

  const handleTestEmail = async () => {
    if (!validateTemplate()) {
      toast({
        title: "Errori di validazione",
        description: "Correggi gli errori prima di inviare",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Email di test",
      description: "Funzionalità in sviluppo - presto disponibile"
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] w-full h-[95vh] p-0 gap-0">
        {/* Top Toolbar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-background">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Input
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Nome template..."
                className="w-48 h-9"
              />
              <Select value={templateCategory} onValueChange={setTemplateCategory}>
                <SelectTrigger className="w-36 h-9">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">Generale</SelectItem>
                  <SelectItem value="commercial">Commerciale</SelectItem>
                  <SelectItem value="ticket">Ticket</SelectItem>
                  <SelectItem value="contract">Contratti</SelectItem>
                  <SelectItem value="promotional">Promozionale</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="h-6 w-px bg-border" />

            <div className="flex items-center gap-1">
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-9 w-9"
                onClick={undo}
                disabled={historyIndex <= 0}
              >
                <Undo2 className="h-4 w-4" />
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-9 w-9"
                onClick={redo}
                disabled={historyIndex >= history.length - 1}
              >
                <Redo2 className="h-4 w-4" />
              </Button>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <FileText className="h-4 w-4 mr-2" />
                  Template Base
                  <ChevronDown className="h-4 w-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {PRESET_TEMPLATES.map(preset => (
                  <DropdownMenuItem 
                    key={preset.id}
                    onClick={() => loadPresetTemplate(preset.id)}
                  >
                    <div>
                      <p className="font-medium">{preset.name}</p>
                      <p className="text-xs text-muted-foreground">{preset.description}</p>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex items-center gap-2">
            {/* Preview Mode Toggle */}
            <div className="flex items-center bg-muted rounded-lg p-1">
              <Button
                variant={previewMode === 'desktop' ? 'default' : 'ghost'}
                size="sm"
                className="h-7 px-3"
                onClick={() => setPreviewMode('desktop')}
              >
                <Monitor className="h-4 w-4" />
              </Button>
              <Button
                variant={previewMode === 'mobile' ? 'default' : 'ghost'}
                size="sm"
                className="h-7 px-3"
                onClick={() => setPreviewMode('mobile')}
              >
                <Smartphone className="h-4 w-4" />
              </Button>
            </div>

            <div className="h-6 w-px bg-border" />

            <Button variant="outline" size="sm" onClick={handleTestEmail}>
              <Send className="h-4 w-4 mr-2" />
              Test Email
            </Button>
            
            <Button size="sm" onClick={handleSave}>
              <Save className="h-4 w-4 mr-2" />
              Salva Template
            </Button>
          </div>
        </div>

        {/* Subject Line */}
        <div className="px-4 py-2 border-b border-border bg-muted/50">
          <div className="flex items-center gap-3">
            <Label className="text-sm font-medium shrink-0">Oggetto:</Label>
            <Input
              value={templateSubject}
              onChange={(e) => setTemplateSubject(e.target.value)}
              placeholder="Oggetto dell'email (puoi usare {{variabili}})..."
              className="h-8 flex-1"
            />
          </div>
        </div>

        {/* Validation Errors */}
        {validationErrors.length > 0 && (
          <div className="px-4 py-2 bg-destructive/10 border-b border-destructive/20">
            <div className="flex items-center gap-2 text-destructive text-sm">
              <AlertCircle className="h-4 w-4" />
              <span>{validationErrors.join(' • ')}</span>
            </div>
          </div>
        )}

        {/* Main Editor Area */}
        <div className="flex flex-1 overflow-hidden">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <BlockPalette />
            
            <EmailCanvas
              blocks={blocks}
              selectedBlockId={selectedBlockId}
              onSelectBlock={setSelectedBlockId}
              onDeleteBlock={handleDeleteBlock}
              onDuplicateBlock={handleDuplicateBlock}
              settings={settings}
              previewMode={previewMode}
              lockedSections={lockedSections}
            />
            
            <BlockPropertiesPanel
              block={selectedBlock}
              onUpdateBlock={handleUpdateBlock}
            />
          </DndContext>
        </div>
      </DialogContent>
    </Dialog>
  );
}
