import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { RefreshCw, TrendingDown, ExternalLink, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { CompetitorPrice, WeeklyPriceData } from "@/hooks/useCompetitorPrices";

interface ProductCompetitorPricesProps {
  prices: CompetitorPrice[];
  weeklyData: WeeklyPriceData[];
  loading: boolean;
  searching: boolean;
  onSearch: () => void;
}

export function ProductCompetitorPrices({
  prices,
  weeklyData,
  loading,
  searching,
  onSearch,
}: ProductCompetitorPricesProps) {
  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const formatPrice = (value: number) =>
    `€ ${value.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Weekly Chart */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between pb-3 sm:pb-6">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <TrendingDown className="h-4 w-4 sm:h-5 sm:w-5" />
            Andamento Settimanale
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={onSearch}
            disabled={searching}
            className="w-full sm:w-auto h-9"
          >
            {searching ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Aggiorna ricerca
          </Button>
        </CardHeader>
        <CardContent className="px-2 sm:px-6">
          {weeklyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={weeklyData} margin={{ left: -20, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="week"
                  tickFormatter={(value) => {
                    const parts = value.split("-W");
                    return `S${parts[1]}`;
                  }}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  tickFormatter={(value) => `€${value}`}
                  domain={["dataMin - 10", "dataMax + 10"]}
                  tick={{ fontSize: 11 }}
                  width={50}
                />
                <Tooltip
                  formatter={(value: number) => [formatPrice(value), ""]}
                  labelFormatter={(label) => `Settimana ${label}`}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="lowestPrice"
                  name="Min"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={{ fill: "hsl(var(--primary))", r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="avgPrice"
                  name="Media"
                  stroke="hsl(var(--muted-foreground))"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ fill: "hsl(var(--muted-foreground))", r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col items-center justify-center h-40 sm:h-48 text-muted-foreground">
              <TrendingDown className="h-10 w-10 sm:h-12 sm:w-12 mb-3 sm:mb-4" />
              <p className="text-sm sm:text-base">Nessun dato storico disponibile</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 sm:mt-4"
                onClick={onSearch}
                disabled={searching}
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Avvia ricerca prezzi
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Price History - Mobile Cards / Desktop Table */}
      <Card>
        <CardHeader className="pb-3 sm:pb-6">
          <CardTitle className="text-base sm:text-lg">Storico Rilevamenti</CardTitle>
        </CardHeader>
        <CardContent className="px-3 sm:px-6">
          {prices.length > 0 ? (
            <>
              {/* Mobile view - Cards */}
              <div className="space-y-3 sm:hidden">
                {prices.slice(0, 10).map((price) => (
                  <div 
                    key={price.id} 
                    className="p-3 border rounded-lg space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm truncate max-w-[60%]">
                        {price.source_name}
                      </span>
                      <Badge 
                        variant={price.price_includes_vat ? "default" : "secondary"}
                        className="text-[10px] h-5"
                      >
                        {price.price_includes_vat ? "IVA incl." : "IVA escl."}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">Prezzo</p>
                        <p className="font-bold text-primary">{formatPrice(price.price)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Netto</p>
                        <p className="font-medium">{formatPrice(price.price_ex_vat || price.price / 1.22)}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t">
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(price.fetched_at), "dd MMM yyyy", { locale: it })}
                      </span>
                      {price.source_url && (
                        <a
                          href={price.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline text-xs flex items-center gap-1"
                        >
                          Vai <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop view - Table */}
              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fonte</TableHead>
                      <TableHead className="text-right">Prezzo</TableHead>
                      <TableHead className="text-center">IVA</TableHead>
                      <TableHead className="text-right">Prezzo Netto</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {prices.slice(0, 20).map((price) => (
                      <TableRow key={price.id}>
                        <TableCell className="font-medium">
                          {price.source_name}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatPrice(price.price)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={price.price_includes_vat ? "default" : "secondary"}>
                            {price.price_includes_vat ? "Inclusa" : "Esclusa"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatPrice(price.price_ex_vat || price.price / 1.22)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {format(new Date(price.fetched_at), "dd MMM yyyy HH:mm", { locale: it })}
                        </TableCell>
                        <TableCell>
                          {price.source_url && (
                            <a
                              href={price.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : (
            <p className="text-center text-muted-foreground py-6 sm:py-8 text-sm">
              Nessun prezzo concorrente rilevato
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
