import { useState, useCallback } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  closestCenter,
  useSensor,
  useSensors,
  PointerSensor,
  TouchSensor,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { 
  Save, 
  Eye, 
  ArrowLeft,
  Layout,
  Palette,
  Settings,
  FileText,
  Variable,
  Sparkles,
  GripVertical,
  PanelLeft,
  PanelRight,
  Menu,
  X,
} from "lucide-react";
import type { 
  PdfTemplate, 
  PdfTemplateElement, 
  PdfTemplateModule,
  PdfStyleConfig,
  PdfHeaderConfig,
  PdfFooterConfig,
  PdfPageSettings,
} from "@/types/pdfTemplate";
import { PdfModulePanel } from "./PdfModulePanel";
import { PdfCanvasElement } from "./PdfCanvasElement";
import { PdfStylePanel } from "./PdfStylePanel";
import { PdfPreviewPanel } from "./PdfPreviewPanel";
import { PdfVariablesPanel } from "./PdfVariablesPanel";
import { DEFAULT_STYLE_CONFIG, DEFAULT_PAGE_SETTINGS, DEFAULT_HEADER_CONFIG, DEFAULT_FOOTER_CONFIG, PDF_TEMPLATE_TYPE_LABELS } from "@/types/pdfTemplate";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface PdfTemplateEditorProps {
  template: PdfTemplate;
  modules: PdfTemplateModule[];
  onSave: (template: Partial<PdfTemplate>) => void;
  onBack: () => void;
}

