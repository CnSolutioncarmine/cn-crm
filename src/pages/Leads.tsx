import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLeads, useCommercialAgents } from "@/hooks/useLeads";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { AppBreadcrumbs } from "@/components/layout/AppBreadcrumbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UserPlus, Search, Loader2, Users } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

export default function Leads() {
  const { data: leads = [], isLoading } = useLeads();
  const { data: agents = [] } = useCommercialAgents();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const navigate = useNavigate();

  const agentMap = new Map(agents.map(a => [a.id, `${a.last_name} ${a.first_name}`]));

  const filtered = leads.filter(lead =>
    lead.company_name.toLowerCase().includes(search.toLowerCase()) ||
    lead.decision_maker_name?.toLowerCase().includes(search.toLowerCase()) ||
    lead.decision_maker_email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <AppBreadcrumbs />
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lead</h1>
          <p className="text-muted-foreground text-sm">Gestisci i tuoi lead commerciali</p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <UserPlus className="w-4 h-4 mr-2" />
          Nuovo Lead
        </Button>
      </div>

      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cerca lead..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Users className="h-10 w-10 mb-3" />
            <p className="font-medium">Nessun lead trovato</p>
            <p className="text-sm">Crea il tuo primo lead per iniziare</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map(lead => (
            <Card
              key={lead.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate(`/clienti/${lead.id}`)}
            >
              <CardContent className="flex items-center justify-between py-4 px-5">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">{lead.company_name}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground mt-1">
                    {lead.decision_maker_name && <span>{lead.decision_maker_name}</span>}
                    {lead.decision_maker_email && <span>{lead.decision_maker_email}</span>}
                    {lead.decision_maker_phone && <span>{lead.decision_maker_phone}</span>}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 ml-4 shrink-0">
                  {lead.agent_id && agentMap.has(lead.agent_id) && (
                    <Badge variant="secondary" className="text-xs">
                      {agentMap.get(lead.agent_id)}
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(lead.created_at), "dd MMM yyyy", { locale: it })}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <LeadFormDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
