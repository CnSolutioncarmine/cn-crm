import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useClientOpportunities } from "@/hooks/useCRMStats";
import { Plus, TrendingUp, Calendar, Percent } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface ClientOpportunitiesTabProps {
  clientId: string;
  clientName: string;
}

export const ClientOpportunitiesTab = ({ clientId, clientName }: ClientOpportunitiesTabProps) => {
  const { data: opportunities, isLoading } = useClientOpportunities(clientId);
  const navigate = useNavigate();

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  };

  const handleCreateOpportunity = () => {
    // Navigate to pipeline with pre-selected client
    navigate('/pipeline', { state: { createOpportunity: true, clientId, clientName } });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  const activeOpportunities = opportunities?.filter(
    (opp: any) => !opp.pipeline_stages?.is_won_stage && !opp.pipeline_stages?.is_lost_stage
  ) || [];
  
  const closedOpportunities = opportunities?.filter(
    (opp: any) => opp.pipeline_stages?.is_won_stage || opp.pipeline_stages?.is_lost_stage
  ) || [];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">
          Opportunità ({opportunities?.length || 0})
        </h3>
        <Button onClick={handleCreateOpportunity} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Nuova Opportunità
        </Button>
      </div>

      {activeOpportunities.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-muted-foreground">Attive</h4>
          {activeOpportunities.map((opp: any) => (
            <Card 
              key={opp.id} 
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => navigate('/pipeline')}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold">{opp.name}</span>
                      <Badge 
                        variant="outline"
                        style={{ 
                          borderColor: opp.pipeline_stages?.color,
                          color: opp.pipeline_stages?.color 
                        }}
                      >
                        {opp.pipeline_stages?.name}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <TrendingUp className="h-4 w-4" />
                        {formatCurrency(opp.value || 0)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Percent className="h-4 w-4" />
                        {opp.probability}%
                      </span>
                      {opp.expected_close_date && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {format(new Date(opp.expected_close_date), 'dd MMM yyyy', { locale: it })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {closedOpportunities.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-muted-foreground">Chiuse</h4>
          {closedOpportunities.map((opp: any) => (
            <Card 
              key={opp.id} 
              className="hover:shadow-md transition-shadow cursor-pointer opacity-70"
              onClick={() => navigate('/pipeline')}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold">{opp.name}</span>
                      <Badge 
                        variant={opp.pipeline_stages?.is_won_stage ? "default" : "destructive"}
                      >
                        {opp.pipeline_stages?.is_won_stage ? "Vinta" : "Persa"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <TrendingUp className="h-4 w-4" />
                        {formatCurrency(opp.value || 0)}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {opportunities?.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <p>Nessuna opportunità associata a questo cliente.</p>
            <Button className="mt-4" onClick={handleCreateOpportunity}>
              <Plus className="h-4 w-4 mr-2" />
              Crea la prima opportunità
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
