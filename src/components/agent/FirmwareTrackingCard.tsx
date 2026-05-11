import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Cpu, ShieldAlert, ShieldCheck, RefreshCw, Loader2, AlertTriangle } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { logDeviceAction } from "@/lib/deviceAudit";

interface Props {
  mpsDeviceId: string;
  brand?: string | null;
  model?: string | null;
  firmwareVersion?: string | null;
  companyId?: string | null;
}

const SEVERITY_STYLE: Record<string, { bg: string; icon: any; label: string }> = {
  critical: { bg: "bg-destructive text-destructive-foreground", icon: ShieldAlert, label: "Critico" },
  high: { bg: "bg-destructive/80 text-destructive-foreground", icon: ShieldAlert, label: "Alto" },
  medium: { bg: "bg-warning text-warning-foreground", icon: AlertTriangle, label: "Medio" },
  low: { bg: "bg-muted text-muted-foreground", icon: ShieldCheck, label: "Basso" },
  none: { bg: "bg-green-600 text-white", icon: ShieldCheck, label: "Nessuno" },
};

export function FirmwareTrackingCard({ mpsDeviceId, brand, model, firmwareVersion, companyId }: Props) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: cve } = useQuery({
    queryKey: ["device-cve-cache", mpsDeviceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("device_cve_cache")
        .select("*")
        .eq("mps_device_id", mpsDeviceId)
        .maybeSingle();
      return data;
    },
  });

  const checkMutation = useMutation({
    mutationFn: async (force: boolean) => {
      const { data, error } = await supabase.functions.invoke("mps-cve-check", {
        body: {
          mps_device_id: mpsDeviceId,
          brand,
          model,
          firmware_version: firmwareVersion,
          force_refresh: force,
        },
      });
      if (error) throw error;
      await logDeviceAction({
        mpsDeviceId,
        companyId,
        action: "cve_check",
        details: { firmware: firmwareVersion, forced: force },
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["device-cve-cache", mpsDeviceId] });
      toast.success("Check CVE completato");
    },
    onError: (e: any) => toast.error("Errore CVE: " + (e?.message || "unknown")),
  });

  const sev = (cve?.highest_severity as string) || "none";
  const meta = SEVERITY_STYLE[sev] || SEVERITY_STYLE.none;
  const Icon = meta.icon;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Cpu className="h-4 w-4 text-primary" />
          Firmware & Sicurezza
          {cve && (
            <Badge className={`ml-auto ${meta.bg}`}>
              <Icon className="h-3 w-3 mr-1" />
              {cve.cve_count} CVE • {meta.label}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <div className="text-muted-foreground">Versione attuale</div>
            <div className="font-mono">{firmwareVersion || "—"}</div>
          </div>
          <div>
            <div className="text-muted-foreground">Ultimo check</div>
            <div className="font-mono">
              {cve?.checked_at ? new Date(cve.checked_at).toLocaleString("it-IT") : "Mai"}
            </div>
          </div>
        </div>

        {cve?.recommendation && (
          <div className="text-xs p-2 rounded bg-muted/50 border">{cve.recommendation}</div>
        )}

        {cve && Array.isArray(cve.vulnerabilities) && cve.vulnerabilities.length > 0 && (
          <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between h-7 text-xs">
                Dettaglio vulnerabilità ({cve.vulnerabilities.length})
                <ChevronDown className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-1.5 mt-2">
              {(cve.vulnerabilities as any[]).map((v, i) => (
                <div key={i} className="text-xs p-2 rounded border bg-background">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="font-mono text-[10px]">{v.cve_id || `#${i + 1}`}</Badge>
                    <Badge className={SEVERITY_STYLE[v.severity]?.bg || ""}>{v.severity || "?"}</Badge>
                  </div>
                  <p className="text-muted-foreground">{v.description}</p>
                  {v.affected_versions && (
                    <p className="text-[10px] text-muted-foreground/70 mt-1">
                      Versioni: {v.affected_versions}
                    </p>
                  )}
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}

        <Button
          size="sm"
          variant="outline"
          className="w-full"
          onClick={() => checkMutation.mutate(true)}
          disabled={checkMutation.isPending}
        >
          {checkMutation.isPending ? (
            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
          ) : (
            <RefreshCw className="h-3 w-3 mr-1" />
          )}
          {cve ? "Aggiorna check CVE" : "Esegui check CVE"}
        </Button>
      </CardContent>
    </Card>
  );
}
