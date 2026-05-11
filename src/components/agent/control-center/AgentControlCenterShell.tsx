import { ReactNode, useEffect, useState } from "react";
import { useParams, Outlet, useNavigate } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AgentControlSidebar } from "./AgentControlSidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Maximize2, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface AgentInfo {
  id: string;
  hostname: string | null;
  status: string;
  agent_version: string | null;
  last_heartbeat: string | null;
  company_id: string | null;
}

interface CompanyInfo {
  id: string;
  name: string | null;
}

export function AgentControlCenterShell() {
  const { agentId } = useParams<{ agentId: string }>();
  const navigate = useNavigate();
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [company, setCompany] = useState<CompanyInfo | null>(null);
  const [counters, setCounters] = useState({ devices: 0, alerts: 0, discoveries: 0 });
  const [loading, setLoading] = useState(true);

  const fetchAll = async () => {
    if (!agentId) return;
    const { data: a } = await supabase
      .from("agent_instances")
      .select("id, hostname, status, agent_version, last_heartbeat, company_id")
      .eq("id", agentId)
      .maybeSingle();
    setAgent(a as AgentInfo | null);

    if (a?.company_id) {
      const { data: c } = await supabase
        .from("companies")
        .select("id, name")
        .eq("id", a.company_id)
        .maybeSingle();
      setCompany(c as CompanyInfo | null);
    }

    // Counters (best-effort)
    let devCount = 0;
    let alrCount = 0;
    let discCount = 0;
    try {
      if (a?.company_id) {
        const { count } = await supabase
          .from("machines")
          .select("id", { count: "exact", head: true })
          .eq("client_id", a.company_id);
        devCount = count || 0;
      }
    } catch { /* noop */ }
    try {
      const { count } = await supabase
        .from("agent_alerts")
        .select("id", { count: "exact", head: true })
        .eq("agent_instance_id", agentId)
        .eq("is_read", false);
      alrCount = count || 0;
    } catch { /* noop */ }
    try {
      const { count } = await supabase
        .from("agent_device_changes")
        .select("id", { count: "exact", head: true })
        .eq("agent_instance_id", agentId)
        .eq("acknowledged", false);
      discCount = count || 0;
    } catch { /* noop */ }
    setCounters({ devices: devCount, alerts: alrCount, discoveries: discCount });
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30000);
    return () => clearInterval(interval);
  }, [agentId]);

  const isOnline = agent?.last_heartbeat
    ? new Date(agent.last_heartbeat).getTime() > Date.now() - 5 * 60 * 1000
    : false;

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AgentControlSidebar counters={counters} />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="h-14 border-b bg-card flex items-center gap-3 px-3 sticky top-0 z-30">
            <SidebarTrigger />
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {company && (
                <button
                  onClick={() => navigate(`/clienti/${company.id}`)}
                  className="text-sm text-muted-foreground hover:text-foreground hover:underline truncate max-w-[180px]"
                >
                  {company.name}
                </button>
              )}
              {company && <span className="text-muted-foreground">/</span>}
              <span className="font-semibold text-sm truncate">
                {agent?.hostname || agentId?.slice(0, 8) || "Agent"}
              </span>
              <Badge
                variant={isOnline ? "default" : "secondary"}
                className={isOnline ? "bg-success text-success-foreground" : ""}
              >
                <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${isOnline ? "bg-success-foreground" : "bg-muted-foreground"}`} />
                {isOnline ? "Online" : "Offline"}
              </Badge>
              {agent?.agent_version && (
                <Badge variant="outline" className="font-mono text-[10px]">
                  v{agent.agent_version}
                </Badge>
              )}
              {agent?.last_heartbeat && (
                <span className="text-xs text-muted-foreground hidden md:inline">
                  ultimo {formatDistanceToNow(new Date(agent.last_heartbeat), { locale: it, addSuffix: true })}
                </span>
              )}
            </div>
            <Button variant="ghost" size="icon" onClick={fetchAll} title="Aggiorna">
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => document.documentElement.requestFullscreen?.()}
              title="Schermo intero"
              className="hidden md:inline-flex"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          </header>

          <main className="flex-1 overflow-auto">
            <Outlet context={{ agent, company, counters, loading, refetch: fetchAll }} />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

export interface AgentCenterContext {
  agent: AgentInfo | null;
  company: CompanyInfo | null;
  counters: { devices: number; alerts: number; discoveries: number };
  loading: boolean;
  refetch: () => Promise<void>;
}
