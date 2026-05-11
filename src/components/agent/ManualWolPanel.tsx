import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Zap, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  agentInstanceId: string;
}

/**
 * Sprint 4: form WoL manuale tramite agent (broadcast UDP via comando remoto).
 */
export function ManualWolPanel({ agentInstanceId }: Props) {
  const [mac, setMac] = useState("");
  const [target, setTarget] = useState("255.255.255.255");

  const send = useMutation({
    mutationFn: async () => {
      const cleanMac = mac.replace(/[^0-9a-fA-F]/g, "");
      if (cleanMac.length !== 12) throw new Error("MAC address non valido (12 cifre hex)");
      const { error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "wake_on_lan",
          payload: { mac_address: mac, target_ip: target },
        },
      });
      if (error) throw error;
    },
    onSuccess: () => toast.success("Magic packet accodato"),
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Zap className="h-4 w-4" />
          Wake-on-LAN manuale
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">MAC address</Label>
          <Input value={mac} onChange={(e) => setMac(e.target.value)} placeholder="AA:BB:CC:DD:EE:FF" className="text-sm h-9 font-mono" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Target broadcast IP</Label>
          <Input value={target} onChange={(e) => setTarget(e.target.value)} className="text-sm h-9 font-mono" />
        </div>
        <Button onClick={() => send.mutate()} disabled={send.isPending} size="sm" className="w-full">
          {send.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Zap className="h-4 w-4 mr-1" />}
          Invia magic packet
        </Button>
      </CardContent>
    </Card>
  );
}
