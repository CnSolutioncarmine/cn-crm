import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Camera, Upload, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface Props {
  clientName: string;
}

export function InstallationPhotoUpload({ clientName }: Props) {
  const queryClient = useQueryClient();
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const { data: pending = [] } = useQuery({
    queryKey: ["pending-photo-deliveries", clientName],
    queryFn: async () => {
      const { data } = await supabase
        .from("agent_supply_deliveries")
        .select("id, supply_name, supply_type, serial_number, device_model, created_at, installation_photo_url")
        .eq("client_name", clientName)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(20);
      return data || [];
    },
    enabled: !!clientName,
  });

  const uploadPhoto = async (deliveryId: string, file: File) => {
    setUploadingId(deliveryId);
    try {
      const ext = file.name.split(".").pop();
      const path = `${clientName}/${deliveryId}-${Date.now()}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from("installation-photos")
        .upload(path, file, { upsert: true });
      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage.from("installation-photos").getPublicUrl(path);

      const { error: updErr } = await supabase
        .from("agent_supply_deliveries")
        .update({ installation_photo_url: urlData.publicUrl } as any)
        .eq("id", deliveryId);
      if (updErr) throw updErr;

      toast.success("Foto caricata!");
      queryClient.invalidateQueries({ queryKey: ["pending-photo-deliveries"] });
    } catch (err: any) {
      toast.error(`Errore upload: ${err.message}`);
    } finally {
      setUploadingId(null);
    }
  };

  if (pending.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Camera className="h-5 w-5" /> Conferma installazione con foto
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {pending.map((d: any) => (
          <div key={d.id} className="flex items-center gap-3 p-3 border rounded-lg">
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm">{d.supply_name || d.supply_type}</div>
              <div className="text-xs text-muted-foreground truncate">
                {d.device_model} • {d.serial_number} • {format(new Date(d.created_at), "dd/MM/yyyy")}
              </div>
            </div>
            {d.installation_photo_url ? (
              <Badge className="bg-success text-success-foreground">
                <CheckCircle2 className="h-3 w-3 mr-1" /> Caricata
              </Badge>
            ) : (
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  disabled={uploadingId === d.id}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadPhoto(d.id, f);
                  }}
                />
                <Button size="sm" variant="outline" asChild disabled={uploadingId === d.id}>
                  <span>
                    <Upload className="h-3 w-3 mr-1" />
                    {uploadingId === d.id ? "Caricamento..." : "Carica foto"}
                  </span>
                </Button>
              </label>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// Default export: page wrapper for /cliente/consegne/foto route
export default function InstallationPhotoUploadPage() {
  const [clientName, setClientName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        window.location.href = "/cliente/auth";
        return;
      }
      const { data: cu } = await supabase
        .from("customer_users")
        .select("client_id, clients:client_id(name)")
        .eq("user_id", user.id)
        .maybeSingle();
      const name = (cu as any)?.clients?.name || null;
      setClientName(name);
      setLoading(false);
    })();
  }, []);

  if (loading) return <div className="p-6 text-muted-foreground">Caricamento...</div>;
  if (!clientName) return <div className="p-6 text-destructive">Cliente non trovato</div>;

  return (
    <div className="container max-w-2xl mx-auto p-4 space-y-4">
      <h1 className="text-2xl font-bold">Conferma installazione consumabili</h1>
      <p className="text-sm text-muted-foreground">
        Carica una foto del consumabile installato per confermare la consegna.
      </p>
      <InstallationPhotoUpload clientName={clientName} />
    </div>
  );
}
