import { useState } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Printer, 
  MapPin, 
  Clock, 
  Wifi, 
  WifiOff,
  FileText,
  Activity,
  Droplets,
  ExternalLink,
  Copy,
  Check,
  TrendingUp,
  Wrench,
  Zap,
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { format } from "date-fns";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { DeviceCounterHistory } from "./DeviceCounterHistory";
import { DeviceContractsTickets } from "./DeviceContractsTickets";
import { DeviceRemoteActions } from "./DeviceRemoteActions";
import { TonerCoveragePanel } from "@/components/shared/TonerCoveragePanel";

interface FleetDeviceDetailProps {
  device: FleetDevice | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FleetDeviceDetail({ device, open, onOpenChange }: FleetDeviceDetailProps) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  if (!device) return null;

  const tonerColors = [
    { key: 'black', label: 'Nero', level: device.toner_black, color: 'bg-gray-800' },
    { key: 'cyan', label: 'Ciano', level: device.toner_cyan, color: 'bg-cyan-500' },
    { key: 'magenta', label: 'Magenta', level: device.toner_magenta, color: 'bg-pink-500' },
    { key: 'yellow', label: 'Giallo', level: device.toner_yellow, color: 'bg-yellow-400' },
  ];

  const getTonerStatus = (level: number | null) => {
    if (level === null || level === undefined) return { label: 'N/D', variant: 'secondary' as const, className: '' };
    if (level < 10) return { label: 'Critico', variant: 'destructive' as const, className: '' };
    if (level < 20) return { label: 'Basso', variant: 'secondary' as const, className: 'bg-yellow-500/20 text-yellow-700' };
    return { label: 'OK', variant: 'secondary' as const, className: 'bg-green-500/20 text-green-700' };
  };

