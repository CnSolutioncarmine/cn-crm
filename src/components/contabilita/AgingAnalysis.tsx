import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

interface AgingAnalysisProps {
  data: any;
  isLoading: boolean;
}

export function AgingAnalysis({ data, isLoading }: AgingAnalysisProps) {
  if (isLoading) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-40" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-40" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const agingData = [
    { name: "A scadere", value: data?.notDue || 0, color: "hsl(var(--primary))" },
    { name: "0-30 gg", value: data?.days0to30 || 0, color: "hsl(45, 100%, 50%)" },
    { name: "31-60 gg", value: data?.days31to60 || 0, color: "hsl(30, 100%, 50%)" },
    { name: "61-90 gg", value: data?.days61to90 || 0, color: "hsl(15, 100%, 50%)" },
    { name: "> 90 gg", value: data?.daysOver90 || 0, color: "hsl(0, 100%, 50%)" },
  ];

  const topDebtors = data?.topDebtors || [];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Analisi per Anzianità</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={agingData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="name" 
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
              />
              <YAxis 
                tick={{ fontSize: 12 }}
                tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`}
                className="text-muted-foreground"
              />
              <Tooltip 
                formatter={(value: number) => [`€${value.toLocaleString()}`, 'Importo']}
                contentStyle={{
                  backgroundColor: 'hsl(var(--background))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {agingData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          
          <div className="grid grid-cols-5 gap-2 mt-4">
            {agingData.map((item, index) => (
              <div key={index} className="text-center">
                <div 
                  className="w-3 h-3 rounded-full mx-auto mb-1"
                  style={{ backgroundColor: item.color }}
                />
                <p className="text-xs text-muted-foreground">{item.name}</p>
                <p className="text-sm font-medium">€{item.value.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Top 10 Debitori</CardTitle>
        </CardHeader>
        <CardContent>
          {topDebtors.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              Nessun debitore
            </p>
          ) : (
            <div className="space-y-3">
              {topDebtors.map((debtor: any, index: number) => (
                <div 
                  key={debtor.client_id}
                  className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-muted-foreground w-6">
                      {index + 1}
                    </span>
                    <div>
                      <p className="font-medium">{debtor.client_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {debtor.invoice_count} fatture aperte
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">€{debtor.total_balance.toLocaleString()}</p>
                    {debtor.overdue_amount > 0 && (
                      <p className="text-sm text-destructive">
                        €{debtor.overdue_amount.toLocaleString()} scaduto
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
