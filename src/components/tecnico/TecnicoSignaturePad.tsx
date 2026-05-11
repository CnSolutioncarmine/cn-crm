import { SignedImage } from "@/components/ui/SignedImage";
import { useRef, useEffect, useState } from "react";
import { Eraser, Check, RotateCcw, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTicketSignatures, useSaveSignature, TicketSignature } from "@/hooks/useTecnicoDocumentation";
import { useTechnicianTicket } from "@/hooks/useTechnicianTickets";
import { useClientContacts } from "@/hooks/useClientContacts";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface TecnicoSignaturePadProps {
  ticketId: string;
  onComplete?: () => void;
}

export function TecnicoSignaturePad({ ticketId, onComplete }: TecnicoSignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [signerRole, setSignerRole] = useState('');
  const [signerEmail, setSignerEmail] = useState('');

  const { data: signatures = [], isLoading } = useTicketSignatures(ticketId);
  const saveSignature = useSaveSignature();

  // Fetch ticket to get client_id, then fetch client contacts
  const { data: ticket } = useTechnicianTicket(ticketId);
  const clientId = ticket?.client?.id;
  const { data: clientContacts = [] } = useClientContacts(clientId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, rect.width, rect.height);
  }, []);

  const getCoordinates = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    
    if ('touches' in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    setHasSignature(true);

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    const rect = canvas.getBoundingClientRect();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, rect.width, rect.height);
    setHasSignature(false);
  };

  const handleSelectContact = (contact: { first_name: string; last_name: string; role?: string | null; email?: string | null }) => {
    setSignerName(`${contact.first_name} ${contact.last_name}`);
    setSignerRole(contact.role || '');
    setSignerEmail(contact.email || '');
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !signerName.trim()) return;

    const dataUrl = canvas.toDataURL('image/png');
    
    await saveSignature.mutateAsync({
      ticketId,
      signatureDataUrl: dataUrl,
      signerName: signerName.trim(),
      signerRole: signerRole.trim() || undefined,
      signerEmail: signerEmail.trim() || undefined,
    });

    clearSignature();
    setSignerName('');
    setSignerRole('');
    setSignerEmail('');
    onComplete?.();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Existing Signatures */}
      {signatures.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Firme Raccolte</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {signatures.map((sig) => (
              <div key={sig.id} className="flex items-center gap-3 p-2 bg-muted/50 rounded-lg">
                <SignedImage
                  src={sig.signature_url}
                  alt={`Firma di ${sig.signer_name}`}
                  className="h-12 w-20 object-contain bg-white rounded border"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{sig.signer_name}</p>
                  {sig.signer_role && (
                    <p className="text-xs text-muted-foreground">{sig.signer_role}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(sig.signed_at), "dd MMM yyyy HH:mm", { locale: it })}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Client Contacts Quick Select */}
      {clientContacts.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" />
              Referenti Cliente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {clientContacts.map((contact) => (
                <Button
                  key={contact.id}
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => handleSelectContact(contact)}
                >
                  {contact.first_name} {contact.last_name}
                  {contact.role && <span className="ml-1 text-muted-foreground">· {contact.role}</span>}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Signature Pad */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Nuova Firma</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3">
            <div>
              <Label htmlFor="signerName">Nome e Cognome *</Label>
              <Input
                id="signerName"
                placeholder="Mario Rossi"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="signerRole">Ruolo</Label>
                <Input
                  id="signerRole"
                  placeholder="Responsabile IT"
                  value={signerRole}
                  onChange={(e) => setSignerRole(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="signerEmail">Email</Label>
                <Input
                  id="signerEmail"
                  type="email"
                  placeholder="email@azienda.it"
                  value={signerEmail}
                  onChange={(e) => setSignerEmail(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Area Firma</Label>
            <div className="border-2 border-dashed border-muted-foreground/30 rounded-lg overflow-hidden bg-white">
              <canvas
                ref={canvasRef}
                className="w-full h-40 touch-none cursor-crosshair"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Disegna la firma con il dito o il mouse
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={clearSignature}
              disabled={!hasSignature}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Cancella
            </Button>
            <Button
              className="flex-1"
              onClick={handleSave}
              disabled={!hasSignature || !signerName.trim() || saveSignature.isPending}
            >
              {saveSignature.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Check className="h-4 w-4 mr-2" />
              )}
              Salva Firma
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
