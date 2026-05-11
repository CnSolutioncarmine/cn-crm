import { useState, useCallback, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Canvas, FabricObject, Textbox, Rect, Group, Line } from "fabric";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PdfEditorToolbar } from "./PdfEditorToolbar";
import { PdfEditorCanvas } from "./PdfEditorCanvas";
import { PdfEditorElementPalette } from "./PdfEditorElementPalette";
import { PdfEditorPropertiesPanel } from "./PdfEditorPropertiesPanel";
import { PdfEditorPageManager, type PageInfo } from "./PdfEditorPageManager";
import { createElement, type ElementType } from "./elements/elementFactory";
import { useUndoRedo } from "./hooks/useUndoRedo";
import { usePdfVisualTemplate, usePdfVisualTemplates } from "./hooks/usePdfVisualTemplates";
import { getPageDimensions, alignObjects, type PageFormat } from "./utils/fabricHelpers";
import { importPdfAsImages } from "./utils/pdfImporter";
import { exportCanvasesToPdf, downloadBlob } from "./utils/pdfExporter";

/**
 * Convert a seed element definition into a Fabric.js object.
 */
function createFabricFromSeedElement(el: any): FabricObject | null {
  try {
    if (el.type === "rect") {
      return new Rect({
        left: el.left ?? 0,
        top: el.top ?? 0,
        width: el.width ?? 100,
        height: el.height ?? 40,
        fill: el.fill ?? "#ffffff",
        stroke: el.stroke ?? undefined,
        strokeWidth: el.strokeWidth ?? 0,
        rx: el.rx ?? 0,
        ry: el.ry ?? 0,
        selectable: el.selectable !== false,
        evented: el.evented !== false,
      });
    }

    if (el.type === "line") {
      return new Line(
        [el.x1 ?? 0, el.y1 ?? 0, el.x2 ?? 100, el.y2 ?? 0],
        {
          left: el.left ?? 0,
          top: el.top ?? 0,
          stroke: el.stroke ?? "#cccccc",
          strokeWidth: el.strokeWidth ?? 1,
          selectable: el.selectable !== false,
        }
      );
    }

    if (el.type === "text") {
      return new Textbox(el.text || "Testo", {
        left: el.left ?? 100,
        top: el.top ?? 100,
        width: el.width ?? 200,
        height: el.height,
        fontSize: el.fontSize ?? 12,
        fontWeight: el.fontWeight ?? "normal",
        fontStyle: el.fontStyle ?? "normal",
        fontFamily: el.fontFamily ?? "Helvetica",
        fill: el.fill ?? "#333333",
        textAlign: el.textAlign ?? "left",
        lineHeight: el.lineHeight ?? 1.3,
        editable: true,
      });
    }

    if (el.type === "form_field") {
      if (el.subtype === "signature") {
        const border = new Rect({
          width: el.width ?? 200,
          height: el.height ?? 80,
          fill: "#fafafa",
          stroke: el.stroke ?? "#aaaaaa",
          strokeWidth: el.strokeWidth ?? 1,
          strokeDashArray: [4, 4],
        });
        const label = new Textbox(el.label || "Firma qui", {
          width: (el.width ?? 200) - 10,
          fontSize: 10,
          fill: "#aaaaaa",
          fontFamily: "Helvetica",
          left: 5,
          top: (el.height ?? 80) - 20,
          textAlign: "center",
          editable: true,
        });
        const group = new Group([border, label], {
          left: el.left ?? 100,
          top: el.top ?? 100,
          subTargetCheck: true,
        });
        (group as any).__elementType = "field_signature";
        (group as any).__fieldName = el.variable || "signature_" + Date.now();
        return group;
      }

      if (el.subtype === "checkbox") {
        const box = new Rect({
          width: 14,
          height: 14,
          fill: "#ffffff",
          stroke: "#666666",
          strokeWidth: 1,
        });
        const label = new Textbox(el.label || el.placeholder || "", {
          width: (el.width ?? 150) - 20,
          fontSize: el.fontSize ?? 9,
          fill: "#333333",
          fontFamily: "Helvetica",
          left: 18,
          top: 0,
          editable: true,
        });
        const group = new Group([box, label], {
          left: el.left ?? 100,
          top: el.top ?? 100,
          subTargetCheck: true,
        });
        (group as any).__elementType = "field_checkbox";
        (group as any).__fieldName = el.variable || el.id;
        return group;
      }

      // text_input, date, etc.
      const border = new Rect({
        width: el.width ?? 200,
        height: el.height ?? 24,
        fill: el.bgFill ?? "#f9f9f9",
        stroke: el.stroke ?? "#cccccc",
        strokeWidth: el.strokeWidth ?? 1,
        rx: el.rx ?? 3,
        ry: el.ry ?? 3,
      });
      const placeholder = el.variable ? el.variable : el.placeholder || "Campo";
      const label = new Textbox(placeholder, {
        width: (el.width ?? 200) - 10,
        fontSize: el.fontSize ?? 10,
        fill: "#999999",
        fontFamily: "Helvetica",
        left: 5,
        top: Math.max(((el.height ?? 24) - 14) / 2, 2),
        editable: true,
      });
      const group = new Group([border, label], {
        left: el.left ?? 100,
        top: el.top ?? 100,
        subTargetCheck: true,
      });
      (group as any).__elementType = el.subtype === "date" ? "field_date" : "field_text";
      (group as any).__fieldName = el.variable || el.id || "field_" + Date.now();
      return group;
    }

    // Fallback: treat as textbox
    if (el.text) {
      return new Textbox(el.text, {
        left: el.left ?? 100,
        top: el.top ?? 100,
        width: el.width ?? 200,
        fontSize: el.fontSize ?? 12,
        fontWeight: el.fontWeight ?? "normal",
        fontFamily: "Helvetica",
        fill: el.fill ?? "#333333",
        editable: true,
      });
    }

    return null;
  } catch (err) {
    console.error(`[PdfEditor] Error creating fabric object for element type=${el.type}:`, err);
    return null;
  }
}

