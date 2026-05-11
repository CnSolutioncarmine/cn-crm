import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Wrench, Plus, MapPin, Calendar, Building2, Phone, FileText, AlertTriangle, TrendingUp, ShieldCheck, Package, Activity, Droplets, MessageSquare, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { useMachine } from "@/hooks/useMachines";
import { useMachineFullCard } from "@/hooks/useMachineFullCard";
import { TecnicoMachineConsumables } from "@/components/tecnico/TecnicoMachineConsumables";
import { useMPSDeviceCacheBySerial } from "@/hooks/useMPSCacheBySerial";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  attiva: { label: "Attiva", variant: "default" },
  sospesa: { label: "Sospesa", variant: "secondary" },
  dismessa: { label: "Dismessa", variant: "destructive" },
  in_magazzino: { label: "In Magazzino", variant: "outline" },
};

const ticketStatusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  aperto: { label: "Aperto", variant: "destructive" },
  in_lavorazione: { label: "In Lavorazione", variant: "default" },
  chiuso: { label: "Chiuso", variant: "secondary" },
};

export default function TecnicoMacchina() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: machine, isLoading } = useMachine(id || "");
  const { tickets, contract, counters } = useMachineFullCard(id);
  // MPS hook must be called unconditionally (before early returns)
  const { data: mpsData, isLoading: mpsLoading } = useMPSDeviceCacheBySerial(machine?.serial_number ?? null);
  
  const handleCreateTicket = () => {
    navigate(`/tecnico/nuovo?machineId=${id}`);
  };
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-20 bg-background border-b">
          <div className="flex items-center gap-3 p-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <Skeleton className="h-6 w-48" />
          </div>
        </header>
        <div className="p-4 space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }
  
  if (!machine) {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-20 bg-background border-b">
          <div className="flex items-center gap-3 p-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="font-semibold">Macchina non trovata</h1>
          </div>
        </header>
        <div className="p-4 text-center py-20">
          <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground mb-4">
            La macchina richiesta non esiste o non è accessibile.
          </p>
          <Button onClick={() => navigate("/tecnico")}>
            Torna alla lista
          </Button>
        </div>
      </div>
    );
  }
  
  const status = statusConfig[machine.status] || statusConfig.attiva;

  // Prepare counter chart data
  const counterChartData = counters.data?.map(r => ({
    date: r.reading_at ? format(new Date(r.reading_at), "dd/MM", { locale: it }) : "",
    bw: r.counter_bw,
    color: r.counter_color || 0,
  })) || [];
  
  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background border-b">
        <div className="flex items-center gap-3 p-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="font-semibold truncate">
              {machine.brand} {machine.model}
            </h1>
            <p className="text-sm text-muted-foreground">
              S/N: {machine.serial_number}
            </p>
          </div>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
      </header>
      
      <div className="p-4 space-y-4">
        {/* Machine Info Card */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Wrench className="h-4 w-4" />
              Informazioni Macchina
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground">Marca</p>
                <p className="font-medium">{machine.brand}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Modello</p>
                <p className="font-medium">{machine.model}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Categoria</p>
                <p className="font-medium capitalize">{machine.category?.replace(/_/g, " ")}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Tipo</p>
                <p className="font-medium capitalize">{machine.machine_type}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        {/* Client Info Card */}
        {machine.client && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">{machine.client.company_name}</p>
              
              {machine.installation_address && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <p className="text-muted-foreground">
                    {machine.installation_address}
                    {machine.installation_city && `, ${machine.installation_city}`}
                    {machine.installation_province && ` (${machine.installation_province})`}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Active Contract */}
        {contract.data && (
          <Card className="border-green-200 dark:border-green-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-green-600" />
                Contratto Attivo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">{contract.data.contract_number}</span>
                <Badge variant="default" className="bg-green-600">{contract.data.status}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-muted-foreground">Tipo</p>
                  <p className="font-medium capitalize">{contract.data.contract_type?.replace(/_/g, " ")}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Canone</p>
                  <p className="font-medium">€{contract.data.monthly_fee?.toFixed(2) || "N/A"}/mese</p>
                </div>
                {contract.data.end_date && (
                  <div>
                    <p className="text-muted-foreground">Scadenza</p>
                    <p className="font-medium">{format(new Date(contract.data.end_date), "dd/MM/yyyy")}</p>
                  </div>
                )}
                {(contract.data.included_copies_bw || contract.data.included_copies_color) && (
                  <div>
                    <p className="text-muted-foreground">Copie incluse</p>
                    <p className="font-medium">
                      {contract.data.included_copies_bw || 0} BN
                      {contract.data.included_copies_color ? ` / ${contract.data.included_copies_color} COL` : ""}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
        
        {/* Counters with Chart */}
        {(machine.current_counter_bw > 0 || machine.current_counter_color > 0) && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Contatori
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                <div>
                  <p className="text-muted-foreground">B/N</p>
                  <p className="font-medium text-lg">{machine.current_counter_bw.toLocaleString()}</p>
                </div>
                {machine.has_color_counter && (
                  <div>
                    <p className="text-muted-foreground">Colore</p>
                    <p className="font-medium text-lg">{machine.current_counter_color.toLocaleString()}</p>
                  </div>
                )}
              </div>
              {machine.last_reading_date && (
                <p className="text-xs text-muted-foreground mb-3">
                  Ultima lettura: {format(new Date(machine.last_reading_date), "d MMM yyyy", { locale: it })}
                </p>
              )}
              
              {/* Counter trend chart */}
              {counterChartData.length >= 2 && (
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={counterChartData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="bw" name="B/N" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                      {machine.has_color_counter && (
                        <Line type="monotone" dataKey="color" name="Colore" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* MPS Monitor Data */}
        {(mpsLoading || mpsData) && (
          <Card className="border-primary/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                MPS Monitor
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {mpsLoading ? (
                <div className="flex items-center justify-center gap-2 py-4">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Caricamento dati MPS...</span>
                </div>
              ) : mpsData ? (
                <>
                  {/* Toner Levels */}
                  <div>
                    <p className="text-sm font-medium flex items-center gap-1.5 mb-2">
                      <Droplets className="h-3.5 w-3.5" />
                      Stato Toner
                    </p>
                    <div className="space-y-2">
                      {mpsData.toner_black != null && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs w-8 font-mono">BK</span>
                          <Progress value={mpsData.toner_black} className="flex-1 h-2.5" />
                          <span className={`text-xs font-medium w-10 text-right ${mpsData.toner_black <= 10 ? 'text-destructive' : mpsData.toner_black <= 25 ? 'text-amber-600' : 'text-foreground'}`}>
                            {mpsData.toner_black}%
                          </span>
                        </div>
                      )}
                      {mpsData.toner_cyan != null && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs w-8 font-mono text-cyan-600">C</span>
                          <Progress value={mpsData.toner_cyan} className="flex-1 h-2.5" />
                          <span className={`text-xs font-medium w-10 text-right ${mpsData.toner_cyan <= 10 ? 'text-destructive' : mpsData.toner_cyan <= 25 ? 'text-amber-600' : 'text-foreground'}`}>
                            {mpsData.toner_cyan}%
                          </span>
                        </div>
                      )}
                      {mpsData.toner_magenta != null && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs w-8 font-mono text-pink-600">M</span>
                          <Progress value={mpsData.toner_magenta} className="flex-1 h-2.5" />
                          <span className={`text-xs font-medium w-10 text-right ${mpsData.toner_magenta <= 10 ? 'text-destructive' : mpsData.toner_magenta <= 25 ? 'text-amber-600' : 'text-foreground'}`}>
                            {mpsData.toner_magenta}%
                          </span>
                        </div>
                      )}
                      {mpsData.toner_yellow != null && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs w-8 font-mono text-yellow-600">Y</span>
                          <Progress value={mpsData.toner_yellow} className="flex-1 h-2.5" />
                          <span className={`text-xs font-medium w-10 text-right ${mpsData.toner_yellow <= 10 ? 'text-destructive' : mpsData.toner_yellow <= 25 ? 'text-amber-600' : 'text-foreground'}`}>
                            {mpsData.toner_yellow}%
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Last MPS Update */}
                  {mpsData.last_update && (
                    <div className="flex items-center justify-between text-sm border-t pt-3">
                      <span className="text-muted-foreground">Ultima lettura MPS</span>
                      <span className="font-medium">
                        {format(new Date(mpsData.last_update), "d MMM yyyy, HH:mm", { locale: it })}
                      </span>
                    </div>
                  )}

                  {/* Counters from MPS */}
                  {(mpsData.counter_mono != null || mpsData.counter_color != null) && (
                    <div className="flex items-center gap-4 text-sm border-t pt-3">
                      {mpsData.counter_mono != null && (
                        <div>
                          <span className="text-muted-foreground">Cont. B/N: </span>
                          <span className="font-mono font-medium">{mpsData.counter_mono.toLocaleString()}</span>
                        </div>
                      )}
                      {mpsData.counter_color != null && mpsData.counter_color > 0 && (
                        <div>
                          <span className="text-muted-foreground">Cont. Colore: </span>
                          <span className="font-mono font-medium">{mpsData.counter_color.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Panel Messages & Errors */}
                  {(mpsData.panel_message || mpsData.last_error_message || mpsData.device_status_description) && (
                    <div className="border-t pt-3 space-y-2">
                      <p className="text-sm font-medium flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5" />
                        Messaggi Pannello
                      </p>
                      {mpsData.panel_message && (
                        <div className="p-2 rounded bg-muted text-xs font-mono">
                          {translateMPSMessage(mpsData.panel_message)}
                        </div>
                      )}
                      {mpsData.device_status_description && mpsData.device_status_description !== mpsData.panel_message && (
                        <div className="p-2 rounded bg-muted text-xs">
                          <span className="text-muted-foreground">Stato: </span>{translateMPSMessage(mpsData.device_status_description)}
                        </div>
                      )}
                      {mpsData.last_error_message && (
                        <div className="p-2 rounded bg-destructive/10 text-xs text-destructive">
                          <AlertTriangle className="h-3 w-3 inline mr-1" />
                          {translateMPSMessage(mpsData.last_error_message)}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Alerts */}
                  {mpsData.alerts_data && Array.isArray(mpsData.alerts_data) && mpsData.alerts_data.length > 0 && (
                    <div className="border-t pt-3 space-y-1">
                      <p className="text-xs font-medium text-destructive flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Alert attivi ({mpsData.alerts_data.length})
                      </p>
                      {mpsData.alerts_data.slice(0, 3).map((alert: any, i: number) => (
                        <div key={i} className="text-xs p-1.5 rounded bg-destructive/5 text-destructive">
                          {translateMPSMessage(alert.description || alert.message) || JSON.stringify(alert)}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : null}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4" />
              Consumabili e Ricambi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TecnicoMachineConsumables machineId={id!} />
          </CardContent>
        </Card>
        
        {/* Recent Tickets */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Ultimi Interventi ({tickets.data?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {tickets.data && tickets.data.length > 0 ? (
              tickets.data.map(ticket => {
                const ts = ticketStatusConfig[ticket.status] || ticketStatusConfig.aperto;
                return (
                  <div 
                    key={ticket.id}
                    className="p-3 rounded-lg border bg-muted/50 cursor-pointer hover:bg-muted"
                    onClick={() => navigate(`/tecnico/ticket/${ticket.id}`)}
                  >
                    <p className="font-medium text-sm line-clamp-1">{ticket.subject}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant={ts.variant} className="text-xs">
                        {ts.label}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {ticket.priority}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(ticket.created_at), "d MMM", { locale: it })}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nessun intervento precedente
              </p>
            )}
          </CardContent>
        </Card>
        
        {/* Notes */}
        {machine.notes && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Note</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {machine.notes}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
      
      {/* Fixed Create Ticket Button */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t">
        <Button 
          onClick={handleCreateTicket}
          className="w-full gap-2"
          size="lg"
        >
          <Plus className="h-5 w-5" />
          Crea Nuovo Ticket per questa Macchina
        </Button>
      </div>
    </div>
  );
}