import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Loader2, 
  Shield, 
  Eye, 
  Pencil, 
  Wand2,
  Check,
  Users,
  Briefcase,
  Package,
  Settings,
  LayoutDashboard,
  MessageSquare,
  FileText,
  Printer,
  Truck,
  Ticket,
  BarChart3,
} from "lucide-react";
import { 
  useUserModulePermissions, 
  useSetModulePermissions,
  ALL_MODULES,
  MODULE_LABELS,
  ModuleKey,
  ROLE_PRESETS,
  RolePreset,
} from "@/hooks/useModulePermissions";
import { cn } from "@/lib/utils";

interface UserPermissionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string | null;
  userName: string;
}

interface PermissionState {
  can_view: boolean;
  can_edit: boolean;
}

// Module categories for better organization
const MODULE_CATEGORIES = {
  core: {
    label: "Principali",
    icon: LayoutDashboard,
    modules: ['dashboard', 'chat'] as ModuleKey[],
  },
  sales: {
    label: "Commerciale",
    icon: Briefcase,
    modules: ['clienti', 'preventivi', 'contratti', 'prodotti'] as ModuleKey[],
  },
  operations: {
    label: "Operazioni",
    icon: Package,
    modules: ['mif', 'ticket', 'spedizioni'] as ModuleKey[],
  },
  management: {
    label: "Gestione",
    icon: Settings,
    modules: ['hr', 'report', 'impostazioni'] as ModuleKey[],
  },
};

const MODULE_ICONS: Record<ModuleKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  chat: MessageSquare,
  clienti: Users,
  preventivi: FileText,
  contratti: FileText,
  prodotti: Package,
  mif: Printer,
  ticket: Ticket,
  spedizioni: Truck,
  hr: Users,
  report: BarChart3,
  impostazioni: Settings,
  analytics: BarChart3,
};

const PRESET_CONFIGS = [
  { 
    key: 'admin' as RolePreset, 
    label: 'Admin', 
    description: 'Accesso completo', 
    color: 'bg-destructive text-destructive-foreground',
    borderColor: 'border-destructive',
  },
  { 
    key: 'hr' as RolePreset, 
    label: 'HR', 
    description: 'Dashboard, HR, Chat, Report',
    color: 'bg-blue-500 text-white',
    borderColor: 'border-blue-500',
  },
  { 
    key: 'user' as RolePreset, 
    label: 'Utente', 
    description: 'Dashboard, Chat',
    color: 'bg-primary text-primary-foreground',
    borderColor: 'border-primary',
  },
];

