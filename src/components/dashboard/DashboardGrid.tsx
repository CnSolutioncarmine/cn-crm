import { useState, useMemo, useCallback } from "react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Euro, FileText, Users, Printer, Wifi, WifiOff, AlertTriangle, Activity, Stethoscope, ExternalLink, Map as MapIcon, Radio } from "lucide-react";
import { Link } from "react-router-dom";
import { StatCard } from "./StatCard";
import { RecentQuotes } from "./RecentQuotes";
import { ClientsOverview } from "./ClientsOverview";
import { ContractsExpiring } from "./ContractsExpiring";
import { QuickActions } from "./QuickActions";
import { AlertsWidget } from "./AlertsWidget";
import { DecisionSupportPanel } from "@/components/decision/DecisionSupportPanel";
import { TicketTrendsWidget } from "./TicketTrendsWidget";
import { WarehouseWidget } from "./WarehouseWidget";
import { PaymentsDueWidget } from "./PaymentsDueWidget";
import { DashboardToolbar } from "./DashboardToolbar";
import { DraggableWidget } from "./DraggableWidget";
import { WidgetSettingsDialog } from "./WidgetSettingsDialog";
import {
  useDashboardLayout,
  AVAILABLE_WIDGETS,
  WidgetConfig,
  WidgetSettings,
  DashboardLayoutConfig,
} from "@/hooks/useDashboardLayout";
import { useDashboardStats } from "@/hooks/useDashboardStats";
import { useAuthContext } from "@/contexts/AuthContext";
import { DOTTORE_HOSTNAME } from "@/lib/dottore/hostname";

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