export function PdfTemplateEditor({ template, modules, onSave, onBack }: PdfTemplateEditorProps) {
  const [name, setName] = useState(template.name);
  const [description, setDescription] = useState(template.description || "");
  const [elements, setElements] = useState<PdfTemplateElement[]>(
    template.layout_config?.elements || []
  );
  const [styleConfig, setStyleConfig] = useState<PdfStyleConfig>(
    template.style_config || DEFAULT_STYLE_CONFIG
  );
  const [headerConfig, setHeaderConfig] = useState<PdfHeaderConfig>(
    template.header_config || DEFAULT_HEADER_CONFIG
  );
  const [footerConfig, setFooterConfig] = useState<PdfFooterConfig>(
    template.footer_config || DEFAULT_FOOTER_CONFIG
  );
  const [pageSettings, setPageSettings] = useState<PdfPageSettings>(
    template.layout_config?.pageSettings || DEFAULT_PAGE_SETTINGS
  );
  const [activeTab, setActiveTab] = useState("layout");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [leftPanelOpen, setLeftPanelOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);

  // Touch + Pointer sensors for better mobile support
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 8,
      },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const addModuleToCanvas = useCallback((module: PdfTemplateModule) => {
    const newElement: PdfTemplateElement = {
      id: `element-${Date.now()}`,
      type: module.module_type,
      moduleId: module.id,
      label: module.name,
      config: { ...module.config },
      position: { x: 0, y: 0, width: 100, height: 20 },
      order: elements.length,
    };
    setElements(prev => [...prev, newElement]);
    toast.success(`"${module.name}" aggiunto al template`);
    // Close mobile panel after adding
    setLeftPanelOpen(false);
  }, [elements.length]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    // Check if dragging from module panel (new element)
    if (active.id.toString().startsWith("module-")) {
      const moduleId = active.id.toString().replace("module-", "");
      const module = modules.find(m => m.id === moduleId);
      if (module) {
        addModuleToCanvas(module);
      }
      return;
    }

    // Reordering existing elements
    if (active.id !== over.id) {
      const oldIndex = elements.findIndex(e => e.id === active.id);
      const newIndex = elements.findIndex(e => e.id === over.id);
      
      if (oldIndex !== -1 && newIndex !== -1) {
        setElements(arrayMove(elements, oldIndex, newIndex).map((el, idx) => ({
          ...el,
          order: idx,
        })));
      }
    }
  };

  const handleUpdateElement = useCallback((id: string, updates: Partial<PdfTemplateElement>) => {
    setElements(prev => prev.map(el => 
      el.id === id ? { ...el, ...updates } : el
    ));
  }, []);

  const handleDeleteElement = useCallback((id: string) => {
    setElements(prev => prev.filter(el => el.id !== id));
  }, []);

  const handleSave = () => {
    onSave({
      id: template.id,
      name,
      description: description || null,
      layout_config: {
        elements,
        pageSettings,
      },
      style_config: styleConfig,
      header_config: headerConfig,
      footer_config: footerConfig,
    });
  };

  const activeElement = activeId ? elements.find(e => e.id === activeId) : null;

  // Left sidebar content
  const LeftSidebarContent = () => (
    <Tabs defaultValue="modules" className="flex flex-col h-full">
      <TabsList className="w-full grid grid-cols-2 mx-0 rounded-none border-b h-12 bg-muted/30">
        <TabsTrigger value="modules" className="text-xs rounded-none data-[state=active]:bg-background data-[state=active]:shadow-sm gap-1.5">
          <FileText className="h-3.5 w-3.5" />
          Moduli
        </TabsTrigger>
        <TabsTrigger value="variables" className="text-xs rounded-none data-[state=active]:bg-background data-[state=active]:shadow-sm gap-1.5">
          <Variable className="h-3.5 w-3.5" />
          Variabili
        </TabsTrigger>
      </TabsList>
      <TabsContent value="modules" className="flex-1 m-0 overflow-hidden">
        <ScrollArea className="h-full">
          <PdfModulePanel modules={modules} onAddModule={addModuleToCanvas} />
        </ScrollArea>
      </TabsContent>
      <TabsContent value="variables" className="flex-1 m-0 overflow-hidden">
        <PdfVariablesPanel />
      </TabsContent>
    </Tabs>
  );

  // Right sidebar content
  const RightSidebarContent = () => (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
      <TabsList className="w-full grid grid-cols-3 rounded-none border-b h-12">
        <TabsTrigger value="layout" className="text-xs rounded-none data-[state=active]:bg-background gap-1">
          <Layout className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Layout</span>
        </TabsTrigger>
        <TabsTrigger value="style" className="text-xs rounded-none data-[state=active]:bg-background gap-1">
          <Palette className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Stile</span>
        </TabsTrigger>
        <TabsTrigger value="settings" className="text-xs rounded-none data-[state=active]:bg-background gap-1">
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Opzioni</span>
        </TabsTrigger>
      </TabsList>

      <ScrollArea className="flex-1">
        <TabsContent value="layout" className="p-4 space-y-4 m-0">
          <div className="space-y-3">
            <Label className="text-sm font-medium">Impostazioni Pagina</Label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Margine Sup.</Label>
                <Input
                  type="number"
                  value={pageSettings.marginTop}
                  onChange={(e) => setPageSettings(prev => ({ ...prev, marginTop: Number(e.target.value) }))}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Margine Inf.</Label>
                <Input
                  type="number"
                  value={pageSettings.marginBottom}
                  onChange={(e) => setPageSettings(prev => ({ ...prev, marginBottom: Number(e.target.value) }))}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Margine Sx</Label>
                <Input
                  type="number"
                  value={pageSettings.marginLeft}
                  onChange={(e) => setPageSettings(prev => ({ ...prev, marginLeft: Number(e.target.value) }))}
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Margine Dx</Label>
                <Input
                  type="number"
                  value={pageSettings.marginRight}
                  onChange={(e) => setPageSettings(prev => ({ ...prev, marginRight: Number(e.target.value) }))}
                  className="h-9"
                />
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="style" className="p-4 m-0">
          <PdfStylePanel
            styleConfig={styleConfig}
            onChange={setStyleConfig}
          />
        </TabsContent>

        <TabsContent value="settings" className="p-4 space-y-6 m-0">
          <div className="space-y-3">
            <Label className="text-sm font-medium">Intestazione</Label>
            <div className="space-y-3 bg-muted/30 p-3 rounded-lg">
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={headerConfig.showLogo}
                  onChange={(e) => setHeaderConfig(prev => ({ ...prev, showLogo: e.target.checked }))}
                  className="rounded border-primary text-primary focus:ring-primary"
                />
                <span>Mostra Logo Aziendale</span>
              </label>
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={headerConfig.showContractNumber}
                  onChange={(e) => setHeaderConfig(prev => ({ ...prev, showContractNumber: e.target.checked }))}
                  className="rounded border-primary text-primary focus:ring-primary"
                />
                <span>Mostra Numero Contratto</span>
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-sm font-medium">Piè di Pagina</Label>
            <div className="space-y-3 bg-muted/30 p-3 rounded-lg">
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={footerConfig.showPageNumbers}
                  onChange={(e) => setFooterConfig(prev => ({ ...prev, showPageNumbers: e.target.checked }))}
                  className="rounded border-primary text-primary focus:ring-primary"
                />
                <span>Mostra Numeri Pagina</span>
              </label>
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={footerConfig.showSignatureBox}
                  onChange={(e) => setFooterConfig(prev => ({ ...prev, showSignatureBox: e.target.checked }))}
                  className="rounded border-primary text-primary focus:ring-primary"
                />
                <span>Mostra Box Firma</span>
              </label>
            </div>
          </div>
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );

  return (
    <div className="h-full flex flex-col bg-muted/20">
      {/* Header - Responsive */}
      <div className="flex items-center justify-between px-3 md:px-4 py-3 border-b bg-background shadow-sm gap-2">
        <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
          <Button variant="ghost" size="icon" onClick={onBack} className="hover:bg-muted shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-sm md:text-lg font-semibold border-none p-0 h-auto focus-visible:ring-0 bg-transparent max-w-[150px] md:max-w-none"
                placeholder="Nome template..."
              />
              <Badge variant="outline" className="text-[10px] md:text-xs shrink-0">
                {PDF_TEMPLATE_TYPE_LABELS[template.template_type]}
              </Badge>
            </div>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-xs md:text-sm text-muted-foreground border-none p-0 h-auto focus-visible:ring-0 bg-transparent hidden md:block"
              placeholder="Aggiungi una descrizione..."
            />
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setShowPreview(!showPreview)} className="gap-1.5">
            <Eye className="h-4 w-4" />
            <span className="hidden sm:inline">Anteprima</span>
          </Button>
          <Button size="sm" onClick={handleSave} className="gap-1.5 bg-primary hover:bg-primary/90">
            <Save className="h-4 w-4" />
            <span className="hidden sm:inline">Salva</span>
          </Button>
        </div>
      </div>

      {/* Main Content - Responsive Layout */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Mobile: Bottom Toolbar */}
        <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-background border-t shadow-lg">
          <div className="flex items-center justify-around h-14">
            <Sheet open={leftPanelOpen} onOpenChange={setLeftPanelOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="flex-col gap-0.5 h-12">
                  <PanelLeft className="h-5 w-5" />
                  <span className="text-[10px]">Moduli</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[85vw] max-w-[320px] p-0">
                <LeftSidebarContent />
              </SheetContent>
            </Sheet>

            <Sheet open={rightPanelOpen} onOpenChange={setRightPanelOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="flex-col gap-0.5 h-12">
                  <PanelRight className="h-5 w-5" />
                  <span className="text-[10px]">Opzioni</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[85vw] max-w-[320px] p-0">
                <RightSidebarContent />
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Desktop: Left Sidebar */}
        <div className="hidden md:flex w-72 lg:w-80 border-r bg-background flex-col shadow-sm">
          <LeftSidebarContent />
        </div>

        {/* Center - Canvas */}
        <div className="flex-1 bg-gradient-to-b from-muted/20 to-muted/40 overflow-auto p-4 md:p-6 pb-20 md:pb-6">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            {/* Page simulation with shadow - Responsive sizing */}
            <Card className={cn(
              "mx-auto bg-white shadow-xl border-0 ring-1 ring-border/50",
              "w-full max-w-[210mm] min-h-[400px] md:min-h-[297mm]"
            )}>
              <CardContent className="p-4 md:p-8">
                <SortableContext
                  items={elements.map(e => e.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {elements.length === 0 ? (
                    <div className="border-2 border-dashed border-primary/30 rounded-xl p-8 md:p-16 text-center bg-primary/5 hover:bg-primary/10 transition-colors">
                      <div className="w-12 h-12 md:w-16 md:h-16 mx-auto mb-4 md:mb-6 rounded-full bg-primary/10 flex items-center justify-center">
                        <Sparkles className="h-6 w-6 md:h-8 md:w-8 text-primary" />
                      </div>
                      <p className="text-lg md:text-xl font-semibold text-foreground mb-2">Inizia a creare il tuo template</p>
                      <p className="text-sm md:text-base text-muted-foreground mb-4">
                        <span className="hidden md:inline">Trascina i moduli dalla barra laterale o clicca su </span>
                        <span className="md:hidden">Tocca "Moduli" in basso e clicca </span>
                        <span className="font-medium">+</span> per aggiungerli
                      </p>
                      <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                        <GripVertical className="h-4 w-4" />
                        <span>Riordina trascinando gli elementi</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-0">
                      {elements.map((element) => (
                        <PdfCanvasElement
                          key={element.id}
                          element={element}
                          onUpdate={handleUpdateElement}
                          onDelete={handleDeleteElement}
                          styleConfig={styleConfig}
                        />
                      ))}
                    </div>
                  )}
                </SortableContext>
              </CardContent>
            </Card>

            <DragOverlay>
              {activeElement && (
                <div className="bg-primary text-primary-foreground rounded-lg px-4 py-3 shadow-xl opacity-95 flex items-center gap-2">
                  <GripVertical className="h-4 w-4" />
                  <span className="font-medium">{activeElement.label}</span>
                </div>
              )}
            </DragOverlay>
          </DndContext>
        </div>

        {/* Desktop: Right Sidebar */}
        <div className="hidden md:flex w-72 lg:w-80 border-l bg-background flex-col">
          <RightSidebarContent />
        </div>
      </div>

      {/* Preview Panel */}
      {showPreview && (
        <PdfPreviewPanel
          elements={elements}
          styleConfig={styleConfig}
          headerConfig={headerConfig}
          footerConfig={footerConfig}
          pageSettings={pageSettings}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}
