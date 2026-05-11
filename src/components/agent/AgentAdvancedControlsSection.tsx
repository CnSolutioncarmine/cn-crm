import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AgentRemoteCommandsPanel } from "./AgentRemoteCommandsPanel";
import { AgentLiveLogs } from "./AgentLiveLogs";
import { AgentScanWhitelist } from "./AgentScanWhitelist";
import { NetworkTopologyMap } from "./NetworkTopologyMap";
import { DeepScanPanel } from "./DeepScanPanel";
import { NetworkTestPanel } from "./NetworkTestPanel";
import { ManualWolPanel } from "./ManualWolPanel";
import { TrafficAnomaliesPanel } from "./TrafficAnomaliesPanel";
import { Server, Info } from "lucide-react";

interface Props {
  companyId?: string;
}

/**
 * Sprint 2: hub centralizzato per features per-agent (richiedono agent v4.4.0+):
 * - Comandi remoti (WoL, network test, deep scan, backup, tail logs)
 * - Log live streaming
 * - Whitelist subnet
 */
export function AgentAdvancedControlsSection({ companyId }: Props) {
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");

  const { data: agents = [] } = useQuery({
    queryKey: ["agent-instances-selector", companyId],
    queryFn: async () => {
      let query = supabase
        .from("agent_instances")
        .select("id, hostname, agent_version, status, last_heartbeat")
        .order("hostname", { ascending: true });
      if (companyId) query = query.eq("company_id", companyId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId),
    [agents, selectedAgentId],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Server className="h-4 w-4" />
          Controlli avanzati agent
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Comandi remoti, log streaming e whitelist. Richiede agent v4.4.0+.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <Select value={selectedAgentId} onValueChange={setSelectedAgentId}>
            <SelectTrigger className="max-w-md">
              <SelectValue placeholder="Seleziona un agent..." />
            </SelectTrigger>
            <SelectContent>
              {agents.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  <div className="flex items-center gap-2">
                    <span>{a.hostname || a.id.slice(0, 8)}</span>
                    {a.agent_version && (
                      <Badge variant="outline" className="text-xs">
                        v{a.agent_version}
                      </Badge>
                    )}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedAgent && (
            <Badge variant={selectedAgent.status === "online" ? "default" : "secondary"}>
              {selectedAgent.status}
            </Badge>
          )}
        </div>

        {!selectedAgentId ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
            Seleziona un agent per accedere ai controlli avanzati.
          </div>
        ) : (
          <div className="space-y-4">
            <AgentRemoteCommandsPanel
              agentInstanceId={selectedAgentId}
              companyId={companyId}
            />

            <NetworkTopologyMap agentInstanceId={selectedAgentId} />

            <div className="grid lg:grid-cols-2 gap-4">
              <DeepScanPanel agentInstanceId={selectedAgentId} companyId={companyId} />
              <ManualWolPanel agentInstanceId={selectedAgentId} />
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <NetworkTestPanel agentInstanceId={selectedAgentId} />
              <AgentScanWhitelist
                agentInstanceId={selectedAgentId}
                companyId={companyId}
              />
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <AgentLiveLogs agentInstanceId={selectedAgentId} />
              <TrafficAnomaliesPanel companyId={companyId} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
