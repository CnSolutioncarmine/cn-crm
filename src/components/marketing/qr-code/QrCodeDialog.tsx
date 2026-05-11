import { useEffect, useRef, useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Link as LinkIcon, FileText, Download, User, Wifi, Mail, Phone, MessageSquare, MapPin, Loader2, Upload,
} from "lucide-react";
import { QrCodePreview } from "./QrCodePreview";
import {
  buildQrPayloadString, useCreateQrCode, useUpdateQrCode, uploadQrCodeFile,
  type QrCode, type QrType, type QrCodeInput,
} from "@/hooks/useQrCodes";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  qr?: QrCode | null;
}

const TYPE_OPTIONS: { value: QrType; label: string; icon: any; desc: string }[] = [
  { value: "link", label: "Link / URL", icon: LinkIcon, desc: "Apri un sito web" },
  { value: "text", label: "Testo", icon: FileText, desc: "Messaggio o testo libero" },
  { value: "file", label: "File", icon: Download, desc: "PDF, immagine, audio…" },
  { value: "vcard", label: "vCard", icon: User, desc: "Biglietto da visita" },
  { value: "wifi", label: "WiFi", icon: Wifi, desc: "Connessione rete" },
  { value: "email", label: "Email", icon: Mail, desc: "Email precompilata" },
  { value: "phone", label: "Telefono", icon: Phone, desc: "Chiamata diretta" },
  { value: "sms", label: "SMS", icon: MessageSquare, desc: "Messaggio SMS" },
  { value: "geo", label: "Geo", icon: MapPin, desc: "Coordinate GPS" },
];

