import { JarvisChat } from "@/components/jarvis/JarvisChat";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, Plus, Trash2, GraduationCap, AlertTriangle, Bell, Clock, X, Zap } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useJarvis } from "@/hooks/useJarvis";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

export default function Jarvis() {
  const navigate = useNavigate();
  const jarvis = useJarvis();

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "hsl(209 86% 27%)" }}>Jarvis</h1>
          <p className="text-sm text-muted-foreground">Assistente AI vocale · CN Solution · One Partner. Every Solution.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate("/jarvis/training")}>
          <GraduationCap className="h-4 w-4 mr-2" /> Training
        </Button>
      </div>

      {jarvis.insights.length > 0 && <InsightsPanel jarvis={jarvis} />}

      <div className="grid lg:grid-cols-[280px_1fr] gap-4 pb-28 xl:pb-0">
        {/* Sidebar conversazioni */}
        <Card className="p-3 hidden lg:flex flex-col h-[calc(100dvh-15rem)] min-h-[28.75rem]">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-sm flex items-center gap-1"><MessageSquare className="h-4 w-4" /> Conversazioni</h3>
            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={jarvis.newConversation} title="Nuova">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <ScrollArea className="flex-1 -mx-1 px-1">
            <div className="space-y-1">
              {jarvis.conversations.length === 0 && (
                <p className="text-xs text-muted-foreground px-2 py-4 text-center">Nessuna conversazione</p>
              )}
              {jarvis.conversations.map((c) => {
                const active = c.id === jarvis.conversationId;
                const ts = c.last_message_at || c.updated_at;
                return (
                  <div key={c.id} className={cn("group flex items-start gap-1 rounded-md px-2 py-1.5 text-xs cursor-pointer hover:bg-muted", active && "bg-muted")} onClick={() => jarvis.loadConversation(c.id)}>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{c.title}</div>
                      {c.summary && <div className="text-muted-foreground truncate text-[10px]">{c.summary}</div>}
                      <div className="text-[10px] text-muted-foreground">{ts ? formatDistanceToNow(new Date(ts), { addSuffix: true, locale: it }) : ""}</div>
                    </div>
                    <Button size="icon" variant="ghost" className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={(e) => { e.stopPropagation(); jarvis.deleteConversation(c.id); }}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </Card>

        <Card className="overflow-hidden h-[calc(100dvh-22rem)] min-h-[22rem] sm:h-[calc(100dvh-20rem)] lg:h-[calc(100dvh-15rem)] lg:min-h-[28.75rem]">
          <JarvisChat jarvis={jarvis} />
        </Card>
      </div>
    </div>
  );
}

const SEV_STYLE: Record<string, { icon: any; cls: string; label: string }> = {
  high: { icon: AlertTriangle, cls: "border-destructive/50 bg-destructive/5", label: "Urgente" },
  medium: { icon: Bell, cls: "border-amber-500/50 bg-amber-50 dark:bg-amber-950/20", label: "Da gestire" },
  low: { icon: Clock, cls: "border-muted-foreground/20 bg-muted/30", label: "Promemoria" },
};

function InsightsPanel({ jarvis }: { jarvis: ReturnType<typeof useJarvis> }) {
  const grouped = jarvis.insights.reduce<Record<string, any[]>>((acc, i) => {
    (acc[i.severity] ??= []).push(i);
    return acc;
  }, {});
  const order = ["high", "medium", "low"];

  return (
    <Card className="p-3">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Zap className="h-4 w-4" style={{ color: "hsl(209 86% 27%)" }} />
          Insight di Jarvis
          <Badge variant="secondary" className="ml-1">{jarvis.insights.length}</Badge>
        </h3>
      </div>
      <div className="space-y-2 max-h-72 overflow-y-auto">
        {order.flatMap((sev) => (grouped[sev] ?? []).map((ins: any) => {
          const cfg = SEV_STYLE[sev] ?? SEV_STYLE.low;
          const Icon = cfg.icon;
          return (
            <div key={ins.id} className={cn("border rounded-lg p-2.5 flex items-start gap-2", cfg.cls)}>
              <Icon className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium">{ins.subject}</span>
                  <Badge variant="outline" className="text-[9px] uppercase">{cfg.label}</Badge>
                </div>
                {ins.body && <p className="text-xs text-muted-foreground mt-0.5">{ins.body}</p>}
                <div className="flex flex-wrap gap-1 mt-2">
                  {ins.suggested_prompt && (
                    <Button size="sm" variant="default" className="h-7 text-xs" style={{ background: "hsl(209 86% 27%)" }} onClick={() => jarvis.actOnInsight(ins.id, ins.suggested_prompt)}>
                      <Zap className="h-3 w-3 mr-1" /> Agisci
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => jarvis.snoozeInsight(ins.id, 24)}>
                    <Clock className="h-3 w-3 mr-1" /> Rimanda 24h
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => jarvis.dismissInsight(ins.id)}>
                    <X className="h-3 w-3 mr-1" /> Ignora
                  </Button>
                </div>
              </div>
            </div>
          );
        }))}
      </div>
    </Card>
  );
}
