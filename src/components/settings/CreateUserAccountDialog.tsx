import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Loader2, 
  UserPlus, 
  AlertCircle, 
  Shield, 
  ArrowRight, 
  ArrowLeft,
  Check,
  Eye,
  Pencil,
  Users,
  Briefcase,
  MessageSquare,
  LayoutDashboard,
  FileText,
  Settings,
  Package,
  Truck,
  Printer,
  BarChart3,
  Ticket,
  Building2,
  Star,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { AppRole } from "@/hooks/useUserRoles";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  ROLE_PRESETS, 
  ROLE_PRESET_LABELS, 
  RolePreset, 
  ModuleKey, 
  MODULE_LABELS, 
  ALL_MODULES 
} from "@/hooks/useModulePermissions";
import { useAllCompanies } from "@/hooks/useUserCompanies";
import { cn } from "@/lib/utils";

interface CreateUserAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: {
    id: string;
    user_id: string | null;
    first_name: string;
    last_name: string;
    work_email: string | null;
  } | null;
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

export function CreateUserAccountDialog({
  open,
  onOpenChange,
  employee,
}: CreateUserAccountDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: allCompanies, isLoading: loadingCompanies } = useAllCompanies();
  
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AppRole>("user");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Selected companies with roles
  const [selectedCompanies, setSelectedCompanies] = useState<{ companyId: string; isDefault: boolean }[]>([]);

  const [permissions, setPermissionsState] = useState<Record<ModuleKey, PermissionState>>(() => {
    const initial: Record<ModuleKey, PermissionState> = {} as Record<ModuleKey, PermissionState>;
    ALL_MODULES.forEach(module => {
      initial[module] = { can_view: false, can_edit: false };
    });
    return initial;
  });

  // Reset form when dialog opens
  const handleOpenChange = (open: boolean) => {
    if (open && employee) {
      setEmail(employee.work_email || "");
      setPassword("");
      setRole("user");
      setError(null);
      setStep(1);
      setSelectedCompanies([]);
      // Apply default user preset
      applyPreset("user");
    }
    onOpenChange(open);
  };

  const toggleCompanySelection = (companyId: string) => {
    setSelectedCompanies(prev => {
      const exists = prev.find(c => c.companyId === companyId);
      if (exists) {
        return prev.filter(c => c.companyId !== companyId);
      } else {
        // If this is the first company, set it as default
        const isDefault = prev.length === 0;
        return [...prev, { companyId, isDefault }];
      }
    });
  };

  const setDefaultCompany = (companyId: string) => {
    setSelectedCompanies(prev => 
      prev.map(c => ({
        ...c,
        isDefault: c.companyId === companyId
      }))
    );
  };

  const applyPreset = (preset: RolePreset) => {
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
  };

  const handleRoleSelect = (selectedRole: AppRole) => {
    setRole(selectedRole);
    applyPreset(selectedRole as RolePreset);
  };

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

  const handleSubmit = async () => {
    if (!employee) return;
    if (!email || !password) {
      setError("Email e password sono obbligatori");
      return;
    }
    
    if (password.length < 6) {
      setError("La password deve essere di almeno 6 caratteri");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Create the user account
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: employee.first_name,
            last_name: employee.last_name,
          },
        },
      });

      if (signUpError) throw signUpError;
      
      if (!signUpData.user) {
        throw new Error("Errore nella creazione dell'utente");
      }

      const userId = signUpData.user.id;

      // Link user to employee
      const { error: linkError } = await supabase
        .from("employees")
        .update({ 
          user_id: userId,
          work_email: email,
        })
        .eq("id", employee.id);

      if (linkError) throw linkError;

      // Assign role
      const { error: roleError } = await supabase
        .from("user_roles")
        .insert([{ user_id: userId, role }]);

      if (roleError) throw roleError;

      // Save permissions
      const permissionsToSave = ALL_MODULES
        .filter(module => permissions[module].can_view || permissions[module].can_edit)
        .map(module => ({
          user_id: userId,
          module_key: module,
          can_view: permissions[module].can_view,
          can_edit: permissions[module].can_edit,
        }));

      if (permissionsToSave.length > 0) {
        const { error: permError } = await supabase
          .from("module_permissions")
          .insert(permissionsToSave);

        if (permError) throw permError;
      }

      // Save company memberships
      if (selectedCompanies.length > 0) {
        const membershipsToSave = selectedCompanies.map(c => ({
          user_id: userId,
          company_id: c.companyId,
          role: 'member' as const,
          is_default: c.isDefault,
        }));

        const { error: membershipError } = await supabase
          .from("company_memberships")
          .insert(membershipsToSave);

        if (membershipError) throw membershipError;
      }

      toast({
        title: "Account creato",
        description: `Account creato per ${employee.first_name} ${employee.last_name} con ruolo ${role}`,
      });

      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["module-permissions"] });
      queryClient.invalidateQueries({ queryKey: ["user-company-memberships"] });
      
      onOpenChange(false);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Errore sconosciuto";
      setError(errorMessage);
      toast({
        title: "Errore",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const canProceedStep1 = email && password && password.length >= 6;

  if (!employee) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            Crea Account Utente
          </DialogTitle>
          <DialogDescription>
            {employee.first_name} {employee.last_name}
          </DialogDescription>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 py-4">
          <div className={cn(
            "flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-colors",
            step >= 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          )}>
            {step > 1 ? <Check className="w-4 h-4" /> : "1"}
          </div>
          <div className={cn("w-8 h-1 rounded", step >= 2 ? "bg-primary" : "bg-muted")} />
          <div className={cn(
            "flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-colors",
            step >= 2 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          )}>
            {step > 2 ? <Check className="w-4 h-4" /> : "2"}
          </div>
          <div className={cn("w-8 h-1 rounded", step >= 3 ? "bg-primary" : "bg-muted")} />
          <div className={cn(
            "flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-colors",
            step >= 3 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          )}>
            {step > 3 ? <Check className="w-4 h-4" /> : "3"}
          </div>
          <div className={cn("w-8 h-1 rounded", step >= 4 ? "bg-primary" : "bg-muted")} />
          <div className={cn(
            "flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-colors",
            step >= 4 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          )}>
            4
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          {/* Step 1: Credentials */}
          {step === 1 && (
            <div className="space-y-4 p-1">
              <div className="text-center mb-4">
                <h3 className="font-semibold">Credenziali di Accesso</h3>
                <p className="text-sm text-muted-foreground">Imposta email e password per l'utente</p>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@esempio.it"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password Temporanea</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimo 6 caratteri"
                  minLength={6}
                />
                <p className="text-xs text-muted-foreground">
                  L'utente potrà cambiarla al primo accesso
                </p>
              </div>
            </div>
          )}

          {/* Step 2: Role Selection */}
          {step === 2 && (
            <div className="space-y-4 p-1">
              <div className="text-center mb-4">
                <h3 className="font-semibold">Seleziona Ruolo</h3>
                <p className="text-sm text-muted-foreground">Il ruolo determina i permessi predefiniti</p>
              </div>

              <div className="grid gap-3">
                {/* Admin */}
                <button
                  onClick={() => handleRoleSelect("admin")}
                  className={cn(
                    "p-4 rounded-lg border-2 text-left transition-all",
                    role === "admin" 
                      ? "border-destructive bg-destructive/5" 
                      : "border-border hover:border-destructive/50"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center",
                      role === "admin" ? "bg-destructive text-destructive-foreground" : "bg-muted"
                    )}>
                      <Shield className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">Amministratore</p>
                      <p className="text-sm text-muted-foreground">
                        Accesso completo a tutti i moduli e impostazioni
                      </p>
                    </div>
                    {role === "admin" && <Check className="w-5 h-5 text-destructive" />}
                  </div>
                </button>

                {/* HR */}
                <button
                  onClick={() => handleRoleSelect("hr")}
                  className={cn(
                    "p-4 rounded-lg border-2 text-left transition-all",
                    role === "hr" 
                      ? "border-blue-500 bg-blue-500/5" 
                      : "border-border hover:border-blue-500/50"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center",
                      role === "hr" ? "bg-blue-500 text-white" : "bg-muted"
                    )}>
                      <Users className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">HR Manager</p>
                      <p className="text-sm text-muted-foreground">
                        Dashboard, Risorse Umane, Chat e Report
                      </p>
                    </div>
                  {role === "hr" && <Check className="w-5 h-5 text-blue-500" />}
                  </div>
                </button>

                {/* Commerciale */}
                <button
                  onClick={() => handleRoleSelect("commerciale")}
                  className={cn(
                    "p-4 rounded-lg border-2 text-left transition-all",
                    role === "commerciale" 
                      ? "border-green-500 bg-green-500/5" 
                      : "border-border hover:border-green-500/50"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center",
                      role === "commerciale" ? "bg-green-500 text-white" : "bg-muted"
                    )}>
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">Commerciale</p>
                      <p className="text-sm text-muted-foreground">
                        Clienti, Preventivi, Contratti, MIF, Prodotti e Chat
                      </p>
                    </div>
                    {role === "commerciale" && <Check className="w-5 h-5 text-green-500" />}
                  </div>
                </button>

                {/* User */}
                <button
                  onClick={() => handleRoleSelect("user")}
                  className={cn(
                    "p-4 rounded-lg border-2 text-left transition-all",
                    role === "user" 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center",
                      role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                    )}>
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">Utente Standard</p>
                      <p className="text-sm text-muted-foreground">
                        Dashboard e Chat (permessi personalizzabili)
                      </p>
                    </div>
                    {role === "user" && <Check className="w-5 h-5 text-primary" />}
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Fine-tune Permissions */}
          {step === 3 && (
            <div className="space-y-4 p-1">
              <div className="text-center mb-2">
                <h3 className="font-semibold">Personalizza Permessi</h3>
                <p className="text-sm text-muted-foreground">
                  Modifica i permessi del ruolo <Badge variant="outline">{role}</Badge>
                </p>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <ScrollArea className="h-[300px] pr-4">
                <div className="space-y-6">
                  {Object.entries(MODULE_CATEGORIES).map(([key, category]) => {
                    const CategoryIcon = category.icon;
                    return (
                      <div key={key} className="space-y-2">
                        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                          <CategoryIcon className="w-4 h-4" />
                          {category.label}
                        </div>
                        <div className="space-y-1">
                          {category.modules.map((module) => {
                            const ModuleIcon = MODULE_ICONS[module];
                            return (
                              <div 
                                key={module}
                                className={cn(
                                  "flex items-center justify-between p-2 rounded-lg transition-colors",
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

              <div className="flex items-center gap-4 pt-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Eye className="w-3 h-3" /> Visualizza
                </div>
                <div className="flex items-center gap-1">
                  <Pencil className="w-3 h-3" /> Modifica
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Company Assignment */}
          {step === 4 && (
            <div className="space-y-4 p-1">
              <div className="text-center mb-2">
                <h3 className="font-semibold">Assegna Aziende</h3>
                <p className="text-sm text-muted-foreground">
                  Seleziona le aziende a cui l'utente può accedere
                </p>
              </div>

              {loadingCompanies ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : (
                <ScrollArea className="h-[300px] pr-4">
                  <div className="space-y-2">
                    {allCompanies?.map((company) => {
                      const isSelected = selectedCompanies.some(c => c.companyId === company.id);
                      const isDefault = selectedCompanies.find(c => c.companyId === company.id)?.isDefault;
                      
                      return (
                        <div
                          key={company.id}
                          className={cn(
                            "flex items-center justify-between p-3 rounded-lg border-2 cursor-pointer transition-all",
                            isSelected 
                              ? "border-primary bg-primary/5" 
                              : "border-border hover:border-primary/50"
                          )}
                          onClick={() => toggleCompanySelection(company.id)}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                              {company.logo_url ? (
                                <img src={company.logo_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                              ) : (
                                <Building2 className="w-4 h-4 text-muted-foreground" />
                              )}
                            </div>
                            <span className="font-medium">{company.name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {isSelected && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className={cn("h-7 px-2", isDefault && "text-amber-500")}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDefaultCompany(company.id);
                                }}
                                title="Imposta come predefinita"
                              >
                                <Star className={cn("w-4 h-4", isDefault && "fill-amber-500")} />
                              </Button>
                            )}
                            {isSelected && <Check className="w-5 h-5 text-primary" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}

              <p className="text-xs text-muted-foreground text-center">
                {selectedCompanies.length === 0 
                  ? "Seleziona almeno un'azienda" 
                  : `${selectedCompanies.length} azienda/e selezionata/e`}
              </p>
            </div>
          )}
        </div>

        <Separator />

        <DialogFooter className="flex-row justify-between sm:justify-between">
          <div>
            {step > 1 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep(step - 1)}
                disabled={isLoading}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Indietro
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Annulla
            </Button>
            
            {step < 4 ? (
              <Button
                onClick={() => setStep(step + 1)}
                disabled={step === 1 && !canProceedStep1}
              >
                Avanti
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={isLoading || selectedCompanies.length === 0}>
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creazione...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 mr-2" />
                    Crea Account
                  </>
                )}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
