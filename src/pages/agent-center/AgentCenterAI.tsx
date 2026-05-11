import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Brain } from "lucide-react";
import { IntelligenceDashboard } from "@/components/agent/IntelligenceDashboard";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";

export default function AgentCenterAI() {
  const ctx = useOutletContext<AgentCenterContext>();
  const [open, setOpen] = useState(false);
  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Intelligence</h1>
        <p className="text-sm text-muted-foreground">Fingerprint ML, geolocator RTT, energy &amp; benchmarks</p>
      </div>
      <Card>
        <CardContent className="py-12 text-center space-y-4">
          <Brain className="h-12 w-12 text-primary mx-auto" />
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Apri la dashboard intelligence completa: fingerprint ML, geolocator RTT, energy &amp; benchmarks cross-cliente.
          </p>
          <Button onClick={() => setOpen(true)} disabled={!ctx.agent?.id}>
            <Brain className="h-4 w-4 mr-2" />
            Apri dashboard AI / ML
          </Button>
        </CardContent>
      </Card>
      {ctx.agent?.id && (
        <IntelligenceDashboard
          open={open}
          onOpenChange={setOpen}
          agentInstanceId={ctx.agent.id}
        />
      )}
    </div>
  );
}
