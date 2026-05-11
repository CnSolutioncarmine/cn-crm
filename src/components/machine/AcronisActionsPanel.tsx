import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Shield,
  Key,
  Play,
  Copy,
  CheckCircle2,
  Loader2,
  FileText,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { useAcronisProtectionPlans, useAcronisGenerateToken, useAcronisRunBackup } from "@/hooks/useAcronis";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface AcronisActionsPanelProps {
  agentId: string;
  tenantId?: string;
  resourceId?: string;
  hostname?: string;
}

export function AcronisActionsPanel({ agentId, tenantId, resourceId, hostname }: AcronisActionsPanelProps) {
  const queryClient = useQueryClient();
  const [tokenDialogOpen, setTokenDialogOpen] = useState(false);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [backupConfirmOpen, setBackupConfirmOpen] = useState(false);
  const [selectedPolicyId, setSelectedPolicyId] = useState<string | null>(null);
  const [selectedPolicyName, setSelectedPolicyName] = useState<string>("");

  const { data: plansData, isLoading: plansLoading } = useAcronisProtectionPlans(resourceId);
  const generateToken = useAcronisGenerateToken();
  const runBackup = useAcronisRunBackup();

  // Extract policies and applications
  const policies = (plansData as any)?.policies?.items || [];
  const applications = (plansData as any)?.applications?.items || [];
  
  // Get applied policy IDs
  const appliedPolicyIds = new Set(applications.map((app: any) => app.policy_id));
  
  // Filter to show only applied plans, or all if no applications data
  const appliedPlans = applications.length > 0
    ? policies.filter((p: any) => appliedPolicyIds.has(p.id))
    : policies;

  const handleGenerateToken = async () => {
    if (!tenantId) {
      toast.error("Tenant ID non disponibile per questo agente");
      return;
    }
    try {
      const result = await generateToken.mutateAsync(tenantId);
      const token = (result as any)?.token || (result as any)?.registration_token || JSON.stringify(result);
      setGeneratedToken(token);
      setTokenDialogOpen(true);
      toast.success("Token di registrazione generato con successo");
    } catch (error: any) {
      toast.error(`Errore: ${error.message}`);
    }
  };

  const handleCopyToken = () => {
    if (generatedToken) {
      navigator.clipboard.writeText(generatedToken);
      toast.success("Token copiato negli appunti");
    }
  };

  const handleRunBackup = async () => {
    if (!resourceId || !selectedPolicyId) return;
    try {
      await runBackup.mutateAsync({ resourceId, policyId: selectedPolicyId });
      toast.success("Backup on-demand avviato con successo");
      setBackupConfirmOpen(false);
      // Refresh activities
      queryClient.invalidateQueries({ queryKey: ["acronis-activities", agentId] });
    } catch (error: any) {
      toast.error(`Errore avvio backup: ${error.message}`);
    }
  };

  return (
    <>
      {/* Quick Actions */}
      <div className="space-y-3">
        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
          <Shield className="h-4 w-4" />
          Azioni Acronis
        </h4>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerateToken}
            disabled={generateToken.isPending || !tenantId}
          >
            {generateToken.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Key className="h-4 w-4 mr-2" />
            )}
            Genera Token Registrazione
          </Button>
        </div>
      </div>

      {/* Protection Plans */}
      <div className="space-y-3">
        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
          <FileText className="h-4 w-4" />
          Piani di Protezione
        </h4>
        {plansLoading ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : appliedPlans.length === 0 ? (
          <div className="text-center py-6 border rounded-lg bg-muted/20">
            <ShieldCheck className="h-8 w-8 mx-auto mb-2 text-muted-foreground opacity-50" />
            <p className="text-sm text-muted-foreground">Nessun piano di protezione trovato</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[400px]">
            <div className="space-y-2">
              {appliedPlans.map((plan: any) => {
                const isActive = plan.enabled !== false && plan.state !== 'disabled';
                const isApplied = appliedPolicyIds.has(plan.id);
                const planType = plan.type || 'protection';
                const hasBackupPolicy = plan.subject?.policy?.some((p: any) => 
                  p.type === 'backup' || p.id?.includes('backup')
                ) ?? planType.includes('backup') ?? true;

                return (
                  <Card key={plan.id} className={cn(
                    "transition-all",
                    !isActive && "opacity-60"
                  )}>
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Shield className={cn(
                              "h-4 w-4 shrink-0",
                              isActive ? "text-primary" : "text-muted-foreground"
                            )} />
                            <span className="font-medium text-sm truncate">
                              {plan.name || 'Piano senza nome'}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 ml-6 mb-1">
                            <Badge variant={isActive ? "default" : "secondary"} className="text-[10px] py-0">
                              {isActive ? "Attivo" : "Disabilitato"}
                            </Badge>
                            {isApplied && (
                              <Badge variant="outline" className="text-[10px] py-0 text-primary border-primary/30">
                                Applicato
                              </Badge>
                            )}
                            {plan.type && (
                              <Badge variant="outline" className="text-[10px] py-0">
                                {plan.type}
                              </Badge>
                            )}
                          </div>
                          {/* Policy details */}
                          {plan.subject?.policy && (
                            <div className="ml-6 mt-1.5 space-y-0.5">
                              {plan.subject.policy.slice(0, 4).map((pol: any, idx: number) => (
                                <div key={idx} className="text-xs text-muted-foreground flex items-center gap-1">
                                  <span className="h-1 w-1 rounded-full bg-muted-foreground/50" />
                                  <span className="capitalize">{pol.type || pol.id || 'Policy'}</span>
                                  {pol.schedule?.type && (
                                    <span className="text-muted-foreground/70">
                                      — {pol.schedule.type}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                          {plan.updated_at && (
                            <p className="text-[10px] text-muted-foreground ml-6 mt-1">
                              Aggiornato: {format(new Date(plan.updated_at), "dd MMM yyyy", { locale: it })}
                            </p>
                          )}
                        </div>
                        {/* Run backup button */}
                        {isActive && resourceId && hasBackupPolicy && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                            onClick={() => {
                              setSelectedPolicyId(plan.id);
                              setSelectedPolicyName(plan.name || 'Piano');
                              setBackupConfirmOpen(true);
                            }}
                          >
                            <Play className="h-3.5 w-3.5 mr-1" />
                            Backup
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </div>

      {/* Token Dialog */}
      <Dialog open={tokenDialogOpen} onOpenChange={setTokenDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="h-5 w-5" />
              Token di Registrazione Agente
            </DialogTitle>
            <DialogDescription>
              Usa questo token per installare l'agente Acronis su un nuovo dispositivo. Il token scade tra 24 ore.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="bg-muted/50 rounded-lg p-3 border">
              <p className="text-xs text-muted-foreground mb-1">Token:</p>
              <code className="text-xs font-mono break-all select-all">
                {generatedToken}
              </code>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Conserva questo token in modo sicuro. Scade dopo 24 ore.</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTokenDialogOpen(false)}>
              Chiudi
            </Button>
            <Button onClick={handleCopyToken}>
              <Copy className="h-4 w-4 mr-2" />
              Copia Token
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Backup Confirm Dialog */}
      <Dialog open={backupConfirmOpen} onOpenChange={setBackupConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Play className="h-5 w-5" />
              Avvia Backup On-Demand
            </DialogTitle>
            <DialogDescription>
              Stai per avviare un backup immediato per <strong>{hostname || 'questo dispositivo'}</strong> utilizzando il piano <strong>{selectedPolicyName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-muted/30 rounded-lg p-3 border text-sm">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span className="font-medium">Conferma esecuzione</span>
            </div>
            <p className="text-muted-foreground text-xs ml-6">
              Il backup verrà eseguito in background. Puoi monitorare lo stato nella sezione "Attività Recenti".
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBackupConfirmOpen(false)}>
              Annulla
            </Button>
            <Button onClick={handleRunBackup} disabled={runBackup.isPending}>
              {runBackup.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Play className="h-4 w-4 mr-2" />
              )}
              Avvia Backup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
