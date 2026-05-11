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
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Building2,
  Plus,
  Trash2,
  Loader2,
  Star,
  Shield,
  User,
  Eye,
  Crown,
} from "lucide-react";
import {
  useAllCompanies,
  useUserCompanyMemberships,
  useAddCompanyMembership,
  useUpdateCompanyMembership,
  useRemoveCompanyMembership,
  CompanyRoleType,
} from "@/hooks/useUserCompanies";

interface UserCompaniesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string | null;
  userName: string;
}

const ROLE_OPTIONS: { value: CompanyRoleType; label: string; icon: React.ReactNode; description: string }[] = [
  { value: "owner", label: "Proprietario", icon: <Crown className="w-3 h-3" />, description: "Controllo completo" },
  { value: "admin", label: "Admin", icon: <Shield className="w-3 h-3" />, description: "Gestione completa" },
  { value: "member", label: "Membro", icon: <User className="w-3 h-3" />, description: "Accesso standard" },
  { value: "viewer", label: "Visualizzatore", icon: <Eye className="w-3 h-3" />, description: "Solo lettura" },
];

export function UserCompaniesDialog({
  open,
  onOpenChange,
  userId,
  userName,
}: UserCompaniesDialogProps) {
  const { data: allCompanies, isLoading: loadingCompanies } = useAllCompanies();
  const { data: memberships, isLoading: loadingMemberships } = useUserCompanyMemberships(userId);
  const addMembership = useAddCompanyMembership();
  const updateMembership = useUpdateCompanyMembership();
  const removeMembership = useRemoveCompanyMembership();

  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<CompanyRoleType>("member");

  const isLoading = loadingCompanies || loadingMemberships;

  // Filter out companies the user already has access to
  const availableCompanies = allCompanies?.filter(
    (company) => !memberships?.some((m) => m.company_id === company.id)
  );

  const handleAddCompany = async () => {
    if (!userId || !selectedCompanyId) return;

    await addMembership.mutateAsync({
      userId,
      companyId: selectedCompanyId,
      role: selectedRole,
      isDefault: memberships?.length === 0,
    });

    setSelectedCompanyId("");
    setSelectedRole("member");
  };

  const handleSetDefault = async (membershipId: string) => {
    // First, unset any existing default
    const currentDefault = memberships?.find((m) => m.is_default);
    if (currentDefault && currentDefault.id !== membershipId) {
      await updateMembership.mutateAsync({
        membershipId: currentDefault.id,
        isDefault: false,
      });
    }

    // Set the new default
    await updateMembership.mutateAsync({
      membershipId,
      isDefault: true,
    });
  };

  const getRoleBadge = (role: CompanyRoleType) => {
    switch (role) {
      case "owner":
        return <Badge className="bg-amber-500 hover:bg-amber-600"><Crown className="w-3 h-3 mr-1" />Proprietario</Badge>;
      case "admin":
        return <Badge variant="destructive"><Shield className="w-3 h-3 mr-1" />Admin</Badge>;
      case "member":
        return <Badge variant="secondary"><User className="w-3 h-3 mr-1" />Membro</Badge>;
      case "viewer":
        return <Badge variant="outline"><Eye className="w-3 h-3 mr-1" />Visualizzatore</Badge>;
      default:
        return <Badge variant="outline">{role}</Badge>;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            Aziende accessibili
          </DialogTitle>
          <DialogDescription>
            Gestisci le aziende a cui <strong>{userName}</strong> può accedere.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Current memberships */}
            <div>
              <h4 className="text-sm font-medium mb-2">Aziende assegnate</h4>
              {memberships && memberships.length > 0 ? (
                <ScrollArea className="h-[200px] pr-4">
                  <div className="space-y-2">
                    {memberships.map((membership) => (
                      <div
                        key={membership.id}
                        className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            {membership.company.logo_url ? (
                              <img
                                src={membership.company.logo_url}
                                alt={membership.company.name}
                                className="w-6 h-6 rounded-full object-cover"
                              />
                            ) : (
                              <Building2 className="w-4 h-4 text-primary" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm">
                                {membership.company.name}
                              </span>
                              {membership.is_default && (
                                <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                              )}
                            </div>
                            <div className="mt-1">
                              {getRoleBadge(membership.role)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Select
                            value={membership.role}
                            onValueChange={(value) =>
                              updateMembership.mutate({
                                membershipId: membership.id,
                                role: value as CompanyRoleType,
                              })
                            }
                          >
                            <SelectTrigger className="w-28 h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ROLE_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  <div className="flex items-center gap-2">
                                    {option.icon}
                                    <span>{option.label}</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {!membership.is_default && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleSetDefault(membership.id)}
                              title="Imposta come predefinita"
                            >
                              <Star className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => removeMembership.mutate(membership.id)}
                            disabled={removeMembership.isPending}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-6 text-muted-foreground bg-muted/30 rounded-lg">
                  <Building2 className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Nessuna azienda assegnata</p>
                </div>
              )}
            </div>

            {/* Add new company */}
            {availableCompanies && availableCompanies.length > 0 && (
              <div className="border-t pt-4">
                <h4 className="text-sm font-medium mb-2">Aggiungi azienda</h4>
                <div className="flex gap-2">
                  <Select
                    value={selectedCompanyId}
                    onValueChange={setSelectedCompanyId}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Seleziona azienda..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableCompanies.map((company) => (
                        <SelectItem key={company.id} value={company.id}>
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4" />
                            <span>{company.name}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={selectedRole}
                    onValueChange={(v) => setSelectedRole(v as CompanyRoleType)}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex items-center gap-2">
                            {option.icon}
                            <span>{option.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={handleAddCompany}
                    disabled={!selectedCompanyId || addMembership.isPending}
                    size="icon"
                  >
                    {addMembership.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Chiudi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