export function DashboardGrid() {
  const { layout, isLoading: layoutLoading, saveLayout, resetLayout, isSaving } = useDashboardLayout();
  const stats = useDashboardStats();
  const { isAdmin, isResponsabileCommerciale } = useAuthContext();
  const canAccessDottore = isAdmin || isResponsabileCommerciale;
  const canAccessTeamLive = isAdmin || isResponsabileCommerciale;
  
  const [isEditing, setIsEditing] = useState(false);
  const [localLayout, setLocalLayout] = useState<DashboardLayoutConfig | null>(null);
  const [settingsWidget, setSettingsWidget] = useState<WidgetConfig | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const activeLayout = localLayout || layout;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const visibleWidgets = useMemo(() => {
    return activeLayout.widgets
      .filter((w) => w.visible)
      .sort((a, b) => a.position - b.position);
  }, [activeLayout.widgets]);

  const hiddenWidgetIds = useMemo(() => {
    return activeLayout.widgets.filter((w) => !w.visible).map((w) => w.id);
  }, [activeLayout.widgets]);

  const leftColumnWidgets = visibleWidgets.filter((w) => w.column === 'left');
  const rightColumnWidgets = visibleWidgets.filter((w) => w.column === 'right');
  const fullWidthWidgets = visibleWidgets.filter((w) => w.column === 'full');

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setLocalLayout((prev) => {
        const current = prev || layout;
        const oldIndex = current.widgets.findIndex((w) => w.id === active.id);
        const newIndex = current.widgets.findIndex((w) => w.id === over.id);

        const newWidgets = arrayMove(current.widgets, oldIndex, newIndex).map(
          (w, index) => ({ ...w, position: index })
        );

        return { ...current, widgets: newWidgets };
      });
    }
  }, [layout]);

  const handleToggleEdit = () => {
    if (isEditing) {
      setLocalLayout(null);
    } else {
      setLocalLayout(layout);
    }
    setIsEditing(!isEditing);
  };

  const handleSave = () => {
    if (localLayout) {
      saveLayout(localLayout);
      setIsEditing(false);
      setLocalLayout(null);
    }
  };

  const handleReset = () => {
    resetLayout();
    setLocalLayout(null);
    setIsEditing(false);
  };

  const handleRemoveWidget = (widgetId: string) => {
    setLocalLayout((prev) => {
      const current = prev || layout;
      return {
        ...current,
        widgets: current.widgets.map((w) =>
          w.id === widgetId ? { ...w, visible: false } : w
        ),
      };
    });
  };

  const handleAddWidget = (widgetId: string) => {
    setLocalLayout((prev) => {
      const current = prev || layout;
      const widgetInfo = AVAILABLE_WIDGETS.find((w) => w.id === widgetId);
      const maxPosition = Math.max(...current.widgets.map((w) => w.position), -1);

      return {
        ...current,
        widgets: current.widgets.map((w) =>
          w.id === widgetId
            ? { ...w, visible: true, position: maxPosition + 1, column: widgetInfo?.defaultColumn || 'right' }
            : w
        ),
      };
    });
  };

  const handleOpenSettings = (widget: WidgetConfig) => {
    setSettingsWidget(widget);
    setSettingsOpen(true);
  };

  const handleSaveSettings = (widgetId: string, settings: WidgetSettings) => {
    setLocalLayout((prev) => {
      const current = prev || layout;
      return {
        ...current,
        widgets: current.widgets.map((w) =>
          w.id === widgetId ? { ...w, settings } : w
        ),
      };
    });
  };

  const renderWidget = (widget: WidgetConfig) => {
    const widgetInfo = AVAILABLE_WIDGETS.find((w) => w.id === widget.id);
    const settings = widget.settings || {};

    const content = (() => {
      switch (widget.id) {
        case 'ticket-trends':
          return <TicketTrendsWidget />;
        case 'recent-quotes':
          return <RecentQuotes maxItems={settings.maxItems} />;
        case 'clients-overview':
          return <ClientsOverview maxItems={settings.maxItems} />;
        case 'quick-actions':
          return <QuickActions />;
        case 'warehouse':
          return <WarehouseWidget />;
        case 'payments-due':
          return <PaymentsDueWidget />;
        case 'alerts':
          return <AlertsWidget compact={settings.compact ?? true} maxItems={settings.maxItems || 3} />;
        case 'decision-support':
          return <DecisionSupportPanel compact={settings.compact ?? true} />;
        case 'contracts-expiring':
          return <ContractsExpiring daysAhead={settings.daysAhead} maxItems={settings.maxItems} />;
        default:
          return null;
      }
    })();

    if (!content) return null;

    if (isEditing) {
      return (
        <DraggableWidget
          key={widget.id}
          id={widget.id}
          isEditing={isEditing}
          title={widgetInfo?.name}
          onRemove={() => handleRemoveWidget(widget.id)}
          onSettings={() => handleOpenSettings(widget)}
        >
          {content}
        </DraggableWidget>
      );
    }

    return <div key={widget.id}>{content}</div>;
  };

  const allWidgetIds = visibleWidgets.map((w) => w.id);

  return (
    <div className="space-y-4 md:space-y-8">
      <DashboardToolbar
        isEditing={isEditing}
        onToggleEdit={handleToggleEdit}
        onSave={handleSave}
        onReset={handleReset}
        onAddWidget={handleAddWidget}
        hiddenWidgets={hiddenWidgetIds}
        isSaving={isSaving}
        widgets={activeLayout.widgets}
      />

      {/* Stats Row */}
      {activeLayout.preferences.statsRowVisible && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
            <StatCard
              title="MRR"
              value={formatCurrency(stats.mrr)}
              change={stats.mrrChange || undefined}
              icon={<Euro className="w-4 h-4 md:w-5 md:h-5 text-primary" />}
              variant="primary"
              loading={stats.isLoading}
            />
            <StatCard
              title="Preventivi"
              value={stats.quotesCount.toString()}
              change={stats.quotesThisMonth > 0 ? { value: `+${stats.quotesThisMonth}`, trend: "up" } : undefined}
              icon={<FileText className="w-4 h-4 md:w-5 md:h-5 text-muted-foreground" />}
              loading={stats.isLoading}
            />
            <StatCard
              title="Clienti"
              value={stats.clientsCount.toString()}
              change={stats.newClientsThisMonth > 0 ? { value: `+${stats.newClientsThisMonth}`, trend: "up" } : undefined}
              icon={<Users className="w-4 h-4 md:w-5 md:h-5 text-muted-foreground" />}
              loading={stats.isLoading}
            />
            <StatCard
              title="Macchine"
              value={stats.machinesCount.toString()}
              change={stats.newMachinesThisMonth > 0 ? { value: `+${stats.newMachinesThisMonth}`, trend: "up" } : undefined}
              icon={<Printer className="w-4 h-4 md:w-5 md:h-5 text-muted-foreground" />}
              variant="accent"
              loading={stats.isLoading}
            />
          </div>

          {/* MPS Fleet Stats Row */}
          {stats.mpsDevicesTotal > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
              <StatCard
                title="Dispositivi Online"
                value={`${stats.mpsDevicesOnline} / ${stats.mpsDevicesTotal}`}
                change={stats.mpsDevicesOffline > 0 ? { value: `${stats.mpsDevicesOffline} offline`, trend: "down" } : { value: "Tutti online", trend: "up" }}
                icon={<Wifi className="w-4 h-4 md:w-5 md:h-5 text-primary" />}
                loading={stats.isLoading}
              />
              <StatCard
                title="Toner Critico"
                value={stats.mpsCriticalToner.toString()}
                change={stats.mpsLowToner > 0 ? { value: `${stats.mpsLowToner} in esaurimento`, trend: "down" } : undefined}
                icon={<AlertTriangle className="w-4 h-4 md:w-5 md:h-5 text-destructive" />}
                variant={stats.mpsCriticalToner > 0 ? "primary" : undefined}
                loading={stats.isLoading}
              />
              <StatCard
                title="Volumi Stampa"
                value={new Intl.NumberFormat("it-IT").format(stats.mpsTotalPages)}
                icon={<Activity className="w-4 h-4 md:w-5 md:h-5 text-muted-foreground" />}
                loading={stats.isLoading}
              />
              <StatCard
                title="Toner Medio"
                value={`${stats.mpsAvgToner}%`}
                icon={<Printer className="w-4 h-4 md:w-5 md:h-5 text-muted-foreground" />}
                loading={stats.isLoading}
              />
            </div>
          )}
        </>
      )}

      {/* Il Dottore delle Stampanti — accesso rapido per admin & responsabile commerciale */}
      {canAccessDottore && (
        <a
          href={`https://${DOTTORE_HOSTNAME}/dottore`}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative block overflow-hidden rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card p-5 shadow-card transition-all hover:shadow-lg hover:border-primary/40"
        >
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/10 transition-transform group-hover:scale-125" />
          <div className="relative flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Stethoscope className="h-6 w-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-foreground truncate">Il Dottore delle Stampanti</p>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              </div>
              <p className="text-sm text-muted-foreground truncate">
                Preventivatore vendor esterni · gestione listino & pratiche
              </p>
            </div>
          </div>
        </a>
      )}

      {/* Team Live — Mappa & Attività tecnici */}
      {canAccessTeamLive && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            to="/team/mappa-live"
            className="group flex items-center gap-4 rounded-xl border bg-card p-4 shadow-card transition-all hover:shadow-lg hover:border-primary/40"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <MapIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold truncate">Mappa Tecnici Live</p>
              <p className="text-sm text-muted-foreground truncate">
                Posizione e stato in tempo reale
              </p>
            </div>
          </Link>
          <Link
            to="/team/attivita-live"
            className="group flex items-center gap-4 rounded-xl border bg-card p-4 shadow-card transition-all hover:shadow-lg hover:border-primary/40"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <Radio className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold truncate">Attività Tecnici Live</p>
              <p className="text-sm text-muted-foreground truncate">
                Cosa sta facendo ogni tecnico ora
              </p>
            </div>
          </Link>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={allWidgetIds} strategy={verticalListSortingStrategy}>
          {/* Full Width Widgets */}
          {fullWidthWidgets.length > 0 && (
            <div className="space-y-4 md:space-y-6">
              {fullWidthWidgets.map(renderWidget)}
            </div>
          )}

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
            {/* Left Column */}
            <div className="lg:col-span-2 space-y-4 md:space-y-6">
              {leftColumnWidgets.map(renderWidget)}
            </div>

            {/* Right Column */}
            <div className="space-y-4 md:space-y-6">
              {rightColumnWidgets.map(renderWidget)}
            </div>
          </div>
        </SortableContext>
      </DndContext>

      <WidgetSettingsDialog
        widget={settingsWidget}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
