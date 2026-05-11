import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Route, 
  Clock, 
  BookOpen, 
  Zap,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  Wrench
} from "lucide-react";
import { RoutingRulesManager } from "@/components/automations/RoutingRulesManager";
import { SLAPoliciesManager } from "@/components/automations/SLAPoliciesManager";
import { KnowledgeBaseManager } from "@/components/knowledge/KnowledgeBaseManager";
import { useRoutingRules } from "@/hooks/useRoutingRules";
import { useSLAPolicies } from "@/hooks/useSLAPolicies";
import { useKnowledgeBaseArticles } from "@/hooks/useKnowledgeBase";
import { useTicketStats } from "@/hooks/useTicketStats";

export default function AutomationDashboard() {
  const { data: routingRules } = useRoutingRules();
  const { data: slaPolicies } = useSLAPolicies();
  const { data: articles } = useKnowledgeBaseArticles({});
  const { data: stats } = useTicketStats();

  const activeRules = routingRules?.filter(r => r.is_active).length || 0;
  const totalMatches = routingRules?.reduce((acc, r) => acc + (r.times_matched || 0), 0) || 0;
  const activePolicies = slaPolicies?.filter(p => p.is_active).length || 0;
  const publishedArticles = articles?.filter(a => !a.is_draft).length || 0;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Automazioni Ticket</h1>
          <p className="text-muted-foreground">
            Gestisci routing, SLA e knowledge base
          </p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Route className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{activeRules}</p>
                <p className="text-xs text-muted-foreground">Regole Attive</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-500/10 rounded-lg">
                <Zap className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalMatches}</p>
                <p className="text-xs text-muted-foreground">Automazioni Eseguite</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Clock className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{activePolicies}</p>
                <p className="text-xs text-muted-foreground">Policy SLA</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500/10 rounded-lg">
                <BookOpen className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{publishedArticles}</p>
                <p className="text-xs text-muted-foreground">Articoli KB</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SLA Performance (if stats available) */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">SLA Rispettati</p>
                  <p className="text-2xl font-bold text-green-500">
                    {stats.slaCompliance?.toFixed(0) || 0}%
                  </p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-500/30" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Tempo Medio Risposta</p>
                  <p className="text-2xl font-bold">
                    {stats.avgResponseTime ? `${Math.round(stats.avgResponseTime / 60)}h` : 'N/A'}
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-blue-500/30" />
              </div>
            </CardContent>
          </Card>

          <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">SLA Violati</p>
                <p className="text-2xl font-bold text-amber-500">
                  {stats.slaBreached || 0}
                </p>
              </div>
              <AlertTriangle className="h-8 w-8 text-amber-500/30" />
            </div>
          </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="routing" className="space-y-4">
        <TabsList>
          <TabsTrigger value="routing" className="gap-2">
            <Route className="h-4 w-4" />
            Routing
          </TabsTrigger>
          <TabsTrigger value="sla" className="gap-2">
            <Clock className="h-4 w-4" />
            SLA
          </TabsTrigger>
          <TabsTrigger value="knowledge" className="gap-2">
            <BookOpen className="h-4 w-4" />
            Knowledge Base
          </TabsTrigger>
        </TabsList>

        <TabsContent value="routing">
          <RoutingRulesManager />
        </TabsContent>

        <TabsContent value="sla">
          <SLAPoliciesManager />
        </TabsContent>

        <TabsContent value="knowledge">
          <KnowledgeBaseManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
