import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { 
  Users, 
  Shield, 
  Settings, 
  UserPlus,
  Loader2,
  CheckCircle2,
  XCircle,
  Trash2,
  Building2,
} from "lucide-react";
import { useUsersWithRoles, useAssignRole, useDeleteUserAccount, AppRole } from "@/hooks/useUserRoles";
import { useSetModulePermissions, ROLE_PRESETS, RolePreset } from "@/hooks/useModulePermissions";
import { CreateUserAccountDialog } from "./CreateUserAccountDialog";
import { UserPermissionsDialog } from "./UserPermissionsDialog";
import { UserCompaniesDialog } from "./UserCompaniesDialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/hooks/use-toast";

export function UserManagementTab() {
  const { data: users, isLoading } = useUsersWithRoles();
  const assignRole = useAssignRole();
  const deleteAccount = useDeleteUserAccount();
  const setPermissions = useSetModulePermissions();
  const isMobile = useIsMobile();
  const { toast } = useToast();
  
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<{
    id: string;
    user_id: string | null;
    first_name: string;
    last_name: string;
    work_email: string | null;
  } | null>(null);
  
  const [permissionsDialogOpen, setPermissionsDialogOpen] = useState(false);
  const [selectedUserForPermissions, setSelectedUserForPermissions] = useState<{
    user_id: string;
    name: string;
  } | null>(null);

  const [companiesDialogOpen, setCompaniesDialogOpen] = useState(false);
  const [selectedUserForCompanies, setSelectedUserForCompanies] = useState<{
    user_id: string;
    name: string;
  } | null>(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<{
    userId: string;
    employeeId: string;
    name: string;
  } | null>(null);

  const handleRoleChange = async (userId: string, role: AppRole, existingRoleId?: string | null) => {
    await assignRole.mutateAsync({ userId, role, existingRoleId });
    
    // Apply role preset permissions
    const preset = ROLE_PRESETS[role as RolePreset];
    if (preset) {
      await setPermissions.mutateAsync({
        userId,
        permissions: preset,
      });
      toast({
        title: "Permessi applicati",
        description: `Permessi predefiniti per ruolo "${role}" applicati automaticamente.`,
      });
    }
  };

  const handleApplyPreset = async (userId: string, role: RolePreset) => {
    const preset = ROLE_PRESETS[role];
    if (preset) {
      await setPermissions.mutateAsync({
        userId,
        permissions: preset,
      });
      toast({
        title: "Preset applicato",
        description: `Permessi predefiniti per ruolo "${role}" applicati.`,
      });
    }
  };

  const openPermissionsDialog = (userId: string, name: string) => {
    setSelectedUserForPermissions({ user_id: userId, name });
    setPermissionsDialogOpen(true);
  };

  const openCompaniesDialog = (userId: string, name: string) => {
    setSelectedUserForCompanies({ user_id: userId, name });
    setCompaniesDialogOpen(true);
  };

  const openDeleteDialog = (userId: string, employeeId: string, name: string) => {
    setUserToDelete({ userId, employeeId, name });
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (userToDelete) {
      await deleteAccount.mutateAsync({
        userId: userToDelete.userId,
        employeeId: userToDelete.employeeId,
      });
      setDeleteDialogOpen(false);
      setUserToDelete(null);
    }
  };

  const getRoleBadge = (role?: AppRole | null) => {
    switch (role) {
      case 'admin':
        return <Badge variant="destructive">Admin</Badge>;
      case 'hr':
        return <Badge className="bg-blue-500 hover:bg-blue-600">HR</Badge>;
      case 'commerciale':
        return <Badge className="bg-green-500 hover:bg-green-600">Commerciale</Badge>;
      case 'user':
        return <Badge variant="secondary">Utente</Badge>;
      default:
        return <Badge variant="outline">Nessun ruolo</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Mobile card view
  const UserCard = ({ user }: { user: typeof users extends (infer U)[] ? U : never }) => (
    <Card className="mb-3">
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-3">
          <div>
            <p className="font-medium">{user.first_name} {user.last_name}</p>
            <p className="text-sm text-muted-foreground">{user.company_role}</p>
            {user.work_email && (
              <p className="text-xs text-muted-foreground mt-1">{user.work_email}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {user.user_id ? (
              <CheckCircle2 className="w-4 h-4 text-green-500" />
            ) : (
              <XCircle className="w-4 h-4 text-muted-foreground" />
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2 mb-3">
          {getRoleBadge(user.role)}
        </div>
        
        <div className="flex flex-wrap gap-2">
          {user.user_id ? (
            <>
              <Select
                value={user.role || ""}
                onValueChange={(value) => handleRoleChange(user.user_id!, value as AppRole, user.role_id)}
              >
                <SelectTrigger className="w-32 h-8 text-xs">
                  <SelectValue placeholder="Ruolo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">Utente</SelectItem>
                  <SelectItem value="commerciale">Commerciale</SelectItem>
                  <SelectItem value="hr">HR</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => openPermissionsDialog(user.user_id!, `${user.first_name} ${user.last_name}`)}
              >
                <Settings className="w-3 h-3 mr-1" />
                Permessi
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => openCompaniesDialog(user.user_id!, `${user.first_name} ${user.last_name}`)}
              >
                <Building2 className="w-3 h-3 mr-1" />
                Aziende
                {user.company_count !== undefined && user.company_count > 0 && (
                  <Badge variant="secondary" className="ml-1 h-5 px-1.5">{user.company_count}</Badge>
                )}
              </Button>
              <Button 
                variant="destructive" 
                size="sm"
                onClick={() => openDeleteDialog(user.user_id!, user.id, `${user.first_name} ${user.last_name}`)}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </>
          ) : (
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => {
                setSelectedEmployee({
                  id: user.id,
                  user_id: user.user_id,
                  first_name: user.first_name,
                  last_name: user.last_name,
                  work_email: user.work_email,
                });
                setCreateDialogOpen(true);
              }}
            >
              <UserPlus className="w-3 h-3 mr-1" />
              Crea Account
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Gestione Utenti e Permessi
          </CardTitle>
          <CardDescription>
            Gestisci gli account utente, assegna ruoli e configura i permessi di accesso ai moduli.
            Cambiando il ruolo vengono applicati automaticamente i permessi predefiniti.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Legend */}
          <div className="flex flex-wrap gap-4 mb-6 p-4 bg-muted/50 rounded-lg text-sm">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-destructive" />
              <span><strong>Admin:</strong> Accesso completo a tutti i moduli</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-500" />
              <span><strong>HR:</strong> Dashboard, Risorse Umane, Chat, Report</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-green-500" />
              <span><strong>Commerciale:</strong> Clienti, Preventivi, Contratti, MIF, Prodotti</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-muted-foreground" />
              <span><strong>Utente:</strong> Dashboard, Chat (personalizzabile)</span>
            </div>
          </div>

          {isMobile ? (
            <div>
              {users?.map((user) => (
                <UserCard key={user.id} user={user} />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dipendente</TableHead>
                  <TableHead>Ruolo Aziendale</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Ruolo Sistema</TableHead>
                  <TableHead>Aziende</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users?.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.first_name} {user.last_name}
                    </TableCell>
                    <TableCell>{user.company_role}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.work_email || "-"}
                    </TableCell>
                    <TableCell>
                      {user.user_id ? (
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Attivo
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          <XCircle className="w-3 h-3 mr-1" />
                          Non creato
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {getRoleBadge(user.role)}
                    </TableCell>
                    <TableCell>
                      {user.user_id ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2"
                          onClick={() => openCompaniesDialog(user.user_id!, `${user.first_name} ${user.last_name}`)}
                        >
                          <Building2 className="w-3 h-3 mr-1" />
                          {user.company_count || 0}
                        </Button>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {user.user_id ? (
                        <div className="flex justify-end gap-2">
                          <Select
                            value={user.role || ""}
                            onValueChange={(value) => handleRoleChange(user.user_id!, value as AppRole, user.role_id)}
                          >
                            <SelectTrigger className="w-28 h-8">
                              <SelectValue placeholder="Ruolo" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">Utente</SelectItem>
                              <SelectItem value="commerciale">Commerciale</SelectItem>
                              <SelectItem value="hr">HR</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => openPermissionsDialog(user.user_id!, `${user.first_name} ${user.last_name}`)}
                            title="Configura permessi"
                          >
                            <Settings className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="destructive" 
                            size="sm"
                            onClick={() => openDeleteDialog(user.user_id!, user.id, `${user.first_name} ${user.last_name}`)}
                            title="Elimina account"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ) : (
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setSelectedEmployee({
                              id: user.id,
                              user_id: user.user_id,
                              first_name: user.first_name,
                              last_name: user.last_name,
                              work_email: user.work_email,
                            });
                            setCreateDialogOpen(true);
                          }}
                        >
                          <UserPlus className="w-4 h-4 mr-2" />
                          Crea Account
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {(!users || users.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">
              Nessun dipendente trovato. Aggiungi prima i dipendenti dalla sezione HR.
            </div>
          )}
        </CardContent>
      </Card>

      <CreateUserAccountDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        employee={selectedEmployee}
      />

      <UserPermissionsDialog
        open={permissionsDialogOpen}
        onOpenChange={setPermissionsDialogOpen}
        userId={selectedUserForPermissions?.user_id || null}
        userName={selectedUserForPermissions?.name || ""}
      />

      <UserCompaniesDialog
        open={companiesDialogOpen}
        onOpenChange={setCompaniesDialogOpen}
        userId={selectedUserForCompanies?.user_id || null}
        userName={selectedUserForCompanies?.name || ""}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare l'account?</AlertDialogTitle>
            <AlertDialogDescription>
              Stai per eliminare l'account di <strong>{userToDelete?.name}</strong>.
              <br /><br />
              Questa azione rimuoverà:
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Il collegamento account-dipendente</li>
                <li>Il ruolo assegnato</li>
                <li>Tutti i permessi configurati</li>
                <li>L'appartenenza all'azienda</li>
              </ul>
              <br />
              Il record dipendente rimarrà nel sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteAccount.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Elimina Account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}