export function PdfEditorWorkspace() {
  const { id: templateId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: template, isLoading } = usePdfVisualTemplate(templateId || null);
  const { updateTemplate } = usePdfVisualTemplates();

  const [canvas, setCanvas] = useState<Canvas | null>(null);
  const [selectedObject, setSelectedObject] = useState<FabricObject | null>(null);
  const [hasSelection, setHasSelection] = useState(false);
  const [isLocked, setIsLocked] = useState(false);

  // Editor state
  const [zoom, setZoom] = useState(0.7);
  const [showGrid, setShowGrid] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [templateName, setTemplateName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Pages
  const [pages, setPages] = useState<PageInfo[]>([
    { id: "page-1", width: 794, height: 1123, orientation: "portrait", format: "a4" },
  ]);
  const [currentPage, setCurrentPage] = useState(0);
  const pageCanvasDataRef = useRef<Map<string, string>>(new Map());
  const seedElementsRef = useRef<Map<string, any[]>>(new Map());

  const { saveSnapshot, undo, redo, canUndo, canRedo } = useUndoRedo(canvas);

  // Load template data
  useEffect(() => {
    if (template) {
      setTemplateName(template.name);
      if (template.pages && Array.isArray(template.pages) && template.pages.length > 0) {
        const loadedPages: PageInfo[] = template.pages.map((p: any, i: number) => ({
          id: p.id || `page-${i + 1}`,
          width: p.width || 794,
          height: p.height || 1123,
          orientation: p.orientation || "portrait",
          format: p.format || "a4",
          background: p.background || undefined,
        }));
        setPages(loadedPages);

        // Store canvas data for each page
        template.pages.forEach((p: any, i: number) => {
          const pageId = p.id || `page-${i + 1}`;
          const hasValidCanvasData = p.canvasData && 
            Array.isArray(p.canvasData.objects) && 
            p.canvasData.objects.length > 0;
          const hasElements = p.elements && Array.isArray(p.elements) && p.elements.length > 0;

          if (hasValidCanvasData) {
            pageCanvasDataRef.current.set(pageId, JSON.stringify(p.canvasData));
          } else if (hasElements) {
            // Mark this page as having seed elements to convert
            seedElementsRef.current.set(pageId, p.elements);
            console.log(`[PdfEditor] Page ${pageId}: ${p.elements.length} seed elements to convert`);
          } else {
            console.warn(`[PdfEditor] Page ${pageId}: no valid canvasData or elements found`);
          }
        });
      }
    }
  }, [template]);

  // Load page canvas data when page changes or canvas becomes ready
  useEffect(() => {
    if (!canvas || !pages[currentPage]) return;
    const pageId = pages[currentPage].id;
    const data = pageCanvasDataRef.current.get(pageId);
    const seedElements = seedElementsRef.current.get(pageId);

    if (data) {
      canvas.loadFromJSON(JSON.parse(data)).then(() => canvas.renderAll());
    } else if (seedElements && seedElements.length > 0) {
      // Convert seed elements to Fabric objects
      console.log(`[PdfEditor] Converting ${seedElements.length} seed elements for page ${pageId}`);
      canvas.clear();
      canvas.set("backgroundColor", "#ffffff");
      let addedCount = 0;
      seedElements.forEach((el: any) => {
        const fabricObj = createFabricFromSeedElement(el);
        if (fabricObj) {
          canvas.add(fabricObj);
          addedCount++;
        } else {
          console.warn(`[PdfEditor] Failed to convert element:`, el.type, el.id);
        }
      });
      canvas.renderAll();
      console.log(`[PdfEditor] Added ${addedCount}/${seedElements.length} objects to canvas`);
      // Persist converted canvasData only when conversion succeeded
      if (addedCount > 0) {
        seedElementsRef.current.delete(pageId);
        const json = JSON.stringify(canvas.toJSON());
        pageCanvasDataRef.current.set(pageId, json);
      } else {
        console.warn(`[PdfEditor] Conversion failed for page ${pageId}; keeping seed elements for retry`);
      }
    } else {
      canvas.clear();
      canvas.set("backgroundColor", "#ffffff");
      canvas.renderAll();
    }
  }, [canvas, currentPage, pages]);

  const handleCanvasReady = useCallback((c: Canvas) => {
    setCanvas(c);

    c.on("selection:created", (e) => {
      setSelectedObject(e.selected?.[0] || null);
      setHasSelection(true);
      setIsLocked(!!e.selected?.[0]?.lockMovementX);
    });
    c.on("selection:updated", (e) => {
      setSelectedObject(e.selected?.[0] || null);
      setIsLocked(!!e.selected?.[0]?.lockMovementX);
    });
    c.on("selection:cleared", () => {
      setSelectedObject(null);
      setHasSelection(false);
      setIsLocked(false);
    });
  }, []);

  const handleSelectionChange = useCallback((has: boolean) => {
    setHasSelection(has);
  }, []);

  const handleObjectModified = useCallback(() => {
    saveSnapshot();
  }, [saveSnapshot]);

  // Save current page canvas data
  const saveCurrentPageData = useCallback(() => {
    if (!canvas || !pages[currentPage]) return;
    const pageId = pages[currentPage].id;
    const hasPendingSeed = (seedElementsRef.current.get(pageId)?.length || 0) > 0;
    const objectCount = canvas.getObjects().length;

    // Prevent overwriting seed templates with an empty canvas
    if (hasPendingSeed && objectCount === 0) {
      console.warn(`[PdfEditor] Skip saving empty canvas for ${pageId} because seed elements are pending`);
      return;
    }

    const json = JSON.stringify(canvas.toJSON());
    pageCanvasDataRef.current.set(pageId, json);
  }, [canvas, currentPage, pages]);

  // Add element
  const handleAddElement = useCallback((type: ElementType) => {
    if (!canvas) return;
    const el = createElement(type);
    canvas.add(el);
    canvas.setActiveObject(el);
    canvas.renderAll();
    saveSnapshot();
  }, [canvas, saveSnapshot]);

  // Save
  const handleSave = useCallback(async () => {
    if (!templateId || !canvas) return;
    setIsSaving(true);
    saveCurrentPageData();

    const pagesData = pages.map((p) => {
      const canvasData = pageCanvasDataRef.current.get(p.id);
      return {
        ...p,
        canvasData: canvasData ? JSON.parse(canvasData) : null,
      };
    });

    try {
      await updateTemplate.mutateAsync({
        id: templateId,
        name: templateName,
        pages: pagesData,
      });
      toast.success("Template salvato");
    } catch {
      toast.error("Errore nel salvataggio");
    } finally {
      setIsSaving(false);
    }
  }, [templateId, canvas, pages, templateName, saveCurrentPageData, updateTemplate]);

  // Export
  const handleExport = useCallback(async () => {
    if (!canvas) return;
    saveCurrentPageData();
    try {
      const blob = await exportCanvasesToPdf(
        [{ canvas, width: pages[currentPage].width, height: pages[currentPage].height }],
        { format: pages[currentPage].format, orientation: pages[currentPage].orientation }
      );
      downloadBlob(blob, `${templateName || "template"}.pdf`);
      toast.success("PDF esportato");
    } catch {
      toast.error("Errore nell'esportazione");
    }
  }, [canvas, pages, currentPage, templateName, saveCurrentPageData]);

  // Page management
  const handleAddPage = useCallback(() => {
    saveCurrentPageData();
    const newPage: PageInfo = {
      id: `page-${Date.now()}`,
      width: 794,
      height: 1123,
      orientation: "portrait",
      format: "a4",
    };
    setPages((prev) => [...prev, newPage]);
    setCurrentPage(pages.length);
  }, [pages.length, saveCurrentPageData]);

  const handleDuplicatePage = useCallback((index: number) => {
    saveCurrentPageData();
    const source = pages[index];
    const newPage: PageInfo = { ...source, id: `page-${Date.now()}` };
    const sourceData = pageCanvasDataRef.current.get(source.id);
    if (sourceData) pageCanvasDataRef.current.set(newPage.id, sourceData);
    const newPages = [...pages];
    newPages.splice(index + 1, 0, newPage);
    setPages(newPages);
  }, [pages, saveCurrentPageData]);

  const handleDeletePage = useCallback((index: number) => {
    if (pages.length <= 1) return;
    saveCurrentPageData();
    pageCanvasDataRef.current.delete(pages[index].id);
    const newPages = pages.filter((_, i) => i !== index);
    setPages(newPages);
    setCurrentPage(Math.min(currentPage, newPages.length - 1));
  }, [pages, currentPage, saveCurrentPageData]);

  const handleSelectPage = useCallback((index: number) => {
    saveCurrentPageData();
    setCurrentPage(index);
  }, [saveCurrentPageData]);

  // Import PDF
  const handleImportPdf = useCallback(async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".pdf";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        toast.info("Importazione PDF in corso...");
        const imported = await importPdfAsImages(file);
        const newPages: PageInfo[] = imported.map((p, i) => ({
          id: `imported-${Date.now()}-${i}`,
          width: Math.round(p.width / 2), // Scale down from 2x
          height: Math.round(p.height / 2),
          orientation: p.width > p.height ? "landscape" as const : "portrait" as const,
          format: "a4" as const,
          background: p.dataUrl,
        }));
        saveCurrentPageData();
        setPages(newPages);
        setCurrentPage(0);
        toast.success(`${imported.length} pagine importate`);
      } catch {
        toast.error("Errore nell'importazione del PDF");
      }
    };
    input.click();
  }, [saveCurrentPageData]);

  // Object actions
  const handleDelete = useCallback(() => {
    if (!canvas) return;
    const active = canvas.getActiveObjects();
    active.forEach((obj) => canvas.remove(obj));
    canvas.discardActiveObject();
    canvas.renderAll();
    saveSnapshot();
  }, [canvas, saveSnapshot]);

  const handleDuplicate = useCallback(() => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    active.clone().then((cloned: FabricObject) => {
      cloned.set({ left: (cloned.left ?? 0) + 20, top: (cloned.top ?? 0) + 20 });
      canvas.add(cloned);
      canvas.setActiveObject(cloned);
      canvas.renderAll();
      saveSnapshot();
    });
  }, [canvas, saveSnapshot]);

  const handleBringForward = useCallback(() => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) { canvas.bringObjectForward(active); canvas.renderAll(); }
  }, [canvas]);

  const handleSendBackward = useCallback(() => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) { canvas.sendObjectBackwards(active); canvas.renderAll(); }
  }, [canvas]);

  const handleToggleLock = useCallback(() => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    const locked = !active.lockMovementX;
    active.set({
      lockMovementX: locked,
      lockMovementY: locked,
      lockScalingX: locked,
      lockScalingY: locked,
      lockRotation: locked,
      hasControls: !locked,
    });
    setIsLocked(locked);
    canvas.renderAll();
  }, [canvas]);

  const handleAlign = useCallback((alignment: string) => {
    if (!canvas) return;
    alignObjects(canvas, alignment as any);
  }, [canvas]);

  // Autosave
  useEffect(() => {
    if (!templateId || !canvas) return;
    const interval = setInterval(() => {
      handleSave();
    }, 30000);
    return () => clearInterval(interval);
  }, [templateId, canvas, handleSave]);

  // Keyboard delete
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === "Delete" || e.key === "Backspace") && canvas) {
        const active = canvas.getActiveObject();
        // Don't delete if editing text
        if (active && !(active as any).isEditing) {
          handleDelete();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [canvas, handleDelete]);

  const currentPageInfo = pages[currentPage];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="flex flex-col h-full bg-background">
        {/* Top bar */}
        <div className="flex items-center gap-3 px-4 py-2 border-b bg-background">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("/impostazioni/editor-pdf")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Input
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            className="h-8 w-64 text-sm font-medium border-transparent hover:border-input focus:border-input"
            placeholder="Nome template..."
          />
        </div>

        {/* Toolbar */}
        <PdfEditorToolbar
          zoom={zoom}
          onZoomIn={() => setZoom((z) => Math.min(z + 0.1, 2))}
          onZoomOut={() => setZoom((z) => Math.max(z - 0.1, 0.3))}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid(!showGrid)}
          snapEnabled={snapEnabled}
          onToggleSnap={() => setSnapEnabled(!snapEnabled)}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onSave={handleSave}
          onExport={handleExport}
          onPreview={handleExport}
          onDelete={handleDelete}
          onDuplicate={handleDuplicate}
          onBringForward={handleBringForward}
          onSendBackward={handleSendBackward}
          onToggleLock={handleToggleLock}
          onAlign={handleAlign}
          hasSelection={hasSelection}
          isLocked={isLocked}
          isSaving={isSaving}
        />

        {/* Main area */}
        <div className="flex flex-1 min-h-0">
          {/* Left - Element Palette */}
          <PdfEditorElementPalette onAddElement={handleAddElement} />

          {/* Center - Canvas */}
          <div className="flex-1 flex flex-col min-w-0">
            <PdfEditorCanvas
              width={currentPageInfo?.width || 794}
              height={currentPageInfo?.height || 1123}
              zoom={zoom}
              showGrid={showGrid}
              snapEnabled={snapEnabled}
              background={currentPageInfo?.background}
              onCanvasReady={handleCanvasReady}
              onSelectionChange={handleSelectionChange}
              onObjectModified={handleObjectModified}
            />

            {/* Page manager */}
            <PdfEditorPageManager
              pages={pages}
              currentPage={currentPage}
              onSelectPage={handleSelectPage}
              onAddPage={handleAddPage}
              onDuplicatePage={handleDuplicatePage}
              onDeletePage={handleDeletePage}
              onImportPdf={handleImportPdf}
            />
          </div>

          {/* Right - Properties */}
          <PdfEditorPropertiesPanel
            selectedObject={selectedObject}
            onUpdate={handleObjectModified}
          />
        </div>
      </div>
    </TooltipProvider>
  );
}