export function QrCodeDialog({ open, onOpenChange, qr }: Props) {
  const editing = !!qr;
  const { currentCompany } = useCompanyContext();
  const create = useCreateQrCode();
  const update = useUpdateQrCode();
  const fileRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<"type" | "content" | "style">("type");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<QrType>("link");
  const [isDynamic, setIsDynamic] = useState(true);
  const [payload, setPayload] = useState<Record<string, any>>({});
  const [style, setStyle] = useState<Record<string, any>>({
    fg: "#000000", bg: "#FFFFFF", ec_level: "M", margin: 4,
  });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (open) {
      if (qr) {
        setName(qr.name);
        setDescription(qr.description || "");
        setType(qr.type);
        setIsDynamic(qr.is_dynamic);
        setPayload(qr.payload || {});
        setStyle({ fg: "#000000", bg: "#FFFFFF", ec_level: "M", margin: 4, ...(qr.style || {}) });
        setStep("content");
      } else {
        setName("");
        setDescription("");
        setType("link");
        setIsDynamic(true);
        setPayload({});
        setStyle({ fg: "#000000", bg: "#FFFFFF", ec_level: "M", margin: 4 });
        setStep("type");
      }
    }
  }, [open, qr]);

  const previewValue = buildQrPayloadString({
    type, payload, is_dynamic: isDynamic, slug: qr?.slug || "preview",
  });

  const handleFileUpload = async (file: File, isLogo = false) => {
    if (!currentCompany) return;
    if (!isLogo && file.size > 5 * 1024 * 1024) {
      toast.error("File troppo grande (max 5MB)");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadQrCodeFile(file, currentCompany.id, isLogo ? "logos" : "files");
      if (isLogo) setStyle({ ...style, logo_url: url });
      else setPayload({ ...payload, url, filename: file.name, mime: file.type });
      toast.success(isLogo ? "Logo caricato" : "File caricato");
    } catch (e: any) {
      toast.error(e.message || "Errore upload");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Inserisci un nome interno");
      return;
    }
    const input: QrCodeInput = {
      name: name.trim(), description: description.trim() || null,
      type, is_dynamic: isDynamic, payload, style,
    };
    try {
      if (editing && qr) await update.mutateAsync({ id: qr.id, ...input } as any);
      else await create.mutateAsync(input);
      onOpenChange(false);
    } catch {}
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Modifica QR Code" : "Nuovo QR Code"}</DialogTitle>
          <DialogDescription>
            {isDynamic ? "QR dinamico (modificabile, con tracciamento)" : "QR statico (fisso, senza tracciamento)"}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={step} onValueChange={(v) => setStep(v as any)} className="w-full">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="type">1. Tipo</TabsTrigger>
            <TabsTrigger value="content">2. Contenuto</TabsTrigger>
            <TabsTrigger value="style">3. Stile & Salva</TabsTrigger>
          </TabsList>

          {/* STEP 1 */}
          <TabsContent value="type" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = type === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => setType(opt.value)}
                    disabled={editing}
                    className={`text-left p-4 rounded-lg border-2 transition-all hover:border-primary/50 disabled:opacity-60 disabled:cursor-not-allowed ${
                      selected ? "border-primary bg-primary/5" : "border-border"
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-2 text-primary" />
                    <div className="font-medium text-sm">{opt.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <Label className="text-sm font-medium">QR dinamico</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Modificabile dopo la stampa, con tracciamento scansioni.
                </p>
              </div>
              <Switch checked={isDynamic} onCheckedChange={setIsDynamic} disabled={editing || type === "wifi"} />
            </div>
            {type === "wifi" && (
              <p className="text-xs text-muted-foreground">⚠️ Il tipo WiFi è disponibile solo come statico.</p>
            )}

            <div className="flex justify-end">
              <Button onClick={() => setStep("content")}>Avanti →</Button>
            </div>
          </TabsContent>

          {/* STEP 2 */}
          <TabsContent value="content" className="space-y-4 pt-4">
            <ContentForm
              type={type}
              payload={payload}
              setPayload={setPayload}
              onUpload={(f) => handleFileUpload(f, false)}
              uploading={uploading}
              fileRef={fileRef}
            />
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep("type")}>← Indietro</Button>
              <Button onClick={() => setStep("style")}>Avanti →</Button>
            </div>
          </TabsContent>

          {/* STEP 3 */}
          <TabsContent value="style" className="pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div>
                  <Label>Nome interno *</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Es. Volantino fiera 2026" />
                </div>
                <div>
                  <Label>Descrizione</Label>
                  <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Colore principale</Label>
                    <Input type="color" value={style.fg} onChange={(e) => setStyle({ ...style, fg: e.target.value })} className="h-10" />
                  </div>
                  <div>
                    <Label>Sfondo</Label>
                    <Input type="color" value={style.bg} onChange={(e) => setStyle({ ...style, bg: e.target.value })} className="h-10" />
                  </div>
                </div>
                <div>
                  <Label>Correzione errori</Label>
                  <Select value={style.ec_level} onValueChange={(v) => setStyle({ ...style, ec_level: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="L">L – Bassa (~7%)</SelectItem>
                      <SelectItem value="M">M – Media (~15%)</SelectItem>
                      <SelectItem value="Q">Q – Quartile (~25%)</SelectItem>
                      <SelectItem value="H">H – Alta (~30%)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Logo centrale</Label>
                  <div className="flex gap-2 items-center">
                    <Button type="button" variant="outline" size="sm" onClick={() => logoRef.current?.click()} disabled={uploading}>
                      <Upload className="w-4 h-4 mr-1" /> Carica logo
                    </Button>
                    {style.logo_url && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => setStyle({ ...style, logo_url: undefined })}>
                        Rimuovi
                      </Button>
                    )}
                    <input ref={logoRef} type="file" accept="image/*" className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], true)} />
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center bg-muted/30 rounded-lg p-4">
                <QrCodePreview value={previewValue} style={style as any} size={220} />
                <Badge variant="secondary" className="mt-3">
                  {isDynamic ? "Dinamico" : "Statico"} · {type}
                </Badge>
                {isDynamic && (
                  <p className="text-[11px] text-muted-foreground mt-2 break-all text-center max-w-[200px]">
                    https://crm.cnsolution.it/q/{qr?.slug || "<slug>"}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter className="mt-6">
              <Button variant="outline" onClick={() => setStep("content")}>← Indietro</Button>
              <Button onClick={handleSave} disabled={create.isPending || update.isPending}>
                {(create.isPending || update.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {editing ? "Salva modifiche" : "Crea QR Code"}
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function ContentForm({
  type, payload, setPayload, onUpload, uploading, fileRef,
}: {
  type: QrType;
  payload: Record<string, any>;
  setPayload: (p: Record<string, any>) => void;
  onUpload: (f: File) => void;
  uploading: boolean;
  fileRef: React.RefObject<HTMLInputElement>;
}) {
  const set = (k: string, v: any) => setPayload({ ...payload, [k]: v });

  switch (type) {
    case "link":
      return (
        <div>
          <Label>URL di destinazione *</Label>
          <Input type="url" placeholder="https://esempio.it" value={payload.url || ""} onChange={(e) => set("url", e.target.value)} />
        </div>
      );
    case "text":
      return (
        <div>
          <Label>Testo / Messaggio *</Label>
          <Textarea rows={5} placeholder="Scrivi il messaggio…" value={payload.text || ""} onChange={(e) => set("text", e.target.value)} />
        </div>
      );
    case "file":
      return (
        <div className="space-y-2">
          <Label>File da scaricare (max 5MB)</Label>
          <div className="flex gap-2 items-center">
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
              Carica file
            </Button>
            {payload.filename && <span className="text-sm text-muted-foreground">{payload.filename}</span>}
            <input ref={fileRef} type="file" className="hidden" onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} />
          </div>
        </div>
      );
    case "email":
      return (
        <div className="space-y-3">
          <div><Label>Email *</Label><Input type="email" value={payload.email || ""} onChange={(e) => set("email", e.target.value)} /></div>
          <div><Label>Oggetto</Label><Input value={payload.subject || ""} onChange={(e) => set("subject", e.target.value)} /></div>
          <div><Label>Messaggio</Label><Textarea rows={3} value={payload.body || ""} onChange={(e) => set("body", e.target.value)} /></div>
        </div>
      );
    case "phone":
      return (
        <div><Label>Numero *</Label><Input type="tel" placeholder="+39…" value={payload.phone || ""} onChange={(e) => set("phone", e.target.value)} /></div>
      );
    case "sms":
      return (
        <div className="space-y-3">
          <div><Label>Numero *</Label><Input type="tel" value={payload.phone || ""} onChange={(e) => set("phone", e.target.value)} /></div>
          <div><Label>Messaggio</Label><Textarea rows={3} value={payload.message || ""} onChange={(e) => set("message", e.target.value)} /></div>
        </div>
      );
    case "wifi":
      return (
        <div className="space-y-3">
          <div><Label>SSID *</Label><Input value={payload.ssid || ""} onChange={(e) => set("ssid", e.target.value)} /></div>
          <div><Label>Password</Label><Input type="text" value={payload.password || ""} onChange={(e) => set("password", e.target.value)} /></div>
          <div>
            <Label>Cifratura</Label>
            <Select value={payload.encryption || "WPA"} onValueChange={(v) => set("encryption", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="WPA">WPA / WPA2 / WPA3</SelectItem>
                <SelectItem value="WEP">WEP</SelectItem>
                <SelectItem value="nopass">Nessuna</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={!!payload.hidden} onCheckedChange={(v) => set("hidden", v)} />
            <Label>Rete nascosta</Label>
          </div>
        </div>
      );
    case "geo":
      return (
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Latitudine *</Label><Input type="number" step="any" value={payload.lat || ""} onChange={(e) => set("lat", parseFloat(e.target.value))} /></div>
          <div><Label>Longitudine *</Label><Input type="number" step="any" value={payload.lng || ""} onChange={(e) => set("lng", parseFloat(e.target.value))} /></div>
        </div>
      );
    case "vcard":
      return (
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Nome</Label><Input value={payload.firstName || ""} onChange={(e) => set("firstName", e.target.value)} /></div>
          <div><Label>Cognome</Label><Input value={payload.lastName || ""} onChange={(e) => set("lastName", e.target.value)} /></div>
          <div><Label>Azienda</Label><Input value={payload.organization || ""} onChange={(e) => set("organization", e.target.value)} /></div>
          <div><Label>Ruolo</Label><Input value={payload.title || ""} onChange={(e) => set("title", e.target.value)} /></div>
          <div><Label>Telefono</Label><Input value={payload.phone || ""} onChange={(e) => set("phone", e.target.value)} /></div>
          <div><Label>Email</Label><Input type="email" value={payload.email || ""} onChange={(e) => set("email", e.target.value)} /></div>
          <div className="col-span-2"><Label>Sito web</Label><Input value={payload.url || ""} onChange={(e) => set("url", e.target.value)} /></div>
          <div className="col-span-2"><Label>Indirizzo</Label><Input value={payload.address || ""} onChange={(e) => set("address", e.target.value)} /></div>
        </div>
      );
    default:
      return null;
  }
}