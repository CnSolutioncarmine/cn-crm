import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  KeyRound, Upload, Rocket, ArrowUpCircle, Pause, Play, Undo2, Zap,
  AlertTriangle, CheckCircle2, Clock, Activity, Copy, ShieldCheck, Loader2,
  Github, Settings2, ExternalLink
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

type Channel = "dev" | "beta" | "stable";
type ReleaseStatus = "draft" | "staged" | "rolling" | "live" | "paused" | "rolled_back" | "deprecated";

const STATUS_BADGE: Record<ReleaseStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Bozza", variant: "outline" },
  staged: { label: "Pronta", variant: "secondary" },
  rolling: { label: "In rollout", variant: "default" },
  live: { label: "Live 100%", variant: "default" },
  paused: { label: "In pausa", variant: "secondary" },
  rolled_back: { label: "Rollback", variant: "destructive" },
  deprecated: { label: "Deprecata", variant: "outline" },
};

const CHANNEL_COLORS: Record<Channel, string> = {
  dev: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30",
  beta: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
  stable: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
};

export default function AgentReleases() {
  const qc = useQueryClient();
  const [activeChannel, setActiveChannel] = useState<Channel>("stable");
  const [showKeyDialog, setShowKeyDialog] = useState(false);
  const [generatedPrivateKey, setGeneratedPrivateKey] = useState<string | null>(null);
  const [generatedKeyVersion, setGeneratedKeyVersion] = useState<number | null>(null);

  // ---- Queries
  const { data: versions = [], isLoading } = useQuery({
    queryKey: ["agent-versions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_versions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  const { data: publicKeys = [] } = useQuery({
    queryKey: ["agent-public-keys"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_public_keys")
        .select("*")
        .order("key_version", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: metrics } = useQuery({
    queryKey: ["agent-update-metrics-recent"],
    queryFn: async () => {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("agent_update_metrics")
        .select("version_to, outcome, reported_at")
        .gte("reported_at", since)
        .limit(2000);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });

  const { data: rolloutAudit = [] } = useQuery({
    queryKey: ["agent-rollout-audit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_rollout_audit")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });

  // ---- Aggregated metrics per version
  const metricsByVersion = useMemo(() => {
    const map = new Map<string, { success: number; failed: number; crashed: number; total: number }>();
    for (const m of metrics || []) {
      const k = m.version_to;
      const cur = map.get(k) || { success: 0, failed: 0, crashed: 0, total: 0 };
      cur.total++;
      if (m.outcome === "success") cur.success++;
      else if (m.outcome === "failed") cur.failed++;
      else if (m.outcome === "crashed") cur.crashed++;
      map.set(k, cur);
    }
    return map;
  }, [metrics]);

  const filteredVersions = versions.filter((v: any) => v.channel === activeChannel);

  // ---- Mutations
  const initKeysMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("agent-signing-keys-init", { body: {} });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data as { private_key_pkcs8_base64: string; public_key_base64: string; key_version: number };
    },
    onSuccess: (data) => {
      setGeneratedPrivateKey(data.private_key_pkcs8_base64);
      setGeneratedKeyVersion(data.key_version);
      qc.invalidateQueries({ queryKey: ["agent-public-keys"] });
      toast.success("Chiavi generate. COPIA SUBITO la chiave privata!");
    },
    onError: (err: any) => toast.error(`Errore generazione chiavi: ${err.message}`),
  });

  const releaseAction = useMutation({
    mutationFn: async (payload: any) => {
      const { data, error } = await supabase.functions.invoke("agent-publish-release", { body: payload });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-versions"] });
      qc.invalidateQueries({ queryKey: ["agent-rollout-audit"] });
      toast.success("Operazione completata");
    },
    onError: (err: any) => toast.error(`Errore: ${err.message}`),
  });

  const hasActiveKey = publicKeys.some((k: any) => k.is_active);

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Rocket className="h-7 w-7 text-primary" />
            Agent Releases
          </h1>
          <p className="text-muted-foreground mt-1">
            Pubblica nuove versioni dell'agent CN, gestisci canali e rollout graduale.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <GitHubBuildButton />
          <KeyManagementDialog
            hasActiveKey={hasActiveKey}
            publicKeys={publicKeys}
            onGenerate={() => initKeysMutation.mutate()}
            isGenerating={initKeysMutation.isPending}
            generatedPrivateKey={generatedPrivateKey}
            generatedKeyVersion={generatedKeyVersion}
            onClose={() => { setGeneratedPrivateKey(null); setGeneratedKeyVersion(null); }}
          />
          <PublishReleaseDialog
            disabled={!hasActiveKey}
            onPublish={(payload) => releaseAction.mutate({ action: "publish", ...payload })}
            isPublishing={releaseAction.isPending}
          />
        </div>
      </div>

      {!hasActiveKey && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Chiavi di firma non configurate</AlertTitle>
          <AlertDescription>
            Per pubblicare release devi prima generare la coppia Ed25519 cliccando su "Chiavi di firma".
            La privata sarà mostrata UNA SOLA VOLTA: salvala come secret <code className="font-mono">AGENT_SIGNING_PRIVATE_KEY</code>.
          </AlertDescription>
        </Alert>
      )}

      {/* Channel tabs */}
      <Tabs value={activeChannel} onValueChange={(v) => setActiveChannel(v as Channel)}>
        <TabsList className="grid grid-cols-3 w-full md:w-[400px]">
          <TabsTrigger value="dev">🧪 Dev</TabsTrigger>
          <TabsTrigger value="beta">🚧 Beta</TabsTrigger>
          <TabsTrigger value="stable">✅ Stable</TabsTrigger>
        </TabsList>

        <TabsContent value={activeChannel} className="space-y-4 mt-6">
          {isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : filteredVersions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Nessuna release nel canale <strong className="capitalize">{activeChannel}</strong>.
              </CardContent>
            </Card>
          ) : (
            filteredVersions.map((v: any) => (
              <ReleaseCard
                key={v.id}
                version={v}
                metrics={metricsByVersion.get(v.version)}
                onAction={(action, extra) => releaseAction.mutate({ action, version_id: v.id, ...extra })}
                isLoading={releaseAction.isPending}
              />
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Audit log */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Activity className="h-5 w-5" />
            Log decisioni rollout (ultime 50)
          </CardTitle>
          <CardDescription>Azioni manuali e automatiche del controller di rollout.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {rolloutAudit.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nessuna azione registrata.</p>
            ) : rolloutAudit.map((a: any) => (
              <div key={a.id} className="flex items-start gap-3 p-3 rounded-md border bg-muted/30 text-sm">
                <AuditIcon action={a.action} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">v{a.version}</span>
                    <Badge variant="outline" className={CHANNEL_COLORS[a.channel as Channel]}>{a.channel}</Badge>
                    <span className="text-muted-foreground">{a.action}</span>
                    {a.previous_percentage != null && a.new_percentage != null && (
                      <span className="text-xs text-muted-foreground">
                        {a.previous_percentage}% → {a.new_percentage}%
                      </span>
                    )}
                  </div>
                  {a.reason && <p className="text-xs text-muted-foreground mt-1">{a.reason}</p>}
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDistanceToNow(new Date(a.created_at), { locale: it, addSuffix: true })}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// ReleaseCard
// ============================================================================

function ReleaseCard({
  version: v, metrics, onAction, isLoading,
}: {
  version: any;
  metrics?: { success: number; failed: number; crashed: number; total: number };
  onAction: (action: string, extra?: any) => void;
  isLoading: boolean;
}) {
  const status = (v.release_status || "draft") as ReleaseStatus;
  const badge = STATUS_BADGE[status];
  const errorRate = metrics && metrics.total > 0
    ? ((metrics.failed + metrics.crashed) / metrics.total) * 100
    : 0;
  const successRate = metrics && metrics.total > 0
    ? (metrics.success / metrics.total) * 100
    : 0;

  const canStartRollout = status === "draft" || status === "staged";
  const canPause = status === "rolling";
  const canResume = status === "paused";
  const canRollback = ["rolling", "live", "paused"].includes(status);
  const canPromote = status === "live" && v.channel !== "stable";

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <CardTitle className="text-xl font-mono">v{v.version}</CardTitle>
            <Badge variant={badge.variant}>{badge.label}</Badge>
            <Badge variant="outline" className={CHANNEL_COLORS[v.channel as Channel]}>{v.channel}</Badge>
            {v.is_latest && <Badge variant="default" className="bg-primary"><CheckCircle2 className="h-3 w-3 mr-1" />Latest</Badge>}
            {v.force_update && <Badge variant="destructive"><Zap className="h-3 w-3 mr-1" />Force</Badge>}
            {v.signature_ed25519 && <Badge variant="outline"><ShieldCheck className="h-3 w-3 mr-1" />Firmata</Badge>}
          </div>
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(v.created_at), { locale: it, addSuffix: true })}
          </span>
        </div>
        {v.release_notes && (
          <CardDescription className="mt-2 whitespace-pre-line line-clamp-3">{v.release_notes}</CardDescription>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Rollout bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="font-medium">Rollout</span>
            <span className="font-mono">{v.rollout_percentage ?? 0}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full transition-all ${status === "rolled_back" ? "bg-destructive" : "bg-primary"}`}
              style={{ width: `${v.rollout_percentage ?? 0}%` }}
            />
          </div>
        </div>

        {/* Metrics */}
        {metrics && metrics.total > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricBox label="Totali (24h)" value={metrics.total} icon={<Activity className="h-4 w-4" />} />
            <MetricBox label="Successi" value={metrics.success} accent="success" />
            <MetricBox label="Falliti" value={metrics.failed + metrics.crashed} accent={errorRate > (v.error_threshold_percent ?? 5) ? "danger" : "default"} />
            <MetricBox label="Success rate" value={`${successRate.toFixed(1)}%`} accent={errorRate > (v.error_threshold_percent ?? 5) ? "danger" : "success"} />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic">Nessuna metrica negli ultimi 24h.</p>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-2 border-t">
          {canStartRollout && (
            <Button size="sm" onClick={() => onAction("set_rollout", { rollout_percentage: 10, release_status: "rolling" })} disabled={isLoading}>
              <Rocket className="h-4 w-4 mr-1" />Avvia rollout (10%)
            </Button>
          )}
          {status === "rolling" && (
            <Button size="sm" variant="secondary" onClick={() => {
              const next = (v.rollout_percentage ?? 10) < 50 ? 50 : 100;
              onAction("set_rollout", { rollout_percentage: next, release_status: next >= 100 ? "live" : "rolling" });
            }} disabled={isLoading}>
              <ArrowUpCircle className="h-4 w-4 mr-1" />
              Avanza manualmente
            </Button>
          )}
          {canPause && (
            <Button size="sm" variant="outline" onClick={() => onAction("pause")} disabled={isLoading}>
              <Pause className="h-4 w-4 mr-1" />Pausa
            </Button>
          )}
          {canResume && (
            <Button size="sm" variant="outline" onClick={() => onAction("resume")} disabled={isLoading}>
              <Play className="h-4 w-4 mr-1" />Riprendi
            </Button>
          )}
          {canPromote && (
            <Button size="sm" variant="default" onClick={() => {
              const target = v.channel === "dev" ? "beta" : "stable";
              if (confirm(`Promuovi v${v.version} a canale "${target}"?`)) {
                onAction("promote", { version: v.version, from_channel: v.channel, to_channel: target });
              }
            }} disabled={isLoading}>
              <ArrowUpCircle className="h-4 w-4 mr-1" />Promuovi a {v.channel === "dev" ? "beta" : "stable"}
            </Button>
          )}
          {canRollback && (
            <Button size="sm" variant="destructive" onClick={() => {
              if (confirm(`Confermi rollback di v${v.version}? Gli agent torneranno alla versione precedente.`)) onAction("rollback");
            }} disabled={isLoading}>
              <Undo2 className="h-4 w-4 mr-1" />Rollback
            </Button>
          )}
        </div>

        {/* Tech details */}
        <details className="text-xs text-muted-foreground pt-2">
          <summary className="cursor-pointer hover:text-foreground">Dettagli tecnici</summary>
          <div className="mt-2 space-y-1 font-mono">
            <div>SHA-256: <span className="break-all">{v.checksum_sha256 || "—"}</span></div>
            <div>Firma: <span className="break-all">{v.signature_ed25519 ? `${v.signature_ed25519.slice(0, 32)}...` : "—"}</span></div>
            <div>Key version: {v.signing_key_version ?? "—"}</div>
            <div>File size: {v.file_size_bytes ? `${(v.file_size_bytes / 1024 / 1024).toFixed(1)} MB` : "—"}</div>
            <div>URL: <span className="break-all">{v.download_url || "—"}</span></div>
            <div>Threshold errore: {v.error_threshold_percent}%</div>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function MetricBox({ label, value, icon, accent = "default" }: {
  label: string; value: string | number; icon?: React.ReactNode;
  accent?: "default" | "success" | "danger";
}) {
  const colors = {
    default: "text-foreground",
    success: "text-emerald-600 dark:text-emerald-400",
    danger: "text-destructive",
  };
  return (
    <div className="rounded-md border bg-card p-3">
      <div className="text-xs text-muted-foreground flex items-center gap-1">{icon}{label}</div>
      <div className={`text-lg font-semibold mt-1 ${colors[accent]}`}>{value}</div>
    </div>
  );
}

function AuditIcon({ action }: { action: string }) {
  if (action.includes("rollback")) return <Undo2 className="h-4 w-4 text-destructive mt-0.5" />;
  if (action.includes("increase") || action.includes("advance")) return <ArrowUpCircle className="h-4 w-4 text-primary mt-0.5" />;
  if (action.includes("pause")) return <Pause className="h-4 w-4 text-muted-foreground mt-0.5" />;
  if (action.includes("publish")) return <Rocket className="h-4 w-4 text-primary mt-0.5" />;
  if (action.includes("promote")) return <ArrowUpCircle className="h-4 w-4 text-emerald-600 mt-0.5" />;
  return <Clock className="h-4 w-4 text-muted-foreground mt-0.5" />;
}

// ============================================================================
// GitHub Build Button — apre il workflow GitHub Actions per buildare un nuovo .exe
// ============================================================================

function GitHubBuildButton() {
  const [open, setOpen] = useState(false);
  const [repoUrl, setRepoUrl] = useState(() => localStorage.getItem("agent_github_repo") || "");
  const [savedRepo, setSavedRepo] = useState(() => localStorage.getItem("agent_github_repo") || "");

  const saveRepo = () => {
    const cleaned = repoUrl.replace(/\/$/, "").replace(/\.git$/, "");
    localStorage.setItem("agent_github_repo", cleaned);
    setSavedRepo(cleaned);
    toast.success("Repository GitHub salvato");
  };

  const workflowUrl = savedRepo
    ? `${savedRepo}/actions/workflows/release-agent.yml`
    : "";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Github className="h-4 w-4" />
          Build da GitHub
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Github className="h-5 w-5" />
            Build automatica da GitHub
          </DialogTitle>
          <DialogDescription>
            Triggera la build NSIS dell'agent direttamente da GitHub Actions.
            Il workflow firmerà e pubblicherà la nuova versione automaticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Repository GitHub</Label>
            <div className="flex gap-2">
              <Input
                placeholder="https://github.com/username/repo"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
              />
              <Button onClick={saveRepo} variant="secondary">Salva</Button>
            </div>
            <p className="text-xs text-muted-foreground">
              URL del repo che contiene la cartella <code className="font-mono">electron/</code> e il workflow.
            </p>
          </div>

          {savedRepo && (
            <Alert>
              <Settings2 className="h-4 w-4" />
              <AlertTitle>Setup richiesto (una sola volta)</AlertTitle>
              <AlertDescription className="space-y-2 mt-2">
                <p className="text-xs">Nelle impostazioni del repo GitHub aggiungi questi <strong>Secrets</strong>:</p>
                <ul className="text-xs font-mono list-disc pl-4 space-y-0.5">
                  <li><code>SUPABASE_SERVICE_KEY</code> — service role key del backend</li>
                  <li><code>LOVABLE_PUBLISH_TOKEN</code> — token deciso da te (anche stringa random)</li>
                </ul>
                <p className="text-xs mt-2">
                  Lo stesso valore di <code>LOVABLE_PUBLISH_TOKEN</code> va salvato anche nel backend
                  come secret <code className="font-mono">GITHUB_RELEASE_TOKEN</code>.
                </p>
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label>Come pubblicare</Label>
            <div className="rounded-md border bg-muted/40 p-3 space-y-2 text-sm">
              <div>
                <strong>Opzione A — Workflow manuale:</strong>
                <p className="text-xs text-muted-foreground mt-1">
                  Apri il workflow su GitHub e clicca "Run workflow", scegli versione + canale.
                </p>
              </div>
              <div>
                <strong>Opzione B — Tag git:</strong>
                <pre className="text-xs bg-background border rounded p-2 mt-1 overflow-x-auto">
{`cd electron
git tag agent-v4.5.1
git push origin agent-v4.5.1`}
                </pre>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Chiudi</Button>
          {workflowUrl && (
            <Button asChild>
              <a href={workflowUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4 mr-1" />
                Apri workflow su GitHub
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// Key Management Dialog
// ============================================================================

function KeyManagementDialog({
  hasActiveKey, publicKeys, onGenerate, isGenerating, generatedPrivateKey, generatedKeyVersion, onClose,
}: any) {
  const [open, setOpen] = useState(false);

  const handleClose = (val: boolean) => {
    setOpen(val);
    if (!val) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <KeyRound className="h-4 w-4 mr-2" />
          Chiavi di firma
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Chiavi di firma Ed25519</DialogTitle>
          <DialogDescription>
            Gestisci le chiavi crittografiche usate per firmare i binari dell'agent.
            La chiave pubblica viene distribuita agli agent per verificare l'autenticità degli aggiornamenti.
          </DialogDescription>
        </DialogHeader>

        {generatedPrivateKey && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>⚠️ Salva ORA la chiave privata</AlertTitle>
            <AlertDescription className="space-y-3">
              <p>
                Questa chiave non sarà più mostrata. Aggiungila come secret
                <code className="font-mono mx-1">AGENT_SIGNING_PRIVATE_KEY</code>
                nelle impostazioni Lovable Cloud (Backend → Secrets).
              </p>
              <div className="font-mono text-xs bg-background p-3 rounded border break-all max-h-40 overflow-y-auto">
                {generatedPrivateKey}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(generatedPrivateKey);
                  toast.success("Chiave privata copiata negli appunti");
                }}
              >
                <Copy className="h-4 w-4 mr-1" />Copia chiave privata
              </Button>
              <p className="text-xs">Versione chiave: <strong>{generatedKeyVersion}</strong></p>
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-3">
          <h3 className="font-medium text-sm">Chiavi pubbliche registrate</h3>
          {publicKeys.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">Nessuna chiave generata.</p>
          ) : (
            publicKeys.map((k: any) => (
              <div key={k.id} className="flex items-center justify-between gap-3 p-2 border rounded text-sm">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono">v{k.key_version}</span>
                    {k.is_active ? <Badge variant="default">Attiva</Badge> : <Badge variant="outline">Ruotata</Badge>}
                    <span className="text-xs text-muted-foreground">{k.algorithm}</span>
                  </div>
                  <div className="font-mono text-xs text-muted-foreground truncate">{k.public_key_base64}</div>
                </div>
              </div>
            ))
          )}
        </div>

        <DialogFooter>
          <Button onClick={onGenerate} disabled={isGenerating}>
            {isGenerating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <KeyRound className="h-4 w-4 mr-2" />}
            {hasActiveKey ? "Ruota chiave" : "Genera coppia chiavi"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// Publish Release Dialog
// ============================================================================

function PublishReleaseDialog({ disabled, onPublish, isPublishing }: any) {
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState("");
  const [channel, setChannel] = useState<Channel>("dev");
  const [releaseNotes, setReleaseNotes] = useState("");
  const [forceUpdate, setForceUpdate] = useState(false);
  const [errorThreshold, setErrorThreshold] = useState(5);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async () => {
    if (!version.match(/^\d+\.\d+\.\d+$/)) {
      toast.error("Formato versione non valido (es: 4.5.0)");
      return;
    }
    if (!file) {
      toast.error("Seleziona il file .exe da pubblicare");
      return;
    }

    try {
      setUploading(true);

      // Upload to storage
      const path = `v${version}/CN-Agent-Setup-${version}.exe`;
      const { error: upErr } = await supabase.storage
        .from("agent-releases")
        .upload(path, file, { upsert: true, contentType: "application/octet-stream" });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from("agent-releases").getPublicUrl(path);
      const downloadUrl = pub.publicUrl;

      // Compute SHA-256 client-side
      const buf = await file.arrayBuffer();
      const hashBuf = await crypto.subtle.digest("SHA-256", buf);
      const sha256 = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, "0")).join("");

      await onPublish({
        version,
        channel,
        release_notes: releaseNotes,
        force_update: forceUpdate,
        error_threshold_percent: errorThreshold,
        download_url: downloadUrl,
        checksum_sha256: sha256,
        file_size_bytes: file.size,
      });

      setOpen(false);
      setVersion(""); setReleaseNotes(""); setFile(null); setForceUpdate(false);
    } catch (err: any) {
      toast.error(`Errore upload: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={disabled}>
          <Upload className="h-4 w-4 mr-2" />Nuova release
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Pubblica nuova release agent</DialogTitle>
          <DialogDescription>
            Carica il binario .exe e firmalo con la chiave Ed25519 attiva. Partirà in stato "Bozza".
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="version">Versione (semver)</Label>
              <Input id="version" placeholder="4.5.0" value={version} onChange={(e) => setVersion(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="channel">Canale</Label>
              <Select value={channel} onValueChange={(v) => setChannel(v as Channel)}>
                <SelectTrigger id="channel"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dev">🧪 Dev (test interno)</SelectItem>
                  <SelectItem value="beta">🚧 Beta (clienti pilota)</SelectItem>
                  <SelectItem value="stable">✅ Stable (produzione)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="file">File installer (.exe)</Label>
            <Input id="file" type="file" accept=".exe" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            {file && <p className="text-xs text-muted-foreground mt-1">📦 {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)</p>}
          </div>

          <div>
            <Label htmlFor="notes">Release notes (markdown)</Label>
            <Textarea id="notes" rows={4} placeholder="- Fix: ...&#10;- Nuovo: ..." value={releaseNotes} onChange={(e) => setReleaseNotes(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <Label htmlFor="threshold">Soglia errore rollback (%)</Label>
              <Input id="threshold" type="number" min={1} max={50} value={errorThreshold} onChange={(e) => setErrorThreshold(Number(e.target.value))} />
            </div>
            <div className="flex items-center gap-2 pt-6">
              <Switch id="force" checked={forceUpdate} onCheckedChange={setForceUpdate} />
              <Label htmlFor="force" className="cursor-pointer">Force update (ignora rollout %)</Label>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={uploading || isPublishing}>Annulla</Button>
          <Button onClick={handleSubmit} disabled={uploading || isPublishing || !file || !version}>
            {(uploading || isPublishing) ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Rocket className="h-4 w-4 mr-2" />}
            {uploading ? "Upload in corso..." : isPublishing ? "Firma in corso..." : "Pubblica e firma"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
