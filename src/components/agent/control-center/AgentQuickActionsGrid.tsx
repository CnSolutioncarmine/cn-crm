import { useNavigate, useParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import {
  Globe, Terminal, Search, ScanSearch, FileBarChart, ScrollText,
  BookOpen, Zap, Brain, Network, Camera, Phone,
} from "lucide-react";

const ACTIONS = [
  { id: "web-console", label: "Web Console", icon: Globe, route: "printers", color: "from-blue-500/20 to-blue-500/5", iconBg: "bg-blue-500/10 text-blue-500" },
  { id: "ssh", label: "SSH / VNC", icon: Terminal, route: "printers", color: "from-violet-500/20 to-violet-500/5", iconBg: "bg-violet-500/10 text-violet-500" },
  { id: "snmp-walk", label: "SNMP Walk", icon: Search, route: "printers", color: "from-cyan-500/20 to-cyan-500/5", iconBg: "bg-cyan-500/10 text-cyan-500" },
  { id: "discovery", label: "Discovery rete", icon: ScanSearch, route: "network", color: "from-primary/20 to-primary/5", iconBg: "bg-primary/10 text-primary" },
  { id: "job-accounting", label: "Job accounting", icon: FileBarChart, route: "printers", color: "from-amber-500/20 to-amber-500/5", iconBg: "bg-amber-500/10 text-amber-500" },
  { id: "syslog", label: "Syslog / Eventi", icon: ScrollText, route: "logs", color: "from-rose-500/20 to-rose-500/5", iconBg: "bg-rose-500/10 text-rose-500" },
  { id: "address-book", label: "Rubriche", icon: BookOpen, route: "printers", color: "from-pink-500/20 to-pink-500/5", iconBg: "bg-pink-500/10 text-pink-500" },
  { id: "energy", label: "Energy / CO₂", icon: Zap, route: "energy", color: "from-success/20 to-success/5", iconBg: "bg-success/10 text-success" },
];

export function AgentQuickActionsGrid() {
  const navigate = useNavigate();
  const { agentId } = useParams<{ agentId: string }>();

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Azioni rapide</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {ACTIONS.map((a) => (
          <Card
            key={a.id}
            className={`group relative overflow-hidden cursor-pointer hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 bg-gradient-to-br ${a.color}`}
            onClick={() => navigate(`/agent-control-center/${agentId}/${a.route}`)}
          >
            <div className="p-4 flex flex-col items-start gap-3">
              <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${a.iconBg}`}>
                <a.icon className="h-5 w-5" />
              </div>
              <div className="font-medium text-sm">{a.label}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
