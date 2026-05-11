import { useState, useEffect, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, PenTool, Eraser, AlertTriangle, WifiOff } from "lucide-react";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useLogSignatureActivity } from "@/hooks/useSignatureActivityLog";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { hasExtras } from "@/hooks/useReportSignature";
import { addItem, getItemsByIndex } from "@/utils/indexedDB";
import type { OfflineSignature } from "@/utils/indexedDB";
import { buildSignatureGeoMetadata } from "@/lib/signatureForensics";

const ROLES = [
  "IT",
  "Amministrazione",
  "Acquisti",
  "Reception",
  "Magazzino",
  "Collaboratore",
  "Altro",
];

const ATTESTATION_TEXT =
  "Il sottoscritto, in qualità di personale presente presso la sede del Cliente, dichiara di aver preso visione del presente rapportino e attesta l'avvenuta esecuzione dell'intervento alle condizioni tecniche indicate.";

interface ClientContact {
  label: string;
  name: string;
  role: string;
  email?: string;
}

interface TecnicoGraphicSignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  ticketNumber: string;
  clientId?: string;
  onSignatureComplete: (hasExtras: boolean) => void;
}

export function TecnicoGraphicSignatureDialog({
  open,
  onOpenChange,
  ticketId,
  ticketNumber,
  clientId,
  onSignatureComplete,
}: TecnicoGraphicSignatureDialogProps) {
  const { currentCompany } = useCompanyContext();
  const logActivity = useLogSignatureActivity();
  const isOnline = useNetworkStatus();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [signerName, setSignerName] = useState("");
  const [signerRole, setSignerRole] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [attestationAccepted, setAttestationAccepted] = useState(false);
  const [ticketHasExtras, setTicketHasExtras] = useState(false);
  const [clientContacts, setClientContacts] = useState<ClientContact[]>([]);
  const [selectedContactIdx, setSelectedContactIdx] = useState<string>("new");
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);

  // Check pending offline signatures
  useEffect(() => {
    if (!open) return;
    const checkPending = async () => {
      try {
        const pending = await getItemsByIndex<OfflineSignature>("signatures", "synced", 0);
        setPendingOfflineCount(pending.filter(s => (s as any).metadata?.signatureMethod === "graphic").length);
      } catch {}
    };
    checkPending();
  }, [open]);

  // Fetch client contacts (graceful offline)
  useEffect(() => {
    if (!open || !clientId) return;
    if (!navigator.onLine) return; // Skip fetch when offline
    const fetchContacts = async () => {
      try {
        // Fetch legacy client fields
        const { data: client } = await supabase
          .from("clients")
          .select(
            "tech_contact_name, tech_contact_email, admin_contact_name, admin_contact_email, decision_maker_name, decision_maker_email, economic_referent_name, economic_referent_email"
          )
          .eq("id", clientId)
          .single();

        // Fetch client_contacts table
        const { data: dbContacts } = await supabase
          .from("client_contacts" as any)
          .select("first_name, last_name, role, email")
          .eq("client_id", clientId)
          .order("is_primary", { ascending: false })
          .order("first_name", { ascending: true });

        const contacts: ClientContact[] = [];

        // Add contacts from client_contacts table first
        if (dbContacts && dbContacts.length > 0) {
          for (const c of dbContacts as any[]) {
            const fullName = `${c.first_name} ${c.last_name}`.trim();
            const roleLabel = c.role ? ` (${c.role})` : "";
            contacts.push({
              label: `${fullName}${roleLabel}`,
              name: fullName,
              role: c.role || "Altro",
              email: c.email || undefined,
            });
          }
        }

        // Add legacy fields if not already present
        if (client) {
          const existingNames = new Set(contacts.map(c => c.name.toLowerCase()));
          if (client.tech_contact_name && !existingNames.has(client.tech_contact_name.toLowerCase())) {
            contacts.push({ label: `${client.tech_contact_name} (Tecnico)`, name: client.tech_contact_name, role: "IT", email: client.tech_contact_email || undefined });
          }
          if (client.admin_contact_name && !existingNames.has(client.admin_contact_name.toLowerCase())) {
            contacts.push({ label: `${client.admin_contact_name} (Amm.)`, name: client.admin_contact_name, role: "Amministrazione", email: client.admin_contact_email || undefined });
          }
          if (client.decision_maker_name && !existingNames.has(client.decision_maker_name.toLowerCase())) {
            contacts.push({ label: `${client.decision_maker_name} (Decision Maker)`, name: client.decision_maker_name, role: "Amministrazione", email: client.decision_maker_email || undefined });
          }
          if (client.economic_referent_name && !existingNames.has(client.economic_referent_name.toLowerCase())) {
            contacts.push({ label: `${client.economic_referent_name} (Ref. Economico)`, name: client.economic_referent_name, role: "Amministrazione", email: client.economic_referent_email || undefined });
          }
        }

        setClientContacts(contacts);
      } catch (e) {
        console.warn("Could not fetch contacts (offline?):", e);
      }
    };
    fetchContacts();
  }, [open, clientId]);

  // Check for extras (graceful offline)
  useEffect(() => {
    if (!open || !ticketId) return;
    if (!navigator.onLine) return; // Skip when offline, extras will be checked on sync
    const check = async () => {
      try {
        const { data: ticket } = await supabase.from("tickets").select("billable, contract_id, call_fee, travel_cost, total_cost").eq("id", ticketId).single();
        const { data: materials } = await supabase.from("ticket_materials").select("is_extra").eq("ticket_id", ticketId);
        if (ticket) setTicketHasExtras(hasExtras(ticket, (materials || []) as any));
      } catch (e) {
        console.warn("Could not check extras (offline?):", e);
      }
    };
    check();
  }, [open, ticketId]);

  // Init canvas
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const rect = canvas.parentElement?.getBoundingClientRect();
      if (rect) {
        canvas.width = rect.width;
        canvas.height = 200;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    }, 100);
    return () => clearTimeout(timer);
  }, [open]);

  const getCoords = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
  };

  const startDraw = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  }, []);

  const draw = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasDrawn(true);
  }, [isDrawing]);

  const endDraw = useCallback(() => setIsDrawing(false), []);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleContactSelect = (value: string) => {
    setSelectedContactIdx(value);
    if (value === "new") { setSignerName(""); setSignerRole(""); setSignerEmail(""); return; }
    const contact = clientContacts[parseInt(value, 10)];
    if (!contact) return;
    setSignerName(contact.name);
    setSignerRole(contact.role);
    setSignerEmail(contact.email || "");
  };

  const handleReset = () => {
    setSignerName(""); setSignerRole(""); setSignerEmail(""); setAttestationAccepted(false);
    setHasDrawn(false); setSelectedContactIdx("new"); setIsSubmitting(false);
  };

  const handleSubmit = async () => {
    if (!currentCompany?.id || !canvasRef.current) return;
    setIsSubmitting(true);

    try {
      const canvas = canvasRef.current;
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas to blob failed"))), "image/png")
      );

      // Forensic metadata: SHA-256 hash of signature image + geolocation + UTC timestamp
      const forensics = await buildSignatureGeoMetadata(blob);

      // Collect device info
      let ipAddress = "";
      try { const res = await fetch("https://api.ipify.org?format=json"); ipAddress = (await res.json()).ip; } catch {}

      const deviceInfo = {
        screenWidth: window.screen.width,
        screenHeight: window.screen.height,
        platform: navigator.platform,
        userAgent: navigator.userAgent,
        signatureHash: forensics.signatureHash,
        geolocation: forensics.geolocation,
        capturedAtUtc: forensics.capturedAtUtc,
      };

      const isOffline = !navigator.onLine;
      const now = new Date().toISOString();

      if (isOffline) {
        // Save to IndexedDB for later sync
        const base64 = canvas.toDataURL("image/png");
        await addItem("signatures", {
          id: crypto.randomUUID(),
          ticketId,
          signatureData: base64,
          signerName,
          signerRole,
          createdAt: now,
          synced: 0,
          metadata: { signerEmail, deviceInfo, ipAddress, attestationAccepted, signatureMethod: "graphic", ticketNumber, forensics },
        });
        toast.success("Firma salvata offline. Verrà sincronizzata al ritorno online.");
        handleReset();
        onSignatureComplete(ticketHasExtras);
        return;
      }

      // Upload signature image
      const filePath = `${currentCompany.id}/${ticketId}/${crypto.randomUUID()}.png`;
      const { error: uploadError } = await supabase.storage.from("graphic-signatures").upload(filePath, blob, { contentType: "image/png" });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from("graphic-signatures").getPublicUrl(filePath);
      const signatureImageUrl = urlData?.publicUrl || "";

      // Create signature record
      const { data: sigRecord, error: sigError } = await supabase
        .from("ticket_report_signatures" as any)
        .insert({
          ticket_id: ticketId,
          company_id: currentCompany.id,
          signature_type: "presa_visione",
          signer_name: signerName,
          signer_role: signerRole,
          signer_contact: signerEmail,
          signature_method: "graphic",
          signature_image_url: signatureImageUrl,
          device_info: deviceInfo,
          ip_address: ipAddress,
          user_agent: navigator.userAgent,
          attestation_text: ATTESTATION_TEXT,
          attestation_accepted: attestationAccepted,
          status: "verified",
          otp_verified_at: now,
          collected_offline: false,
        } as any)
        .select("id")
        .single();

      if (sigError) throw sigError;

      // Log audit trail
      await logActivity.mutateAsync({
        signatureId: (sigRecord as any).id,
        action: "signed_graphic",
        method: "graphic",
        metadata: {
          signerName,
          signerRole,
          ticketNumber,
          deviceInfo,
          ipAddress,
          signatureHash: forensics.signatureHash,
          geolocation: forensics.geolocation,
          capturedAtUtc: forensics.capturedAtUtc,
          ...(forensics.geoError ? { geoError: forensics.geoError } : {}),
        },
      });

      // Update ticket status if extras
      if (ticketHasExtras) {
        await supabase.from("tickets").update({ status: "in_attesa_approvazione_extra" } as any).eq("id", ticketId);
      }

      toast.success("Firma cliente completata!");
      handleReset();
      onSignatureComplete(ticketHasExtras);
    } catch (error) {
      console.error("Error saving graphic signature:", error);
      toast.error("Errore nel salvataggio della firma");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid = signerName.trim() && signerRole && attestationAccepted && hasDrawn;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleReset(); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PenTool className="h-5 w-5 text-primary" />
            Firma Cliente Rapportino
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2 flex-wrap">
            Presa visione intervento — {ticketNumber}
            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full">
                <WifiOff className="h-3 w-3" /> Offline
              </span>
            )}
            {pendingOfflineCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                {pendingOfflineCount} firma/e in attesa di sync
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Contact selector */}
          {clientContacts.length > 0 && (
            <div className="space-y-2">
              <Label>Seleziona contatto</Label>
              <Select value={selectedContactIdx} onValueChange={handleContactSelect}>
                <SelectTrigger><SelectValue placeholder="Scegli un contatto" /></SelectTrigger>
                <SelectContent>
                  {clientContacts.map((c, i) => (
                    <SelectItem key={i} value={String(i)}>{c.label}</SelectItem>
                  ))}
                  <SelectItem value="new">+ Nuovo contatto</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Signer Name */}
          <div className="space-y-2">
            <Label>Nome e Cognome *</Label>
            <Input value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Mario Rossi" />
          </div>

          {/* Role */}
          <div className="space-y-2">
            <Label>Ruolo *</Label>
            <Input
              value={signerRole}
              onChange={(e) => setSignerRole(e.target.value)}
              placeholder="es. IT, Amministrazione, Responsabile"
              list="role-suggestions"
            />
            <datalist id="role-suggestions">
              {ROLES.map((r) => (<option key={r} value={r} />))}
            </datalist>
          </div>

          {/* Email (optional) */}
          <div className="space-y-2">
            <Label>Email contatto</Label>
            <Input value={signerEmail} onChange={(e) => setSignerEmail(e.target.value)} placeholder="email@esempio.it" type="email" />
          </div>

          {/* Attestation */}
          <Card className="bg-muted/50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="attestation-graphic"
                  checked={attestationAccepted}
                  onCheckedChange={(c) => setAttestationAccepted(!!c)}
                  className="mt-1"
                />
                <label htmlFor="attestation-graphic" className="text-xs leading-relaxed cursor-pointer">
                  Sono presente in sede e prendo visione/attesto l'avvenuto intervento. {ATTESTATION_TEXT}
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Canvas signature area */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Firma *</Label>
              <Button variant="ghost" size="sm" onClick={clearCanvas}>
                <Eraser className="h-4 w-4 mr-1" /> Cancella
              </Button>
            </div>
            <div className="border rounded-lg overflow-hidden bg-white touch-none">
              <canvas
                ref={canvasRef}
                className="w-full cursor-crosshair"
                style={{ height: 200 }}
                onMouseDown={startDraw}
                onMouseMove={draw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={draw}
                onTouchEnd={endDraw}
              />
            </div>
            {!hasDrawn && (
              <p className="text-xs text-muted-foreground text-center">Firma nell'area sopra con il dito o il mouse</p>
            )}
          </div>

          {/* GDPR notice */}
          <p className="text-[10px] text-muted-foreground leading-relaxed px-1">
            I dati personali forniti (nome, firma grafica, indirizzo IP, dispositivo) saranno trattati ai sensi del Reg. UE 2016/679 (GDPR) esclusivamente per la gestione e conservazione della firma del rapportino di intervento. Titolare del trattamento: {currentCompany?.name || "l'azienda"}.
          </p>

          {ticketHasExtras && (
            <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20">
              <CardContent className="p-3 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-800 dark:text-amber-200">
                  Questo ticket contiene voci extra fuori canone. Dopo questa firma, verrà inviata una richiesta di approvazione economica al referente del cliente.
                </p>
              </CardContent>
            </Card>
          )}

          <Button className="w-full" onClick={handleSubmit} disabled={!isFormValid || isSubmitting}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <PenTool className="h-4 w-4 mr-2" />}
            Conferma Firma
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
