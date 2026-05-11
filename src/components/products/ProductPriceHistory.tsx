import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface ProductPriceHistoryProps {
  productId: string;
  type: "purchase" | "sale";
}

interface PurchasePriceEntry {
  id: string;
  purchase_date: string;
  unit_price: number;
  quantity: number;
  supplier_name?: string;
}

interface SalePriceEntry {
  id: string;
  sale_date: string;
  unit_price: number;
  final_price: number;
  quantity: number;
  discount_percent: number;
}

export function ProductPriceHistory({ productId, type }: ProductPriceHistoryProps) {
  const { data: purchaseHistory, isLoading: loadingPurchase } = useQuery({
    queryKey: ["purchase-price-history", productId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("purchase_price_history")
        .select("*")
        .eq("product_id", productId)
        .order("purchase_date", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as PurchasePriceEntry[];
    },
    enabled: type === "purchase",
  });

  const { data: saleHistory, isLoading: loadingSale } = useQuery({
    queryKey: ["sale-price-history", productId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sale_price_history")
        .select("*")
        .eq("product_id", productId)
        .order("sale_date", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as SalePriceEntry[];
    },
    enabled: type === "sale",
  });

  const isLoading = type === "purchase" ? loadingPurchase : loadingSale;
  const data = type === "purchase" ? purchaseHistory : saleHistory;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8">
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          Nessuno storico {type === "purchase" ? "acquisti" : "vendite"} disponibile.
        </CardContent>
      </Card>
    );
  }

  const chartData = [...data]
    .reverse()
    .map((entry) => ({
      date: format(
        new Date(type === "purchase" ? (entry as PurchasePriceEntry).purchase_date : (entry as SalePriceEntry).sale_date),
        "dd/MM",
        { locale: it }
      ),
      price: Number(type === "purchase" ? (entry as PurchasePriceEntry).unit_price : (entry as SalePriceEntry).unit_price),
    }));

  return (
    <div className="space-y-6">
      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Trend Prezzi {type === "purchase" ? "Acquisto" : "Vendita"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" className="text-xs" />
                <YAxis className="text-xs" tickFormatter={(v) => `€${v}`} />
                <Tooltip
                  formatter={(value: number) => [
                    `€ ${value.toLocaleString("it-IT", { minimumFractionDigits: 2 })}`,
                    "Prezzo",
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="price"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={{ fill: "hsl(var(--primary))" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Storico {type === "purchase" ? "Acquisti" : "Vendite"}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                {type === "purchase" && <TableHead>Fornitore</TableHead>}
                <TableHead className="text-right">Quantità</TableHead>
                <TableHead className="text-right">Prezzo Unit.</TableHead>
                {type === "sale" && <TableHead className="text-right">Sconto</TableHead>}
                <TableHead className="text-right">Totale</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {type === "purchase"
                ? (data as PurchasePriceEntry[]).map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        {format(new Date(entry.purchase_date), "dd/MM/yyyy", { locale: it })}
                      </TableCell>
                      <TableCell>{entry.supplier_name || "-"}</TableCell>
                      <TableCell className="text-right">{entry.quantity}</TableCell>
                      <TableCell className="text-right">
                        € {Number(entry.unit_price).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right">
                        € {(Number(entry.unit_price) * Number(entry.quantity)).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                      </TableCell>
                    </TableRow>
                  ))
                : (data as SalePriceEntry[]).map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        {format(new Date(entry.sale_date), "dd/MM/yyyy", { locale: it })}
                      </TableCell>
                      <TableCell className="text-right">{entry.quantity}</TableCell>
                      <TableCell className="text-right">
                        € {Number(entry.unit_price).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right">{entry.discount_percent || 0}%</TableCell>
                      <TableCell className="text-right">
                        € {Number(entry.final_price).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
