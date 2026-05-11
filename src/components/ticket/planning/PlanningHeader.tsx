import { useEffect, useState } from "react";
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, addDays, subDays, addMonths, subMonths } from "date-fns";
import { it } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ChevronLeft, ChevronRight, CalendarDays, ZoomIn, ZoomOut, PanelLeftOpen, PanelLeftClose, Rows3, AlignJustify, List, Printer, MapPin, RefreshCw, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

interface PlanningHeaderProps {
  currentDate: Date;
  viewMode: "day" | "week" | "month";
  onViewModeChange: (mode: "day" | "week" | "month") => void;
  onDateChange: (date: Date) => void;
  zoomLevel: number;
  onZoomChange: (level: number) => void;
  showSidebar: boolean;
  onToggleSidebar: () => void;
  viewDensity?: "compact" | "normal" | "expanded";
  onViewDensityChange?: (density: "compact" | "normal" | "expanded") => void;
  onExportWeeklyPdf?: () => void;
  onExportDailyPdf?: () => void;
  onShowMap?: () => void;
  showMap?: boolean;
  onShowRecurring?: () => void;
}

const ZOOM_LEVELS = [60, 30, 15];

export function PlanningHeader({
  currentDate, viewMode, onViewModeChange, onDateChange,
  zoomLevel, onZoomChange, showSidebar, onToggleSidebar,
  viewDensity = "normal", onViewDensityChange,
  onExportWeeklyPdf, onExportDailyPdf,
  onShowMap, showMap, onShowRecurring,
}: PlanningHeaderProps) {
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });

  const handlePrev = () => {
    if (viewMode === "month") onDateChange(subMonths(currentDate, 1));
    else if (viewMode === "week") onDateChange(subWeeks(currentDate, 1));
    else onDateChange(subDays(currentDate, 1));
  };

  const handleNext = () => {
    if (viewMode === "month") onDateChange(addMonths(currentDate, 1));
    else if (viewMode === "week") onDateChange(addWeeks(currentDate, 1));
    else onDateChange(addDays(currentDate, 1));
  };

  const handleToday = () => onDateChange(new Date());

  const dateLabel = viewMode === "month"
    ? format(currentDate, "MMMM yyyy", { locale: it })
    : viewMode === "week"
    ? `${format(weekStart, "d MMM", { locale: it })} - ${format(weekEnd, "d MMM yyyy", { locale: it })}`
    : format(currentDate, "EEEE d MMMM yyyy", { locale: it });

  const dateLabelShort = viewMode === "month"
    ? format(currentDate, "MMM yyyy", { locale: it })
    : viewMode === "week"
    ? `${format(weekStart, "d MMM", { locale: it })} - ${format(weekEnd, "d MMM", { locale: it })}`
    : format(currentDate, "EEE d MMM", { locale: it });

  const handleZoomIn = () => {
    const idx = ZOOM_LEVELS.indexOf(zoomLevel);
    if (idx < ZOOM_LEVELS.length - 1) onZoomChange(ZOOM_LEVELS[idx + 1]);
  };

  const handleZoomOut = () => {
    const idx = ZOOM_LEVELS.indexOf(zoomLevel);
    if (idx > 0) onZoomChange(ZOOM_LEVELS[idx - 1]);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      switch (e.key) {
        case "ArrowLeft": handlePrev(); break;
        case "ArrowRight": handleNext(); break;
        case "t": case "T": handleToday(); break;
        case "1": onZoomChange(60); break;
        case "2": onZoomChange(30); break;
        case "3": onZoomChange(15); break;
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  });

  // Mobile tools content (rendered in Sheet on mobile)
  const toolsContent = (
    <div className="flex flex-col gap-4">
      {/* Zoom */}
      {viewMode !== "month" && (
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">Zoom</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={handleZoomOut} disabled={zoomLevel === 60}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm font-mono w-10 text-center">{zoomLevel}m</span>
            <Button variant="outline" size="icon" onClick={handleZoomIn} disabled={zoomLevel === 15}>
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Density */}
      {onViewDensityChange && viewMode !== "month" && (
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">Densità vista</span>
          <div className="flex border rounded-md overflow-hidden w-fit">
            <Button variant={viewDensity === "compact" ? "default" : "ghost"} size="sm" className="rounded-none" onClick={() => onViewDensityChange("compact")}>
              <List className="h-3.5 w-3.5 mr-1" /> Compatta
            </Button>
            <Button variant={viewDensity === "normal" ? "default" : "ghost"} size="sm" className="rounded-none" onClick={() => onViewDensityChange("normal")}>
              <Rows3 className="h-3.5 w-3.5 mr-1" /> Normale
            </Button>
            <Button variant={viewDensity === "expanded" ? "default" : "ghost"} size="sm" className="rounded-none" onClick={() => onViewDensityChange("expanded")}>
              <AlignJustify className="h-3.5 w-3.5 mr-1" /> Espansa
            </Button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">Azioni</span>
        <div className="flex flex-col gap-2">
          <Button variant="outline" size="sm" onClick={onToggleSidebar} className="justify-start">
            {showSidebar ? <PanelLeftClose className="h-4 w-4 mr-2" /> : <PanelLeftOpen className="h-4 w-4 mr-2" />}
            {showSidebar ? "Nascondi non assegnati" : "Mostra non assegnati"}
          </Button>

          {viewMode === "day" && onShowMap && (
            <Button variant={showMap ? "default" : "outline"} size="sm" onClick={() => { onShowMap(); setMobileToolsOpen(false); }} className="justify-start">
              <MapPin className="h-4 w-4 mr-2" /> Mappa giornaliera
            </Button>
          )}

          {onShowRecurring && (
            <Button variant="outline" size="sm" onClick={() => { onShowRecurring(); setMobileToolsOpen(false); }} className="justify-start">
              <RefreshCw className="h-4 w-4 mr-2" /> Interventi ricorrenti
            </Button>
          )}

          {(onExportWeeklyPdf || onExportDailyPdf) && (
            <>
              {onExportWeeklyPdf && (
                <Button variant="outline" size="sm" onClick={() => { onExportWeeklyPdf(); setMobileToolsOpen(false); }} className="justify-start">
                  <Printer className="h-4 w-4 mr-2" /> PDF Settimanale
                </Button>
              )}
              {onExportDailyPdf && (
                <Button variant="outline" size="sm" onClick={() => { onExportDailyPdf(); setMobileToolsOpen(false); }} className="justify-start">
                  <Printer className="h-4 w-4 mr-2" /> PDF Giornaliero
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-3 mb-4">
      {/* Row 1: Title + mobile tools button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="p-1.5 sm:p-2 rounded-lg bg-primary/10">
            <CalendarDays className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl font-bold">Planning Attività</h1>
            <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">Pianificazione interventi tecnici</p>
          </div>
        </div>

        {/* Mobile: settings sheet trigger */}
        <Sheet open={mobileToolsOpen} onOpenChange={setMobileToolsOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="sm:hidden">
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="max-h-[70vh]">
            <SheetHeader>
              <SheetTitle>Strumenti Planning</SheetTitle>
            </SheetHeader>
            <div className="mt-4 pb-safe">
              {toolsContent}
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Row 2: Navigation + View mode */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        {/* Sidebar toggle - desktop only */}
        <Button variant="outline" size="icon" onClick={onToggleSidebar} title={showSidebar ? "Nascondi sidebar" : "Mostra non assegnati"} className="hidden sm:inline-flex">
          {showSidebar ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
        </Button>

        <div className="hidden sm:block h-5 w-px bg-border mx-1" />

        {/* Navigation */}
        <Button variant="outline" size="icon" onClick={handlePrev} className="h-8 w-8 sm:h-9 sm:w-9">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={handleToday} className="h-8 sm:h-9 text-xs sm:text-sm">Oggi</Button>
        <Button variant="outline" size="icon" onClick={handleNext} className="h-8 w-8 sm:h-9 sm:w-9">
          <ChevronRight className="h-4 w-4" />
        </Button>

        {/* Date picker */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 sm:h-9 text-xs sm:text-sm capitalize min-w-0 truncate max-w-[140px] sm:max-w-[220px]">
              <span className="sm:hidden">{dateLabelShort}</span>
              <span className="hidden sm:inline">{dateLabel}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={currentDate}
              onSelect={(d) => d && onDateChange(d)}
              initialFocus
              className={cn("p-3 pointer-events-auto")}
            />
          </PopoverContent>
        </Popover>

        {/* View mode toggle */}
        <div className="flex border rounded-md overflow-hidden ml-auto sm:ml-0">
          <Button variant={viewMode === "day" ? "default" : "ghost"} size="sm" className="rounded-none h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm" onClick={() => onViewModeChange("day")}>
            <span className="sm:hidden">G</span>
            <span className="hidden sm:inline">Giorno</span>
          </Button>
          <Button variant={viewMode === "week" ? "default" : "ghost"} size="sm" className="rounded-none h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm" onClick={() => onViewModeChange("week")}>
            <span className="sm:hidden">S</span>
            <span className="hidden sm:inline">Settimana</span>
          </Button>
          <Button variant={viewMode === "month" ? "default" : "ghost"} size="sm" className="rounded-none h-8 sm:h-9 px-2 sm:px-3 text-xs sm:text-sm" onClick={() => onViewModeChange("month")}>
            <span className="sm:hidden">M</span>
            <span className="hidden sm:inline">Mese</span>
          </Button>
        </div>

        {/* Desktop-only controls */}
        <div className="hidden sm:flex items-center gap-2">
          <div className="h-5 w-px bg-border mx-1" />

          {/* Zoom - hide in month view */}
          {viewMode !== "month" && (
            <>
              <Button variant="outline" size="icon" onClick={handleZoomOut} disabled={zoomLevel === 60} title="Zoom out">
                <ZoomOut className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground w-10 text-center">{zoomLevel}m</span>
              <Button variant="outline" size="icon" onClick={handleZoomIn} disabled={zoomLevel === 15} title="Zoom in">
                <ZoomIn className="h-4 w-4" />
              </Button>
            </>
          )}

          {/* PDF Export */}
          {(onExportWeeklyPdf || onExportDailyPdf) && (
            <>
              <div className="h-5 w-px bg-border mx-1" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" title="Esporta PDF">
                    <Printer className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {onExportWeeklyPdf && (
                    <DropdownMenuItem onClick={onExportWeeklyPdf}>PDF Settimanale (tutti)</DropdownMenuItem>
                  )}
                  {onExportDailyPdf && (
                    <DropdownMenuItem onClick={onExportDailyPdf}>PDF Giornaliero (tutti)</DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}

          {/* Map button - day view only */}
          {viewMode === "day" && onShowMap && (
            <>
              <div className="h-5 w-px bg-border mx-1" />
              <Button variant={showMap ? "default" : "outline"} size="icon" onClick={onShowMap} title="Mappa giornaliera">
                <MapPin className="h-4 w-4" />
              </Button>
            </>
          )}

          {/* Recurring button */}
          {onShowRecurring && (
            <Button variant="outline" size="icon" onClick={onShowRecurring} title="Interventi ricorrenti">
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}

          {/* View density toggle */}
          {onViewDensityChange && viewMode !== "month" && (
            <>
              <div className="h-5 w-px bg-border mx-1" />
              <div className="flex border rounded-md overflow-hidden">
                <Button variant={viewDensity === "compact" ? "default" : "ghost"} size="icon" className="rounded-none h-8 w-8" onClick={() => onViewDensityChange("compact")} title="Vista compatta">
                  <List className="h-3.5 w-3.5" />
                </Button>
                <Button variant={viewDensity === "normal" ? "default" : "ghost"} size="icon" className="rounded-none h-8 w-8" onClick={() => onViewDensityChange("normal")} title="Vista normale">
                  <Rows3 className="h-3.5 w-3.5" />
                </Button>
                <Button variant={viewDensity === "expanded" ? "default" : "ghost"} size="icon" className="rounded-none h-8 w-8" onClick={() => onViewDensityChange("expanded")} title="Vista espansa">
                  <AlignJustify className="h-3.5 w-3.5" />
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
