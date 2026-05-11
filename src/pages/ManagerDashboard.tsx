import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  AlertTriangle, CheckCircle2, Clock, Truck, MapPin, 
  FileText, TrendingUp, RefreshCw, Activity, Users 
} from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { it } from 'date-fns/locale';

export default function ManagerDashboard() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  // Open tickets
  const { data: openTickets = [], refetch: refetchTickets } = useQuery({
    queryKey: ['manager-tickets', companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from('tickets')
        .select('id, subject, priority, status, created_at, assigned_to, clients(company_name)')
        .eq('company_id', companyId!)
        .in('status', ['aperto', 'in_lavorazione', 'assegnato'] as any)
        .order('created_at', { ascending: false })
        .limit(20);
      return data || [];
    },
    enabled: !!companyId,
    refetchInterval: 30000,
  });

  // Fleet alerts
  const { data: fleetAlerts = [] } = useQuery({
    queryKey: ['manager-fleet-alerts', companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from('fleet_alerts' as any)
        .select('id, vehicle_id, alert_type, title, message, severity, is_resolved, created_at')
        .eq('company_id', companyId!)
        .eq('is_resolved', false)
        .order('created_at', { ascending: false })
        .limit(10);
      return (data || []) as any[];
    },
    enabled: !!companyId,
    refetchInterval: 60000,
  });

  // GPS positions
  const { data: vehiclePositions = [] } = useQuery({
    queryKey: ['manager-gps', companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from('verizon_vehicle_mappings')
        .select('*, vehicle:company_vehicles(license_plate, assigned_employee_id, employees(first_name, last_name))')
        .eq('company_id', companyId!)
        .not('last_lat', 'is', null);
      return data || [];
    },
    enabled: !!companyId,
    refetchInterval: 60000,
  });

  // Expiring contracts (next 30 days)
  const { data: expiringContracts = [] } = useQuery({
    queryKey: ['manager-expiring', companyId],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      const in30 = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
      const { data } = await supabase
        .from('contracts')
        .select('id, contract_number, end_date, monthly_fee, clients(company_name)')
        .eq('company_id', companyId!)
        .eq('status', 'attivo')
        .gte('end_date', today)
        .lte('end_date', in30)
        .order('end_date', { ascending: true });
      return data || [];
    },
    enabled: !!companyId,
  });

  // KPIs: tickets closed today
  const { data: todayStats } = useQuery({
    queryKey: ['manager-today-stats', companyId],
    queryFn: async () => {
      const today = new Date().toISOString().split('T')[0];
      const { count: closedToday } = await supabase
        .from('tickets')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', companyId!)
        .in('status', ['chiuso', 'risolto'] as any)
        .gte('closed_at', today);

      const { count: openTotal } = await supabase
        .from('tickets')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', companyId!)
        .in('status', ['aperto', 'in_lavorazione', 'assegnato'] as any);

      return { closedToday: closedToday || 0, openTotal: openTotal || 0 };
    },
    enabled: !!companyId,
    refetchInterval: 60000,
  });

  // Realtime subscription for tickets
  useEffect(() => {
    if (!companyId) return;
    const channel = supabase
      .channel('manager-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets' }, () => {
        refetchTickets();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId, refetchTickets]);

  const priorityColor = (p: string) => {
    switch (p) {
      case 'fermo_macchina': return 'destructive';
      case 'alta': return 'destructive';
      case 'normale': return 'default';
      case 'bassa': return 'secondary';
      default: return 'outline';
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Activity className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Dashboard Manager</h1>
            <p className="text-sm text-muted-foreground">Panoramica in tempo reale</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetchTickets()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Aggiorna
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-3xl font-bold text-primary">{todayStats?.openTotal || 0}</div>
            <p className="text-sm text-muted-foreground mt-1">Ticket Aperti</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-3xl font-bold text-green-600">{todayStats?.closedToday || 0}</div>
            <p className="text-sm text-muted-foreground mt-1">Chiusi Oggi</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-3xl font-bold text-blue-600">{vehiclePositions.length}</div>
            <p className="text-sm text-muted-foreground mt-1">Tecnici in Campo</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-3xl font-bold text-orange-600">{fleetAlerts.length}</div>
            <p className="text-sm text-muted-foreground mt-1">Alert Flotta</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Open Tickets */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Ticket Aperti ({openTickets.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {openTickets.map((ticket: any) => (
                  <div key={ticket.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                    onClick={() => window.open(`/ticket/${ticket.id}`, '_blank')}>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{ticket.subject}</p>
                      <p className="text-xs text-muted-foreground">{(ticket.clients as any)?.company_name || 'N/A'}</p>
                    </div>
                    <Badge variant={priorityColor(ticket.priority)} className="ml-2 shrink-0">
                      {ticket.priority}
                    </Badge>
                  </div>
                ))}
                {openTickets.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                    <p>Nessun ticket aperto</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Fleet Alerts */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Alert Flotta ({fleetAlerts.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {fleetAlerts.map((alert: any) => (
                  <div key={alert.id} className="p-3 rounded-lg border border-orange-200 bg-orange-50 dark:bg-orange-950/20 dark:border-orange-800">
                    <div className="flex items-center gap-2">
                      <Badge variant={alert.severity === 'critical' ? 'destructive' : 'outline'} className="text-xs">
                        {alert.severity}
                      </Badge>
                      <span className="text-sm font-medium">{alert.title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{alert.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(alert.created_at), 'dd/MM HH:mm', { locale: it })}
                    </p>
                  </div>
                ))}
                {fleetAlerts.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                    <p>Nessun alert attivo</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Technicians GPS */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Tecnici in Campo ({vehiclePositions.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[250px]">
              <div className="space-y-2">
                {vehiclePositions.map((v: any) => {
                  const vehicle = v.vehicle as any;
                  const emp = vehicle?.employees as any;
                  return (
                    <div key={v.id} className="flex items-center gap-3 p-3 rounded-lg border">
                      <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-full">
                        <Truck className="h-4 w-4 text-blue-600" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">
                          {emp ? `${emp.first_name} ${emp.last_name}` : vehicle?.license_plate || 'N/A'}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{v.last_address || 'Posizione sconosciuta'}</p>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {v.last_speed > 0 ? `${v.last_speed} km/h` : 'Fermo'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Expiring Contracts */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Contratti in Scadenza ({expiringContracts.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[250px]">
              <div className="space-y-2">
                {expiringContracts.map((c: any) => {
                  const daysLeft = differenceInDays(new Date(c.end_date), new Date());
                  return (
                    <div key={c.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                      onClick={() => window.open(`/contratti/${c.id}`, '_blank')}>
                      <div>
                        <p className="text-sm font-medium">{c.contract_number}</p>
                        <p className="text-xs text-muted-foreground">{(c.clients as any)?.company_name}</p>
                      </div>
                      <Badge variant={daysLeft <= 7 ? 'destructive' : 'outline'}>
                        {daysLeft}g
                      </Badge>
                    </div>
                  );
                })}
                {expiringContracts.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                    <p>Nessun contratto in scadenza</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
