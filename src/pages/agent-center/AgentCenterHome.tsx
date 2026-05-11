import { useOutletContext } from "react-router-dom";
import { AgentHeroStatus } from "@/components/agent/control-center/AgentHeroStatus";
import { AgentQuickActionsGrid } from "@/components/agent/control-center/AgentQuickActionsGrid";
import { AgentActivityFeed } from "@/components/agent/control-center/AgentActivityFeed";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";

export default function AgentCenterHome() {
  const ctx = useOutletContext<AgentCenterContext>();
  const agentId = ctx.agent?.id;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <AgentHeroStatus
        deviceCount={ctx.counters.devices}
        alertCount={ctx.counters.alerts}
        estimatedKwhMonth={0}
        healthScore={ctx.counters.alerts === 0 ? 95 : Math.max(50, 95 - ctx.counters.alerts * 5)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <AgentQuickActionsGrid />
        </div>
        <div className="lg:col-span-1">
          {agentId && <AgentActivityFeed agentInstanceId={agentId} />}
        </div>
      </div>
    </div>
  );
}
