import { useOutletContext } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { AgentLiveLogs } from "@/components/agent/AgentLiveLogs";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";

export default function AgentCenterLogs() {
  const ctx = useOutletContext<AgentCenterContext>();
  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Logs live</h1>
        <p className="text-sm text-muted-foreground">Stream completo dell'agent in tempo reale</p>
      </div>
      {ctx.agent?.id ? (
        <AgentLiveLogs agentInstanceId={ctx.agent.id} />
      ) : (
        <Card><CardContent className="p-6 text-sm text-muted-foreground">Caricamento agent…</CardContent></Card>
      )}
    </div>
  );
}
