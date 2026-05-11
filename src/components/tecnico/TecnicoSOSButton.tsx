import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldAlert, Loader2, Send, Phone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { cn } from "@/lib/utils";
import { checkRateLimit, formatRetryAfter } from "@/lib/clientRateLimit";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";

const CN_SOLUTION_PHONE = "0818901474";

type Severity = "info" | "urgent" | "critical";

const SEVERITY_OPTIONS: { value: Severity; label: string; description: string }[] = [
  { value: "info", label: "Informativo", description: "Domanda o aggiornamento non urgente" },
  { value: "urgent", label: "Urgente", description: "Mi serve aiuto entro pochi minuti" },
  { value: "critical", label: "Critico / SOS", description: "Situazione bloccante o di sicurezza" },
];

interface TecnicoSOSButtonProps {
  className?: string;
}

export function TecnicoSOSButton({ className }: TecnicoSOSButtonProps) {
  const [open, setOpen] = useState(false);
  const [severity, setSeverity] = useState<Severity>("urgent");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { data: employee } = useCurrentEmployee();
  const gps = useTechnicianGPS();

  const handleSend = async () => {
    if (!message.trim()) {
      toast.error("Scrivi cosa serve");
      return;
    }

    // Rate limit: max 3 SOS / 10 minuti per evitare spam involontario
    const rl = checkRateLimit("tecnico-sos", 3, 10 * 60 * 1000);
    if (!rl.allowed) {
      toast.error(`Troppi SOS inviati. Riprova tra ${formatRetryAfter(rl.retryAfterMs)}.`);
      return;
    }

    setSubmitting(true);
    try {
      // 1. Get geo (best effort)
      let coords: { lat: number; lng: number } | null = null;
      try {
        const fix = await gps.requestFreshFix(4000);
        if (fix) coords = { lat: fix.latitude, lng: fix.longitude };
      } catch {
        // ignored — geolocation optional
      }

      // 2. Find responsabili tecnici via user_roles
      const { data: managers, error: mgrError } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "responsabile_tecnico" as any);

      if (mgrError) throw mgrError;

      const managerIds = (managers || []).map((m: any) => m.user_id).filter(Boolean);

      // 3. Send push notification to each manager (best effort — function may exist)
      const senderName = employee
        ? `${employee.first_name ?? ""} ${employee.last_name ?? ""}`.trim()
        : "Tecnico";

      const title =
        severity === "critical"
          ? `🚨 SOS — ${senderName}`
          : severity === "urgent"
            ? `⚠️ Richiesta urgente — ${senderName}`
            : `ℹ️ Messaggio — ${senderName}`;

      if (managerIds.length > 0) {
        try {
          await supabase.functions.invoke("send-push-notification", {
            body: {
              userIds: managerIds,
              title,
              body: message.slice(0, 200),
              tag: `sos-${employee?.id ?? "unknown"}`,
              data: {
                type: "tecnico_sos",
                severity,
                technicianId: employee?.id,
                technicianName: senderName,
                coords,
                timestamp: new Date().toISOString(),
                url: "/responsabile-tecnico",
              },
            },
          });
        } catch (e) {
          console.warn("Push send failed", e);
        }
      }

      // 4. Log evento via telemetria centralizzata
      void logTecnicoEvent({
        event_name: "sos.sent",
        event_category: "sos",
        metadata: {
          severity,
          message: message.slice(0, 500),
          coords,
          recipients: managerIds.length,
        },
      });

      toast.success(
        managerIds.length > 0
          ? `Inviato a ${managerIds.length} responsabile${managerIds.length > 1 ? "i" : ""}`
          : "Inviato (nessun responsabile online configurato)",
      );
      setMessage("");
      setSeverity("urgent");
      setOpen(false);
    } catch (e: any) {
      console.error(e);
      toast.error("Errore invio SOS: " + (e?.message ?? ""));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        size="icon"
        data-tour="sos-button"
        onClick={() => setOpen(true)}
        className={cn(
          "fixed right-3 bottom-20 z-40 h-12 w-12 rounded-full shadow-lg",
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
          "active:scale-95 transition-transform",
          className,
        )}
        aria-label="SOS responsabile"
      >
        <ShieldAlert className="h-6 w-6" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-destructive" />
              Contatta responsabile
            </DialogTitle>
            <DialogDescription>
              Invia un messaggio diretto al responsabile tecnico oppure chiama il centralino CN Solution.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Quick call to CN Solution */}
            <a
              href={`tel:${CN_SOLUTION_PHONE}`}
              onClick={() => {
                void logTecnicoEvent({
                  event_name: "sos.call_cn_solution",
                  event_category: "sos",
                  metadata: { phone: CN_SOLUTION_PHONE },
                });
                setOpen(false);
              }}
              className="flex items-center gap-3 w-full rounded-lg border border-primary/30 bg-primary/5 hover:bg-primary/10 active:scale-[0.98] transition-all p-3"
            >
              <div className="h-10 w-10 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                <Phone className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 text-left">
                <p className="font-semibold text-sm">Chiama CN Solution</p>
                <p className="text-xs text-muted-foreground">{CN_SOLUTION_PHONE} · centralino</p>
              </div>
            </a>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-background px-2 text-muted-foreground">oppure invia un messaggio</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Tipo richiesta</Label>
              <Select value={severity} onValueChange={(v) => setSeverity(v as Severity)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <div className="flex flex-col">
                        <span className="font-medium">{opt.label}</span>
                        <span className="text-xs text-muted-foreground">{opt.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Messaggio</Label>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Descrivi brevemente il problema o la richiesta…"
                rows={4}
                maxLength={500}
                autoFocus
              />
              <p className="text-[10px] text-muted-foreground text-right">{message.length}/500</p>
            </div>
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Annulla
            </Button>
            <Button onClick={handleSend} disabled={submitting || !message.trim()}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Invio…
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Invia
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
