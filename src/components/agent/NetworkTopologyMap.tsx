import { useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ReactFlow, Background, Controls, MiniMap, Node, Edge, MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Network, RefreshCw, Info } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  agentInstanceId: string;
}

interface TopoNode {
  id: string;
  label?: string;
  type?: string;
}
interface TopoEdge {
  source: string;
  target: string;
  source_port?: string;
  target_port?: string;
  protocol?: string;
}

/**
 * Sprint 4: visualizzazione grafo topologia di rete LLDP/CDP discoverata dall'agent.
 */
export function NetworkTopologyMap({ agentInstanceId }: Props) {
  const { data: snapshot, refetch, isFetching } = useQuery({
    queryKey: ["network-topology", agentInstanceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("network_topology_snapshots")
        .select("*")
        .eq("agent_instance_id", agentInstanceId)
        .order("captured_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!agentInstanceId,
    refetchInterval: 5 * 60 * 1000,
  });

  const { nodes, edges } = useMemo(() => {
    if (!snapshot) return { nodes: [] as Node[], edges: [] as Edge[] };
    const rawNodes = (snapshot.nodes as unknown as TopoNode[]) || [];
    const rawEdges = (snapshot.edges as unknown as TopoEdge[]) || [];

    // Layout circolare semplice
    const cx = 400;
    const cy = 300;
    const r = Math.max(200, rawNodes.length * 25);
    const flowNodes: Node[] = rawNodes.map((n, i) => {
      const angle = (i / Math.max(rawNodes.length, 1)) * 2 * Math.PI;
      const isSwitch = n.type === "switch";
      return {
        id: n.id,
        position: { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) },
        data: { label: `${isSwitch ? "🔀" : "📱"} ${n.label || n.id}` },
        style: {
          background: isSwitch ? "hsl(var(--primary))" : "hsl(var(--card))",
          color: isSwitch ? "hsl(var(--primary-foreground))" : "hsl(var(--foreground))",
          border: "1px solid hsl(var(--border))",
          borderRadius: 8,
          padding: 8,
          fontSize: 11,
          minWidth: 120,
        },
      };
    });

    const flowEdges: Edge[] = rawEdges.map((e, i) => ({
      id: `e${i}`,
      source: e.source,
      target: e.target,
      label: e.protocol?.toUpperCase(),
      labelStyle: { fontSize: 9, fill: "hsl(var(--muted-foreground))" },
      style: { stroke: "hsl(var(--muted-foreground))", strokeWidth: 1 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "hsl(var(--muted-foreground))" },
    }));

    return { nodes: flowNodes, edges: flowEdges };
  }, [snapshot]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Network className="h-4 w-4" />
            Mappa rete LLDP/CDP
          </CardTitle>
          <div className="flex items-center gap-2">
            {snapshot && (
              <Badge variant="outline" className="text-xs">
                {snapshot.node_count} nodi · {snapshot.edge_count} link · {formatDistanceToNow(new Date(snapshot.captured_at), { locale: it, addSuffix: true })}
              </Badge>
            )}
            <Button size="sm" variant="ghost" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {!snapshot ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
            Nessuna topologia rilevata. L'agent v4.4.0+ pubblica grafo ogni 6h.
          </div>
        ) : (
          <div style={{ height: 500 }} className="rounded border bg-muted/20">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              fitView
              attributionPosition="bottom-left"
              proOptions={{ hideAttribution: true }}
            >
              <Background />
              <Controls />
              <MiniMap pannable zoomable />
            </ReactFlow>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
