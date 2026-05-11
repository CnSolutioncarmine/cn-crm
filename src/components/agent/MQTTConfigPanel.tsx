import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Wifi, Save, TestTube, Loader2, AlertTriangle, Info, CheckCircle2, XCircle } from "lucide-react";

interface MQTTConfigProps {
  agent: any;
}

export default function MQTTConfigPanel({ agent }: MQTTConfigProps) {
  const queryClient = useQueryClient();
  const config = agent?.config || {};
  const mqttConfig = config.mqtt || {};

  const [brokerUrl, setBrokerUrl] = useState(mqttConfig.broker_url || "");
  const [brokerPort, setBrokerPort] = useState(mqttConfig.broker_port || "8883");
  const [username, setUsername] = useState(mqttConfig.username || "");
  const [password, setPassword] = useState(mqttConfig.password || "");
  const [useTls, setUseTls] = useState(mqttConfig.use_tls !== false);
  const [enabled, setEnabled] = useState(mqttConfig.enabled !== false);
  const [qos, setQos] = useState(String(mqttConfig.qos ?? 1));
  const [keepAlive, setKeepAlive] = useState(String(mqttConfig.keep_alive_seconds ?? 60));
  const [testResult, setTestResult] = useState<null | { success: boolean; message: string }>(null);

  const saveConfig = useMutation({
    mutationFn: async () => {
      const newConfig = {
        ...config,
        mqtt: {
          broker_url: brokerUrl,
          broker_port: parseInt(brokerPort),
          username,
          password,
          use_tls: useTls,
          enabled,
          qos: parseInt(qos),
          keep_alive_seconds: parseInt(keepAlive),
        },
      };

      const { error } = await supabase
        .from("agent_instances")
        .update({ config: newConfig } as any)
        .eq("id", agent.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agent-instances"] });
      toast.success("Configurazione MQTT salvata");
    },
    onError: (err: any) => {
      toast.error("Errore: " + err.message);
    },
  });

  const testConnection = useMutation({
    mutationFn: async () => {
      setTestResult(null);

      if (!brokerUrl) {
        throw new Error("Inserisci l'URL del broker per testare la connessione");
      }

      // Call the agent's test endpoint via edge function
      const { data, error } = await supabase.functions.invoke("agent-mqtt-test", {
        body: {
          agent_id: agent.id,
          broker_url: brokerUrl,
          broker_port: parseInt(brokerPort),
          username,
          password,
          use_tls: useTls,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (data?.success) {
        setTestResult({
          success: true,
          message: `Connesso in ${data.latency_ms}ms a ${data.url}`,
        });
        toast.success("Connessione MQTT riuscita!");
      } else {
        setTestResult({
          success: false,
          message: data?.error || "Connessione fallita",
        });
        toast.error("Connessione MQTT fallita");
      }
    },
    onError: (err: any) => {
      setTestResult({
        success: false,
        message: err.message,
      });
      toast.error("Test fallito: " + err.message);
    },
  });

  const mqttStatus = agent?.config?.health?.mqtt_connected;
  const mqttMode = agent?.config?.health?.mqtt_mode;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Wifi className="h-5 w-5" />
          Configurazione MQTT
          {mqttStatus === true && (
            <Badge className="bg-green-600 text-white ml-2">
              {mqttMode === "mqtt" ? "Broker MQTT" : "HTTP Fallback"}
            </Badge>
          )}
          {mqttStatus === false && <Badge variant="destructive" className="ml-2">Disconnesso</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-3 rounded-lg border border-blue-500/30 bg-blue-50/50 dark:bg-blue-900/10 text-sm">
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 mt-0.5 text-blue-600" />
            <div>
              <strong>HiveMQ Cloud / Broker Esterno</strong>
              <p className="text-muted-foreground mt-1">
                Configura un broker MQTT esterno (HiveMQ Cloud, Mosquitto, EMQX) per la comunicazione
                push in tempo reale. Senza un broker, l'agent usa il canale HTTP integrato.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <Label htmlFor="mqtt-enabled">MQTT abilitato</Label>
          <Switch id="mqtt-enabled" checked={enabled} onCheckedChange={setEnabled} />
        </div>

        {enabled && (
          <div className="space-y-4 pl-1">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label>Broker URL</Label>
                <Input
                  value={brokerUrl}
                  onChange={e => setBrokerUrl(e.target.value)}
                  placeholder="xxxxxxxx.s1.eu.hivemq.cloud"
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Es: xxxxxxxx.s1.eu.hivemq.cloud (HiveMQ Cloud)
                </p>
              </div>
              <div>
                <Label>Porta</Label>
                <Input
                  value={brokerPort}
                  onChange={e => setBrokerPort(e.target.value)}
                  placeholder="8883"
                  type="number"
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  8883 = TLS (consigliato), 1883 = non cifrato
                </p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label>Username</Label>
                <Input
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="cn-agent"
                  className="font-mono text-sm"
                />
              </div>
              <div>
                <Label>Password</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="mqtt-tls">TLS/SSL</Label>
                <Switch id="mqtt-tls" checked={useTls} onCheckedChange={setUseTls} />
              </div>
              <div>
                <Label>QoS</Label>
                <Select value={qos} onValueChange={setQos}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0 — At most once</SelectItem>
                    <SelectItem value="1">1 — At least once</SelectItem>
                    <SelectItem value="2">2 — Exactly once</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Keep Alive (sec)</Label>
                <Input
                  value={keepAlive}
                  onChange={e => setKeepAlive(e.target.value)}
                  type="number"
                  min={10}
                  max={300}
                  className="font-mono text-sm"
                />
              </div>
            </div>

            {testResult && (
              <div className={`p-3 rounded-lg border text-sm ${
                testResult.success
                  ? "border-green-500/30 bg-green-50/50 dark:bg-green-900/10"
                  : "border-red-500/30 bg-red-50/50 dark:bg-red-900/10"
              }`}>
                <div className="flex items-start gap-2">
                  {testResult.success
                    ? <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-600" />
                    : <XCircle className="h-4 w-4 mt-0.5 text-red-600" />
                  }
                  <span>{testResult.message}</span>
                </div>
              </div>
            )}

            {!brokerUrl && (
              <div className="p-3 rounded-lg border border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10 text-sm">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 mt-0.5 text-yellow-600" />
                  <span className="text-muted-foreground">
                    Senza un broker MQTT esterno, l'agent usa il canale HTTP integrato per la
                    sincronizzazione dei dati. Questo è sufficiente per la maggior parte delle installazioni.
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button onClick={() => saveConfig.mutate()} disabled={saveConfig.isPending}>
            {saveConfig.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Salva configurazione
          </Button>
          {enabled && brokerUrl && (
            <Button
              variant="outline"
              onClick={() => testConnection.mutate()}
              disabled={testConnection.isPending}
            >
              {testConnection.isPending
                ? <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                : <TestTube className="h-4 w-4 mr-2" />
              }
              Test connessione
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
