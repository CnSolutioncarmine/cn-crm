import { useMemo } from "react";
import MPSCopyExcessPanel from "@/components/agent/MPSCopyExcessPanel";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  TrendingUp, FileText, Printer, Calendar, BarChart3
} from "lucide-react";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { it } from "date-fns/locale";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend
} from "recharts";

export default function MPSCommercialDashboard() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  const { data: devices = [] } = useQuery({
    queryKey: ["mps-comm-devices", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache")
        .select("mps_device_id, serial_number, product_model, ip_address, counter_mono, counter_color, last_seen, machine_id")
        .eq("company_id", companyId);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ["mps-comm-contracts", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("contracts")
        .select("id, contract_number, client_id, status, end_date, monthly_fee, mono_included, color_included, mono_extra_cost, color_extra_cost")
        .eq("company_id", companyId).in("status", ["attivo"]);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: readings = [] } = useQuery({
    queryKey: ["mps-comm-readings", companyId],
    queryFn: async () => {
      const from = subMonths(new Date(), 6).toISOString();
      const { data } = await supabase.from("agent_readings_history")
        .select("counter_mono, counter_color, reading_at, mps_device_id")
        .eq("company_id", companyId).gte("reading_at", from)
        .order("reading_at", { ascending: true });
      return data || [];
    },
    enabled: !!companyId,
  });

  // Volumes per month
  const monthlyVolumes = useMemo(() => {
    const months: Record<string, { month: string; mono: number; color: number }> = {};
    const sorted = [...readings].sort((a: any, b: any) => new Date(a.reading_at).getTime() - new Date(b.reading_at).getTime());
    const lastByDevice: Record<string, any> = {};

    for (const r of sorted) {
      const monthKey = format(new Date(r.reading_at), "yyyy-MM");
      if (!months[monthKey]) months[monthKey] = { month: monthKey, mono: 0, color: 0 };

      const prev = lastByDevice[r.mps_device_id];
      if (prev && prev.month === monthKey) {
        const monoD = (r.counter_mono || 0) - (prev.counter_mono || 0);
        const colorD = (r.counter_color || 0) - (prev.counter_color || 0);
        if (monoD > 0) months[monthKey].mono += monoD;
        if (colorD > 0) months[monthKey].color += colorD;
      }
      lastByDevice[r.mps_device_id] = { ...r, month: monthKey };
    }

    return Object.values(months).sort((a, b) => a.month.localeCompare(b.month));
  }, [readings]);

  const expiringContracts = contracts.filter((c: any) => {
    if (!c.end_date) return false;
    const daysLeft = (new Date(c.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return daysLeft > 0 && daysLeft <= 90;
  });

  const totalMonthlyFee = contracts.reduce((sum: number, c: any) => sum + (c.monthly_fee || 0), 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard Commerciale MPS</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Contratti Attivi</p>
                <p className="text-2xl font-bold">{contracts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Canone Mensile Tot.</p>
                <p className="text-2xl font-bold">€{totalMonthlyFee.toFixed(0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-warning" />
              <div>
                <p className="text-sm text-muted-foreground">In Scadenza (90gg)</p>
                <p className="text-2xl font-bold">{expiringContracts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Printer className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Macchine Monitorate</p>
                <p className="text-2xl font-bold">{devices.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Volumi Mensili (Mono + Color)</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthlyVolumes}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="mono" fill="hsl(var(--foreground))" name="B/N" />
              <Bar dataKey="color" fill="hsl(var(--primary))" name="Colore" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {expiringContracts.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Contratti in Scadenza</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N° Contratto</TableHead>
                  <TableHead>Scadenza</TableHead>
                  <TableHead>Canone</TableHead>
                  <TableHead>Stato</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expiringContracts.map((c: any) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.contract_number || "—"}</TableCell>
                    <TableCell>{c.end_date ? format(new Date(c.end_date), "dd/MM/yyyy") : "—"}</TableCell>
                    <TableCell>€{(c.monthly_fee || 0).toFixed(2)}</TableCell>
                    <TableCell><Badge variant="secondary">{c.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <MPSCopyExcessPanel />
    </div>
  );
}