export function UserPermissionsDialog({
  open,
  onOpenChange,
  userId,
  userName,
}: UserPermissionsDialogProps) {
  const { data: existingPermissions, isLoading } = useUserModulePermissions(userId || undefined);
  const setPermissions = useSetModulePermissions();
  const [activeTab, setActiveTab] = useState("presets");
  
  const [permissions, setPermissionsState] = useState<Record<ModuleKey, PermissionState>>(() => {
    const initial: Record<ModuleKey, PermissionState> = {} as Record<ModuleKey, PermissionState>;
    ALL_MODULES.forEach(module => {
      initial[module] = { can_view: false, can_edit: false };
    });
    return initial;
  });

  // Load existing permissions when data is available
  useEffect(() => {
    if (existingPermissions) {
      const newState: Record<ModuleKey, PermissionState> = {} as Record<ModuleKey, PermissionState>;
      ALL_MODULES.forEach(module => {
        const existing = existingPermissions.find(p => p.module_key === module);
        newState[module] = {
          can_view: existing?.can_view ?? false,
          can_edit: existing?.can_edit ?? false,
        };
      });
      setPermissionsState(newState);
    }
  }, [existingPermissions]);

  const handleViewChange = (module: ModuleKey, checked: boolean) => {
    setPermissionsState(prev => ({
      ...prev,
      [module]: {
        ...prev[module],
        can_view: checked,
        can_edit: checked ? prev[module].can_edit : false,
      },
    }));
  };

  const handleEditChange = (module: ModuleKey, checked: boolean) => {
    setPermissionsState(prev => ({
      ...prev,
      [module]: {
        ...prev[module],
        can_edit: checked,
        can_view: checked ? true : prev[module].can_view,
      },
    }));
  };

  const handleApplyPreset = (preset: RolePreset) => {
    const presetPermissions = ROLE_PRESETS[preset];
    const newState: Record<ModuleKey, PermissionState> = {} as Record<ModuleKey, PermissionState>;
    
    ALL_MODULES.forEach(module => {
      const presetPerm = presetPermissions.find(p => p.module_key === module);
      newState[module] = {
        can_view: presetPerm?.can_view ?? false,
        can_edit: presetPerm?.can_edit ?? false,
      };
    });
    
    setPermissionsState(newState);
    setActiveTab("custom");
  };

  const handleSave = async () => {
    if (!userId) return;

    const permissionsToSave = ALL_MODULES
      .filter(module => permissions[module].can_view || permissions[module].can_edit)
      .map(module => ({
        module_key: module,
        can_view: permissions[module].can_view,
        can_edit: permissions[module].can_edit,
      }));

    await setPermissions.mutateAsync({
      userId,
      permissions: permissionsToSave,
    });

    onOpenChange(false);
  };

  const handleToggleCategory = (modules: ModuleKey[], type: 'view' | 'edit') => {
    const allChecked = modules.every(m => 
      type === 'view' ? permissions[m].can_view : permissions[m].can_edit
    );
    
    setPermissionsState(prev => {
      const newState = { ...prev };
      modules.forEach(module => {
        if (type === 'view') {
          newState[module] = { 
            ...newState[module], 
            can_view: !allChecked,
            can_edit: !allChecked ? newState[module].can_edit : false,
          };
        } else {
          newState[module] = { 
            can_view: true, 
            can_edit: !allChecked,
          };
        }
      });
      return newState;
    });
  };

  // Count active permissions
  const activeCount = ALL_MODULES.filter(m => permissions[m].can_view).length;
  const editCount = ALL_MODULES.filter(m => permissions[m].can_edit).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Permessi Moduli
          </DialogTitle>
          <DialogDescription className="flex items-center justify-between">
            <span>{userName}</span>
            <div className="flex gap-2">
              <Badge variant="outline" className="text-xs">
                <Eye className="w-3 h-3 mr-1" />
                {activeCount} moduli
              </Badge>
              <Badge variant="outline" className="text-xs">
                <Pencil className="w-3 h-3 mr-1" />
                {editCount} in modifica
              </Badge>
            </div>
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="presets" className="gap-2">
                <Wand2 className="w-4 h-4" />
                Preset Ruoli
              </TabsTrigger>
              <TabsTrigger value="custom" className="gap-2">
                <Settings className="w-4 h-4" />
                Personalizzato
              </TabsTrigger>
            </TabsList>

            <TabsContent value="presets" className="flex-1 overflow-auto mt-4">
              <div className="grid gap-3">
                {PRESET_CONFIGS.map(preset => (
                  <button
                    key={preset.key}
                    onClick={() => handleApplyPreset(preset.key)}
                    className={cn(
                      "p-4 rounded-lg border-2 text-left transition-all hover:shadow-md",
                      "border-border hover:border-primary/50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-10 h-10 rounded-lg flex items-center justify-center",
                        preset.color
                      )}>
                        <Shield className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{preset.label}</p>
                        <p className="text-sm text-muted-foreground">{preset.description}</p>
                      </div>
                      <Wand2 className="w-5 h-5 text-muted-foreground" />
                    </div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-4 text-center">
                Clicca un preset per applicarlo e passare alla vista personalizzata
              </p>
            </TabsContent>

            <TabsContent value="custom" className="flex-1 overflow-hidden mt-4">
              <ScrollArea className="h-[350px] pr-4">
                <div className="space-y-6">
                  {Object.entries(MODULE_CATEGORIES).map(([key, category]) => {
                    const CategoryIcon = category.icon;
                    const allView = category.modules.every(m => permissions[m].can_view);
                    const allEdit = category.modules.every(m => permissions[m].can_edit);
                    
                    return (
                      <div key={key} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <CategoryIcon className="w-4 h-4 text-muted-foreground" />
                            {category.label}
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => handleToggleCategory(category.modules, 'view')}
                              className={cn(
                                "flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors",
                                allView ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground hover:bg-muted/80"
                              )}
                            >
                              <Eye className="w-3 h-3" />
                              {allView ? "Tutti" : "Nessuno"}
                            </button>
                            <button
                              onClick={() => handleToggleCategory(category.modules, 'edit')}
                              className={cn(
                                "flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors",
                                allEdit ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground hover:bg-muted/80"
                              )}
                            >
                              <Pencil className="w-3 h-3" />
                              {allEdit ? "Tutti" : "Nessuno"}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          {category.modules.map((module) => {
                            const ModuleIcon = MODULE_ICONS[module];
                            return (
                              <div 
                                key={module}
                                className={cn(
                                  "flex items-center justify-between p-2.5 rounded-lg transition-colors",
                                  permissions[module].can_view ? "bg-primary/5" : "bg-muted/30"
                                )}
                              >
                                <div className="flex items-center gap-2">
                                  <ModuleIcon className="w-4 h-4 text-muted-foreground" />
                                  <span className="text-sm">{MODULE_LABELS[module]}</span>
                                </div>
                                <div className="flex items-center gap-4">
                                  <label className="flex items-center gap-1.5 cursor-pointer">
                                    <Checkbox
                                      checked={permissions[module].can_view}
                                      onCheckedChange={(checked) => handleViewChange(module, checked as boolean)}
                                    />
                                    <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                                  </label>
                                  <label className="flex items-center gap-1.5 cursor-pointer">
                                    <Checkbox
                                      checked={permissions[module].can_edit}
                                      onCheckedChange={(checked) => handleEditChange(module, checked as boolean)}
                                    />
                                    <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                                  </label>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={setPermissions.isPending}
          >
            Annulla
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={setPermissions.isPending || isLoading}
          >
            {setPermissions.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Salvataggio...
              </>
            ) : (
              <>
                <Check className="w-4 h-4 mr-2" />
                Salva Permessi
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