  const handleCopySerial = () => {
    if (device.serial_number) {
      navigator.clipboard.writeText(device.serial_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenMachine = () => {
    if (device.machine_id) {
      navigate(`/macchine/${device.machine_id}`);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <Printer className="h-5 w-5 text-primary" />
              {device.product_model || 'Dispositivo'}
            </DialogTitle>
            <Badge variant={device.is_offline ? "destructive" : "default"} className={!device.is_offline ? "bg-green-500" : ""}>
              {device.is_offline ? (
                <><WifiOff className="h-3 w-3 mr-1" /> Offline</>
              ) : (
                <><Wifi className="h-3 w-3 mr-1" /> Online</>
              )}
            </Badge>
          </div>
        </DialogHeader>

        <Tabs defaultValue="info" className="mt-4">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="info" className="text-xs">Info</TabsTrigger>
            <TabsTrigger value="toner" className="text-xs">Toner</TabsTrigger>
            <TabsTrigger value="counters" className="text-xs">Contatori</TabsTrigger>
            <TabsTrigger value="history" className="text-xs">Storico</TabsTrigger>
            <TabsTrigger value="contracts" className="text-xs">Contratti</TabsTrigger>
            <TabsTrigger value="actions" className="text-xs">Azioni</TabsTrigger>
          </TabsList>

          <TabsContent value="info" className="space-y-4 mt-4">
            {/* Device Info */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Informazioni Dispositivo</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Seriale</p>
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{device.serial_number || 'N/D'}</p>
                      {device.serial_number && (
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCopySerial}>
                          {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                        </Button>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Marca</p>
                    <p className="font-medium">{device.product_brand || 'N/D'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Modello</p>
                    <p className="font-medium">{device.product_model || 'N/D'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">IP Address</p>
                    <p className="font-medium">{device.ip_address || 'N/D'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Customer Info */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Posizione
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <p className="text-xs text-muted-foreground">Cliente</p>
                  <p className="font-medium">{device.customer_description || device.client_name || 'N/D'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Sede</p>
                  <p className="font-medium">{device.office_description || device.address || 'N/D'}</p>
                </div>
              </CardContent>
            </Card>

            {/* Status */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Activity className="h-4 w-4" />
                  Stato
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Stato Dispositivo</p>
                    <p className="font-medium">{translateMPSMessage(device.device_status) || 'N/D'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Messaggio Pannello</p>
                    <p className="font-medium">{translateMPSMessage(device.panel_message) || 'Nessuno'}</p>
                  </div>
                </div>
                {device.device_status_description && device.device_status_description !== device.device_status && (
                  <div>
                    <p className="text-xs text-muted-foreground">Descrizione Stato</p>
                    <p className="font-medium">{translateMPSMessage(device.device_status_description)}</p>
                  </div>
                )}
                {device.last_error_message && (
                  <div className="p-2 rounded-lg bg-destructive/10 text-sm text-destructive flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0" />
                    <span>{translateMPSMessage(device.last_error_message)}</span>
                  </div>
                )}
                {device.last_update && (
                  <div>
                    <p className="text-xs text-muted-foreground">Ultimo Aggiornamento</p>
                    <p className="font-medium flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {format(new Date(device.last_update), 'dd MMM yyyy HH:mm', { locale: it })}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Actions */}
            {device.machine_id && (
              <Button onClick={handleOpenMachine} className="w-full">
                <ExternalLink className="h-4 w-4 mr-2" />
                Apri Scheda MIF
              </Button>
            )}
          </TabsContent>

          <TabsContent value="toner" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Droplets className="h-4 w-4" />
                  Livelli Toner
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {tonerColors.map((toner) => {
                  const status = getTonerStatus(toner.level);
                  return (
                    <div key={toner.key} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={cn("w-4 h-4 rounded-full", toner.color)} />
                          <span className="font-medium">{toner.label}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {toner.level !== null && toner.level !== undefined ? `${toner.level}%` : 'N/D'}
                          </span>
                          <Badge 
                            variant={status.variant}
                            className={status.className}
                          >
                            {status.label}
                          </Badge>
                        </div>
                      </div>
                      {toner.level !== null && toner.level !== undefined && (
                        <Progress 
                          value={toner.level} 
                          className={cn(
                            "h-2",
                            toner.level < 10 && "[&>div]:bg-red-500",
                            toner.level >= 10 && toner.level < 20 && "[&>div]:bg-yellow-500",
                            toner.level >= 20 && "[&>div]:bg-green-500"
                          )}
                        />
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
            <TonerCoveragePanel mpsDeviceId={device.mps_device_id} serialNumber={device.serial_number} compact />
          </TabsContent>

          <TabsContent value="counters" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Contatori Pagine
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-6">
                  <div className="text-center p-4 rounded-lg bg-muted/50">
                    <p className="text-3xl font-bold">
                      {device.counter_mono?.toLocaleString() ?? 'N/D'}
                    </p>
                    <p className="text-sm text-muted-foreground">Pagine B/N</p>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-muted/50">
                    <p className="text-3xl font-bold">
                      {device.counter_color?.toLocaleString() ?? 'N/D'}
                    </p>
                    <p className="text-sm text-muted-foreground">Pagine Colore</p>
                  </div>
                </div>
                <div className="mt-4 text-center p-4 rounded-lg bg-primary/10">
                  <p className="text-4xl font-bold text-primary">
                    {((device.counter_mono || 0) + (device.counter_color || 0)).toLocaleString()}
                  </p>
                  <p className="text-sm text-muted-foreground">Totale Pagine</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history" className="mt-4">
            <DeviceCounterHistory device={device} />
          </TabsContent>

          <TabsContent value="contracts" className="mt-4">
            <DeviceContractsTickets device={device} />
          </TabsContent>

          <TabsContent value="actions" className="mt-4">
            <DeviceRemoteActions 
              device={device}
              onCreateTicket={() => {
                onOpenChange(false);
                navigate("/ticket");
              }}
              onCreateOrder={() => {
                onOpenChange(false);
              }}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
