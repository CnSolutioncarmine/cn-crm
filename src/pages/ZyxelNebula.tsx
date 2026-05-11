import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Shield, Wifi, MonitorSpeaker, Router, RefreshCw, Activity, AlertTriangle, Server, Network } from "lucide-react";
import { format, subHours, subDays } from "date-fns";
import { it } from "date-fns/locale";
import {
  useNebulaOrganizations,
  useNebulaSites,
  useNebulaDevices,
  useNebulaFirmwareStatus,
  useNebulaGatewayStatus,
  useNebulaGatewayPorts,
  useNebulaGatewayTraffic,
  useNebulaGatewayLogs,
  useNebulaFirewallNat,
  useNebulaFirewallInterfaces,
  useNebulaSwitchPorts,
  useNebulaReboot,
} from "@/hooks/useZyxelNebula";
import { toast } from "sonner";

const DEVICE_TYPE_ICONS: Record<string, React.ElementType> = {
  GW: Shield,
  AP: Wifi,
  SW: MonitorSpeaker,
};

const DEVICE_TYPE_LABELS: Record<string, string> = {
  GW: "Firewall/Gateway",
  AP: "Access Point",
  SW: "Switch",
};

export default function ZyxelNebula() {
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<any>(null);
  const [logPeriod, setLogPeriod] = useState<'2h' | '1d' | '7d'>('1d');
  const [activeTab, setActiveTab] = useState("overview");

  const { data: orgs, isLoading: orgsLoading } = useNebulaOrganizations();
  const { data: sites } = useNebulaSites(selectedOrgId);
  const { data: devicesBySite } = useNebulaDevices(selectedOrgId);
  const { data: firmware } = useNebulaFirmwareStatus(selectedOrgId);

  const devId = selectedDevice?.devId;
  const devType = selectedDevice?.type;

  const { data: gwStatus } = useNebulaGatewayStatus(
    devType === 'GW' ? selectedSiteId : null,
    devType === 'GW' ? devId : null
  );
  const { data: gwPorts } = useNebulaGatewayPorts(
    devType === 'GW' ? selectedSiteId : null,
    devType === 'GW' ? devId : null
  );
  const { data: gwTraffic } = useNebulaGatewayTraffic(
    devType === 'GW' ? selectedSiteId : null,
    devType === 'GW' ? devId : null,
    logPeriod
  );
  const { data: fwNat } = useNebulaFirewallNat(
    devType === 'GW' ? selectedSiteId : null,
    devType === 'GW' ? devId : null
  );
  const { data: fwInterfaces } = useNebulaFirewallInterfaces(
    devType === 'GW' ? selectedSiteId : null,
    devType === 'GW' ? devId : null
  );
  const { data: swPorts } = useNebulaSwitchPorts(
    devType === 'SW' ? selectedSiteId : null,
    devType === 'SW' ? devId : null
  );

  const logRange = useMemo(() => {
    const now = Date.now();
    if (logPeriod === '2h') return { start: now - 2 * 60 * 60 * 1000, end: now };
    if (logPeriod === '7d') return { start: now - 7 * 24 * 60 * 60 * 1000, end: now };
    return { start: now - 24 * 60 * 60 * 1000, end: now };
  }, [logPeriod]);

  const { data: gwLogs } = useNebulaGatewayLogs(
    selectedSiteId,
    logRange.start,
    logRange.end
  );

  const rebootMut = useNebulaReboot();

  // Flatten devices
  const allDevices = useMemo(() => {
    if (!devicesBySite) return [];
    return devicesBySite.flatMap((site: any) =>
      (site.devices || []).map((d: any) => ({ ...d, siteId: site.siteId }))
    );
  }, [devicesBySite]);

  // Firmware map
  const firmwareMap = useMemo(() => {
    if (!firmware) return {};
    return Object.fromEntries(firmware.map((f: any) => [f.devId, f]));
  }, [firmware]);

  // Auto-select first org
  if (orgs?.length && !selectedOrgId) {
    setSelectedOrgId(orgs[0].orgId);
  }

  const handleReboot = (dev: any) => {
    if (!confirm(`Riavviare il dispositivo ${dev.name || dev.devId}?`)) return;
    rebootMut.mutate(
      { siteId: dev.siteId, devId: dev.devId },
      {
        onSuccess: () => toast.success("Comando di riavvio inviato"),
        onError: (e) => toast.error("Errore: " + e.message),
      }
    );
  };

  if (orgsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">Connessione a Zyxel Nebula...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">Zyxel Nebula</h1>
            <p className="text-sm text-muted-foreground">Monitoraggio e gestione apparati di rete</p>
          </div>
        </div>
        <div className="flex gap-3">
          {orgs?.length > 1 && (
            <Select value={selectedOrgId || ""} onValueChange={(v) => { setSelectedOrgId(v); setSelectedSiteId(null); setSelectedDevice(null); }}>
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Organizzazione" />
              </SelectTrigger>
              <SelectContent>
                {orgs.map((org: any) => (
                  <SelectItem key={org.orgId} value={org.orgId}>{org.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {sites?.length > 0 && (
            <Select value={selectedSiteId || "all"} onValueChange={(v) => { setSelectedSiteId(v === "all" ? null : v); setSelectedDevice(null); }}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Tutti i siti" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i siti</SelectItem>
                {sites.map((site: any) => (
                  <SelectItem key={site.siteId} value={site.siteId}>
                    {site.name} ({site.deviceCount} disp.)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Server className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{allDevices.length}</p>
                <p className="text-sm text-muted-foreground">Dispositivi totali</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Shield className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{allDevices.filter((d: any) => d.type === 'GW').length}</p>
                <p className="text-sm text-muted-foreground">Firewall/Gateway</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <MonitorSpeaker className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{allDevices.filter((d: any) => d.type === 'SW').length}</p>
                <p className="text-sm text-muted-foreground">Switch</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <Wifi className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{allDevices.filter((d: any) => d.type === 'AP').length}</p>
                <p className="text-sm text-muted-foreground">Access Point</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Dispositivi</TabsTrigger>
          <TabsTrigger value="logs">Log Eventi</TabsTrigger>
          {selectedDevice?.type === 'GW' && <TabsTrigger value="firewall">Firewall</TabsTrigger>}
          {selectedDevice && <TabsTrigger value="detail">Dettaglio</TabsTrigger>}
        </TabsList>

        {/* Device list */}
        <TabsContent value="overview">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Network className="h-5 w-5" />
                Inventario Dispositivi
              </CardTitle>
            </CardHeader>
            <CardContent>
              {allDevices.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">Nessun dispositivo trovato</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead>Modello</TableHead>
                      <TableHead>MAC</TableHead>
                      <TableHead>S/N</TableHead>
                      <TableHead>Firmware</TableHead>
                      <TableHead>Sito</TableHead>
                      <TableHead>Azioni</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allDevices
                      .filter((d: any) => !selectedSiteId || d.siteId === selectedSiteId)
                      .map((dev: any) => {
                        const Icon = DEVICE_TYPE_ICONS[dev.type] || Router;
                        const fw = firmwareMap[dev.devId];
                        const siteName = sites?.find((s: any) => s.siteId === dev.siteId)?.name || dev.siteId;
                        const needsUpdate = fw && fw.status === 'UPGRADABLE';
                        return (
                          <TableRow
                            key={dev.devId}
                            className={`cursor-pointer ${selectedDevice?.devId === dev.devId ? 'bg-accent' : ''}`}
                            onClick={() => { setSelectedDevice(dev); setSelectedSiteId(dev.siteId); setActiveTab('detail'); }}
                          >
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Icon className="h-4 w-4 text-muted-foreground" />
                                <Badge variant="outline" className="text-xs">{DEVICE_TYPE_LABELS[dev.type] || dev.type}</Badge>
                              </div>
                            </TableCell>
                            <TableCell className="font-medium">{dev.name || '-'}</TableCell>
                            <TableCell>{dev.model || '-'}</TableCell>
                            <TableCell className="font-mono text-xs">{dev.mac || '-'}</TableCell>
                            <TableCell className="font-mono text-xs">{dev.sn || '-'}</TableCell>
                            <TableCell>
                              {fw ? (
                                <div className="flex items-center gap-1">
                                  <span className="text-xs">{fw.currentVersion}</span>
                                  {needsUpdate && (
                                    <Badge variant="destructive" className="text-[10px] px-1">
                                      Aggiornamento
                                    </Badge>
                                  )}
                                </div>
                              ) : '-'}
                            </TableCell>
                            <TableCell className="text-sm">{siteName}</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => { e.stopPropagation(); handleReboot(dev); }}
                                disabled={rebootMut.isPending}
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Event logs */}
        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  Log Eventi Gateway
                </CardTitle>
                <Select value={logPeriod} onValueChange={(v: any) => setLogPeriod(v)}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2h">Ultime 2 ore</SelectItem>
                    <SelectItem value="1d">Ultime 24 ore</SelectItem>
                    <SelectItem value="7d">Ultimi 7 giorni</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {!selectedSiteId ? (
                <p className="text-muted-foreground text-center py-8">Seleziona un sito per visualizzare i log</p>
              ) : !gwLogs?.length ? (
                <p className="text-muted-foreground text-center py-8">Nessun evento nel periodo selezionato</p>
              ) : (
                <div className="max-h-[500px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data/Ora</TableHead>
                        <TableHead>Categoria</TableHead>
                        <TableHead>Messaggio</TableHead>
                        <TableHead>Sorgente</TableHead>
                        <TableHead>Destinazione</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gwLogs.map((log: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs whitespace-nowrap">
                            {format(new Date(log.timestamp), "dd/MM HH:mm:ss", { locale: it })}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{log.category || '-'}</Badge>
                          </TableCell>
                          <TableCell className="text-sm max-w-[300px] truncate">{log.message}</TableCell>
                          <TableCell className="font-mono text-xs">
                            {log.srcIpv4 ? `${log.srcIpv4}:${log.srcPort}` : '-'}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {log.dstIpv4 ? `${log.dstIpv4}:${log.dstPort}` : '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Firewall config */}
        <TabsContent value="firewall">
          {selectedDevice?.type === 'GW' && (
            <div className="space-y-4">
              {/* Interfaces */}
              <Card>
                <CardHeader>
                  <CardTitle>Interfacce di Rete</CardTitle>
                </CardHeader>
                <CardContent>
                  {fwInterfaces ? (
                    <div className="space-y-4">
                      {fwInterfaces.wan?.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold mb-2 text-foreground">WAN</h4>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Interfaccia</TableHead>
                                <TableHead>Tipo</TableHead>
                                <TableHead>IP</TableHead>
                                <TableHead>Subnet</TableHead>
                                <TableHead>Gateway</TableHead>
                                <TableHead>Stato</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {fwInterfaces.wan.map((iface: any, i: number) => (
                                <TableRow key={i}>
                                  <TableCell className="font-mono text-xs">{iface.interface || iface.id}</TableCell>
                                  <TableCell>{iface.ipv4Type}</TableCell>
                                  <TableCell className="font-mono text-xs">{iface.ipv4Address}</TableCell>
                                  <TableCell className="font-mono text-xs">{iface.ipv4Netmask}</TableCell>
                                  <TableCell className="font-mono text-xs">{iface.ipv4Gateway || '-'}</TableCell>
                                  <TableCell>
                                    <Badge variant={iface.enabled ? "default" : "secondary"}>
                                      {iface.enabled ? "Attiva" : "Disattiva"}
                                    </Badge>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                      {fwInterfaces.lan?.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold mb-2 text-foreground">LAN</h4>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Interfaccia</TableHead>
                                <TableHead>Tipo</TableHead>
                                <TableHead>IP</TableHead>
                                <TableHead>Subnet</TableHead>
                                <TableHead>Guest Zone</TableHead>
                                <TableHead>Stato</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {fwInterfaces.lan.map((iface: any, i: number) => (
                                <TableRow key={i}>
                                  <TableCell className="font-mono text-xs">{iface.interface || iface.id}</TableCell>
                                  <TableCell>{iface.ipv4Type}</TableCell>
                                  <TableCell className="font-mono text-xs">{iface.ipv4Address}</TableCell>
                                  <TableCell className="font-mono text-xs">{iface.ipv4Netmask}</TableCell>
                                  <TableCell>{iface.guestZone ? "Sì" : "No"}</TableCell>
                                  <TableCell>
                                    <Badge variant={iface.enabled ? "default" : "secondary"}>
                                      {iface.enabled ? "Attiva" : "Disattiva"}
                                    </Badge>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-4">Caricamento...</p>
                  )}
                </CardContent>
              </Card>

              {/* NAT */}
              <Card>
                <CardHeader>
                  <CardTitle>Regole NAT</CardTitle>
                </CardHeader>
                <CardContent>
                  {fwNat ? (
                    <div className="space-y-4">
                      {fwNat.virtualServer?.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold mb-2 text-foreground">Virtual Server (Port Forwarding)</h4>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Stato</TableHead>
                                <TableHead>Descrizione</TableHead>
                                <TableHead>Protocollo</TableHead>
                                <TableHead>IP Pubblico</TableHead>
                                <TableHead>Porte Pubbliche</TableHead>
                                <TableHead>IP Server</TableHead>
                                <TableHead>Porte Server</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {fwNat.virtualServer.map((rule: any, i: number) => (
                                <TableRow key={i}>
                                  <TableCell>
                                    <Badge variant={rule.enabled ? "default" : "secondary"}>
                                      {rule.enabled ? "On" : "Off"}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>{rule.description || '-'}</TableCell>
                                  <TableCell>{rule.protocol === 6 ? 'TCP' : rule.protocol === 17 ? 'UDP' : rule.protocol}</TableCell>
                                  <TableCell className="font-mono text-xs">{rule.publicIPv4}</TableCell>
                                  <TableCell className="font-mono text-xs">{rule.publicPorts?.join(', ')}</TableCell>
                                  <TableCell className="font-mono text-xs">{rule.serverIPv4}</TableCell>
                                  <TableCell className="font-mono text-xs">{rule.serverPorts?.join(', ')}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                      {fwNat.oneToOne?.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold mb-2 text-foreground">NAT 1:1</h4>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Stato</TableHead>
                                <TableHead>Nome</TableHead>
                                <TableHead>IP Pubblico</TableHead>
                                <TableHead>IP Privato</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {fwNat.oneToOne.map((rule: any, i: number) => (
                                <TableRow key={i}>
                                  <TableCell>
                                    <Badge variant={rule.enabled ? "default" : "secondary"}>
                                      {rule.enabled ? "On" : "Off"}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>{rule.name}</TableCell>
                                  <TableCell className="font-mono text-xs">{rule.publicIPv4}</TableCell>
                                  <TableCell className="font-mono text-xs">{rule.privateIPv4}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                      {!fwNat.virtualServer?.length && !fwNat.oneToOne?.length && (
                        <p className="text-muted-foreground text-center py-4">Nessuna regola NAT configurata</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-4">Caricamento...</p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* Device detail */}
        <TabsContent value="detail">
          {selectedDevice && (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      {(() => {
                        const Icon = DEVICE_TYPE_ICONS[selectedDevice.type] || Router;
                        return <Icon className="h-5 w-5" />;
                      })()}
                      {selectedDevice.name || selectedDevice.devId}
                    </CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleReboot(selectedDevice)}
                      disabled={rebootMut.isPending}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Riavvia
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Tipo</p>
                      <p className="font-medium">{DEVICE_TYPE_LABELS[selectedDevice.type] || selectedDevice.type}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Modello</p>
                      <p className="font-medium">{selectedDevice.model || '-'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">MAC</p>
                      <p className="font-mono text-sm">{selectedDevice.mac || '-'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Seriale</p>
                      <p className="font-mono text-sm">{selectedDevice.sn || '-'}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Gateway-specific */}
              {selectedDevice.type === 'GW' && gwStatus && (
                <Card>
                  <CardHeader>
                    <CardTitle>Stato Sistema</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-foreground">{gwStatus.cpuUsage}%</p>
                        <p className="text-sm text-muted-foreground">CPU</p>
                        <div className="w-full bg-muted rounded-full h-2 mt-2">
                          <div
                            className={`h-2 rounded-full ${gwStatus.cpuUsage > 80 ? 'bg-destructive' : gwStatus.cpuUsage > 50 ? 'bg-yellow-500' : 'bg-green-500'}`}
                            style={{ width: `${gwStatus.cpuUsage}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="text-3xl font-bold text-foreground">{gwStatus.memUsage}%</p>
                        <p className="text-sm text-muted-foreground">Memoria</p>
                        <div className="w-full bg-muted rounded-full h-2 mt-2">
                          <div
                            className={`h-2 rounded-full ${gwStatus.memUsage > 80 ? 'bg-destructive' : gwStatus.memUsage > 50 ? 'bg-yellow-500' : 'bg-green-500'}`}
                            style={{ width: `${gwStatus.memUsage}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="text-3xl font-bold text-foreground">{gwStatus.sessions}</p>
                        <p className="text-sm text-muted-foreground">Sessioni attive</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Gateway ports */}
              {selectedDevice.type === 'GW' && gwPorts?.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Porte Gateway</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Porta</TableHead>
                          <TableHead>Gruppo</TableHead>
                          <TableHead>Velocità</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {gwPorts.map((p: any, i: number) => (
                          <TableRow key={i}>
                            <TableCell>{p.portNumber}</TableCell>
                            <TableCell>{p.portGroup}</TableCell>
                            <TableCell>
                              <Badge variant={p.linkSpeed && p.linkSpeed !== '0' ? "default" : "secondary"}>
                                {p.linkSpeed || 'Disconnesso'}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {/* Switch ports */}
              {selectedDevice.type === 'SW' && swPorts?.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Porte Switch</CardTitle></CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-8 md:grid-cols-12 gap-2">
                      {swPorts.map((p: any, i: number) => (
                        <div
                          key={i}
                          className={`p-2 rounded text-center text-xs ${p.linkSpeed && p.linkSpeed !== '0'
                            ? 'bg-green-500/10 border border-green-500/30 text-green-700'
                            : 'bg-muted border border-border text-muted-foreground'
                          }`}
                        >
                          <p className="font-bold">{p.portNum}</p>
                          <p className="text-[10px]">{p.linkSpeed || '-'}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Gateway traffic */}
              {selectedDevice.type === 'GW' && gwTraffic?.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Traffico</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Interfaccia</TableHead>
                          <TableHead>TX (Upload)</TableHead>
                          <TableHead>RX (Download)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {gwTraffic.map((t: any, i: number) => (
                          <TableRow key={i}>
                            <TableCell>{t.interface || t.devId}</TableCell>
                            <TableCell>{formatBytes(t.uplinkTxUsage)}</TableCell>
                            <TableCell>{formatBytes(t.uplinkRxUage)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
