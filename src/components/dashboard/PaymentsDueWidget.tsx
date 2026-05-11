import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarClock, AlertCircle, ArrowRight, Euro } from "lucide-react";
import { useContabilitaData } from "@/hooks/useContabilitaData";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { format, isAfter, isBefore, addDays } from "date-fns";
import { it } from "date-fns/locale";

export function PaymentsDueWidget() {
  const navigate = useNavigate();
  const { ledgerEntries, stats, isLoading } = useContabilitaData();

  // Get upcoming due items (next 7 days) and overdue
  const today = new Date();
  const nextWeek = addDays(today, 7);
  
  const overdueItems = ledgerEntries.filter((entry: any) => 
    entry.balance > 0 && 
    entry.due_date && 
    isBefore(new Date(entry.due_date), today)
  );
  
  const upcomingItems = ledgerEntries.filter((entry: any) => 
    entry.balance > 0 && 
    entry.due_date && 
    isAfter(new Date(entry.due_date), today) &&
    isBefore(new Date(entry.due_date), nextWeek)
  );

  const overdueTotal = overdueItems.reduce((sum: number, e: any) => sum + (e.balance || 0), 0);
  const upcomingTotal = upcomingItems.reduce((sum: number, e: any) => sum + (e.balance || 0), 0);

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <CalendarClock className="w-4 h-4" />
            Scadenziario
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-2">
            <div className="h-8 bg-muted rounded w-1/2" />
            <div className="h-4 bg-muted rounded w-3/4" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <CalendarClock className="w-4 h-4" />
            Scadenziario
          </CardTitle>
          {overdueItems.length > 0 && (
            <Badge variant="destructive" className="text-xs">
              {overdueItems.length} scadute
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="text-center p-2 bg-destructive/10 rounded-lg">
            <div className="text-lg font-bold text-destructive flex items-center justify-center gap-1">
              <Euro className="w-3 h-3" />
              {overdueTotal.toLocaleString('it-IT', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-xs text-muted-foreground">Scaduto</div>
          </div>
          <div className="text-center p-2 bg-warning/10 rounded-lg">
            <div className="text-lg font-bold text-warning flex items-center justify-center gap-1">
              <Euro className="w-3 h-3" />
              {upcomingTotal.toLocaleString('it-IT', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-xs text-muted-foreground">Prossimi 7gg</div>
          </div>
        </div>

        {overdueItems.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertCircle className="w-3 h-3" />
              Fatture scadute
            </div>
            {overdueItems.slice(0, 2).map((item: any) => (
              <div 
                key={item.id} 
                className="flex items-center justify-between text-xs bg-destructive/10 p-2 rounded"
              >
                <div className="truncate flex-1">
                  <span className="font-medium">{item.clients?.company_name}</span>
                  <span className="text-muted-foreground ml-1">
                    {item.document_number}
                  </span>
                </div>
                <Badge variant="outline" className="text-destructive text-[10px]">
                  € {item.balance?.toLocaleString('it-IT')}
                </Badge>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <span>Totale crediti: € {stats.totalReceivables.toLocaleString('it-IT')}</span>
        </div>

        <Button 
          variant="ghost" 
          size="sm" 
          className="w-full text-xs"
          onClick={() => navigate('/scadenziario')}
        >
          Vai allo Scadenziario
          <ArrowRight className="w-3 h-3 ml-1" />
        </Button>
      </CardContent>
    </Card>
  );
}
