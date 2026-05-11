import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { 
  Plus, 
  Clock, 
  Trash2, 
  Edit, 
  Star,
  CheckCircle
} from "lucide-react";
import { 
  useSLAPolicies, 
  useDeleteSLAPolicy, 
  useSetDefaultSLAPolicy,
  formatSLATime,
  SLAPolicy 
} from "@/hooks/useSLAPolicies";
import { SLAPolicyFormDialog } from "./SLAPolicyFormDialog";
import { Skeleton } from "@/components/ui/skeleton";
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

export function SLAPoliciesManager() {
  const { data: policies, isLoading } = useSLAPolicies();
  const deletePolicy = useDeleteSLAPolicy();
  const setDefault = useSetDefaultSLAPolicy();
  
  const [showForm, setShowForm] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<SLAPolicy | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const handleEdit = (policy: SLAPolicy) => {
    setEditingPolicy(policy);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    deletePolicy.mutate(id);
    setDeleteConfirm(null);
  };

  const handleSetDefault = (id: string) => {
    setDefault.mutate(id);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Policy SLA
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2].map(i => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Policy SLA
          </CardTitle>
          <Button onClick={() => { setEditingPolicy(null); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            Nuova Policy
          </Button>
        </CardHeader>
        <CardContent>
          {policies?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessuna policy SLA configurata</p>
              <p className="text-sm">Crea una policy per definire i tempi di risposta e risoluzione</p>
            </div>
          ) : (
            <div className="space-y-4">
              {policies?.map(policy => (
                <div
                  key={policy.id}
                  className={`border rounded-lg p-4 ${policy.is_active ? 'bg-background' : 'bg-muted/50 opacity-60'}`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{policy.name}</span>
                        {policy.is_default && (
                          <Badge className="bg-amber-500">
                            <Star className="h-3 w-3 mr-1" />
                            Default
                          </Badge>
                        )}
                        {!policy.is_active && (
                          <Badge variant="secondary">Disattivata</Badge>
                        )}
                      </div>
                      {policy.description && (
                        <p className="text-sm text-muted-foreground mt-1">{policy.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {!policy.is_default && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSetDefault(policy.id)}
                        >
                          <Star className="h-4 w-4 mr-1" />
                          Imposta default
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(policy)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteConfirm(policy.id)}
                        disabled={policy.is_default}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Risposta - Bassa</p>
                      <Badge variant="outline">{formatSLATime(policy.response_time_low)}</Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Risposta - Normale</p>
                      <Badge variant="outline">{formatSLATime(policy.response_time_normal)}</Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Risposta - Alta</p>
                      <Badge variant="outline">{formatSLATime(policy.response_time_high)}</Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Risposta - Critica</p>
                      <Badge variant="outline">{formatSLATime(policy.response_time_critical)}</Badge>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Risoluzione - Bassa</p>
                      <Badge variant="secondary">{formatSLATime(policy.resolution_time_low)}</Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Risoluzione - Normale</p>
                      <Badge variant="secondary">{formatSLATime(policy.resolution_time_normal)}</Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Risoluzione - Alta</p>
                      <Badge variant="secondary">{formatSLATime(policy.resolution_time_high)}</Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Risoluzione - Critica</p>
                      <Badge variant="secondary">{formatSLATime(policy.resolution_time_critical)}</Badge>
                    </div>
                  </div>

                  {policy.business_hours_only && (
                    <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle className="h-4 w-4" />
                      Solo orario lavorativo: {policy.business_start} - {policy.business_end}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <SLAPolicyFormDialog
        open={showForm}
        onOpenChange={setShowForm}
        policy={editingPolicy}
      />

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa policy?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. La policy verrà eliminata permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteConfirm && handleDelete(deleteConfirm)}>
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
