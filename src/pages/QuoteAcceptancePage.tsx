import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  FileText, 
  Printer, 
  Building2, 
  Euro,
  Calendar as CalendarIcon,
  Loader2,
  AlertTriangle,
  Phone,
  Mail,
} from "lucide-react";

interface QuoteData {
  id: string;
  quote_number: string;
  oggetto: string;
  tipo_intervento: string;
  ore_stimate: number;
  tariffa_oraria: number;
  diritto_chiamata: number;
  manodopera: number;
  imponibile: number;
  iva: number;
  totale: number;
  status: string;
  created_at: string;
  expires_at: string;
  isExpired: boolean;
  customer_name: string | null;
  customer_email: string | null;
  clients?: {
    company_name: string;
    email: string;
    phone: string;
    legal_address: string;
  };
  machines?: {
    brand: string;
    model: string;
    serial_number: string;
    installation_address: string;
  };
}

interface CompanyData {
  name: string;
  logo_url: string | null;
  address: string;
  city: string;
  postal_code: string;
  province: string;
  phone: string;
  email: string;
  vat_number: string;
  bank_name: string;
  bank_iban: string;
}

export default function QuoteAcceptancePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [company, setCompany] = useState<CompanyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Form state
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [preferredDate, setPreferredDate] = useState<Date | undefined>();
  const [preferredTimeSlot, setPreferredTimeSlot] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);

  useEffect(() => {
    loadQuote();
  }, [token]);

  const loadQuote = async () => {
    if (!token) return;
    
    try {
      const { data, error: fetchError } = await supabase.functions.invoke('ai-quote-manager', {
        body: {},
        headers: {},
      });
      
      // Use fetch directly since we need query params
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-quote-manager?action=view&token=${token}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({}),
        }
      );
      
      const result = await response.json();
      
      if (!result.success) {
        setError(result.error || "Preventivo non trovato");
        return;
      }
      
      setQuote(result.quote);
      setCompany(result.company);
      setCustomerName(result.quote.customer_name || result.quote.clients?.company_name || "");
      setCustomerEmail(result.quote.customer_email || result.quote.clients?.email || "");
    } catch (err) {
      console.error("Error loading quote:", err);
      setError("Errore nel caricamento del preventivo");
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!token || !preferredDate) {
      toast.error("Seleziona una data preferita per l'intervento");
      return;
    }
    
    setSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-quote-manager?action=accept`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            token,
            customerName,
            customerEmail,
            customerNotes: notes,
            preferredDate: preferredDate.toISOString(),
            preferredTimeSlot,
          }),
        }
      );
      
      const result = await response.json();
      
      if (result.success) {
        toast.success("Preventivo accettato con successo!");
        setQuote(prev => prev ? { ...prev, status: 'accepted' } : null);
      } else {
        toast.error(result.error || "Errore nell'accettazione");
      }
    } catch (err) {
      console.error("Error accepting quote:", err);
      toast.error("Errore nell'accettazione del preventivo");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!token) return;
    
    setSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-quote-manager?action=reject`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            token,
            reason: rejectReason,
          }),
        }
      );
      
      const result = await response.json();
      
      if (result.success) {
        toast.info("Risposta inviata. Grazie per il feedback.");
        setQuote(prev => prev ? { ...prev, status: 'rejected' } : null);
      } else {
        toast.error(result.error || "Errore nell'invio della risposta");
      }
    } catch (err) {
      console.error("Error rejecting quote:", err);
      toast.error("Errore nell'invio della risposta");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin mx-auto text-primary mb-4" />
          <p className="text-muted-foreground">Caricamento preventivo...</p>
        </div>
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Preventivo non trovato</h2>
            <p className="text-muted-foreground">{error || "Il link potrebbe essere scaduto o non valido."}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isResponded = quote.status === 'accepted' || quote.status === 'rejected';
  const isExpired = quote.isExpired;

  const tipoInterventoLabels: Record<string, string> = {
    remoto: "Assistenza Remota",
    onsite: "Intervento On-Site",
    laboratorio: "Intervento in Laboratorio",
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Company Header */}
        {company && (
          <div className="text-center mb-8">
            {company.logo_url && (
              <img 
                src={company.logo_url} 
                alt={company.name} 
                className="h-16 mx-auto mb-4 object-contain"
              />
            )}
            <h1 className="text-2xl font-bold">{company.name}</h1>
            <p className="text-muted-foreground text-sm">
              {company.address}, {company.postal_code} {company.city} ({company.province})
            </p>
          </div>
        )}

        {/* Status Banner */}
        {isResponded && (
          <Card className={quote.status === 'accepted' ? "border-green-500 bg-green-50" : "border-orange-500 bg-orange-50"}>
            <CardContent className="py-4 flex items-center gap-3">
              {quote.status === 'accepted' ? (
                <>
                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                  <div>
                    <p className="font-semibold text-green-800">Preventivo Accettato</p>
                    <p className="text-sm text-green-700">Sarai contattato per confermare l'appuntamento.</p>
                  </div>
                </>
              ) : (
                <>
                  <XCircle className="h-6 w-6 text-orange-600" />
                  <div>
                    <p className="font-semibold text-orange-800">Preventivo Rifiutato</p>
                    <p className="text-sm text-orange-700">Grazie per la risposta.</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {isExpired && !isResponded && (
          <Card className="border-destructive bg-destructive/10">
            <CardContent className="py-4 flex items-center gap-3">
              <Clock className="h-6 w-6 text-destructive" />
              <div>
                <p className="font-semibold text-destructive">Preventivo Scaduto</p>
                <p className="text-sm text-muted-foreground">Questo preventivo non è più valido. Contattaci per un nuovo preventivo.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quote Card */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  Preventivo {quote.quote_number}
                </CardTitle>
                <CardDescription>
                  Emesso il {format(new Date(quote.created_at), "d MMMM yyyy", { locale: it })}
                </CardDescription>
              </div>
              <Badge variant={quote.status === 'accepted' ? 'default' : quote.status === 'rejected' ? 'destructive' : 'secondary'}>
                {quote.status === 'accepted' ? 'Accettato' : 
                 quote.status === 'rejected' ? 'Rifiutato' : 
                 quote.status === 'viewed' ? 'Visualizzato' : 'In Attesa'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Object */}
            <div className="p-4 bg-muted/50 rounded-lg">
              <p className="text-sm text-muted-foreground mb-1">Oggetto dell'intervento</p>
              <p className="font-semibold text-lg">{quote.oggetto}</p>
            </div>

            {/* Machine Info */}
            {quote.machines && (
              <div className="flex items-start gap-3 p-4 border rounded-lg">
                <Printer className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">{quote.machines.brand} {quote.machines.model}</p>
                  <p className="text-sm text-muted-foreground">S/N: {quote.machines.serial_number}</p>
                  {quote.machines.installation_address && (
                    <p className="text-sm text-muted-foreground">{quote.machines.installation_address}</p>
                  )}
                </div>
              </div>
            )}

            <Separator />

            {/* Cost Breakdown */}
            <div className="space-y-3">
              <h3 className="font-semibold flex items-center gap-2">
                <Euro className="h-4 w-4" />
                Dettaglio Costi
              </h3>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-2 border-b">
                  <span>Tipo Intervento</span>
                  <span className="font-medium">{tipoInterventoLabels[quote.tipo_intervento]}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span>Manodopera ({quote.ore_stimate} ore × €{quote.tariffa_oraria}/h)</span>
                  <span>€{quote.manodopera.toFixed(2)}</span>
                </div>
                {quote.diritto_chiamata > 0 && (
                  <div className="flex justify-between py-2 border-b">
                    <span>Diritto di chiamata</span>
                    <span>€{quote.diritto_chiamata.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 border-b">
                  <span>Imponibile</span>
                  <span>€{quote.imponibile.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span>IVA (22%)</span>
                  <span>€{quote.iva.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-3 bg-primary/10 rounded-lg px-3 text-lg">
                  <span className="font-bold">Totale</span>
                  <span className="font-bold text-primary">€{quote.totale.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <Separator />

            {/* Acceptance Form */}
            {!isResponded && !isExpired && (
              <div className="space-y-6">
                <h3 className="font-semibold flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4" />
                  Conferma i tuoi dati e scegli quando preferisci l'intervento
                </h3>
                
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Nome e Cognome / Referente</Label>
                    <Input 
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Mario Rossi"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input 
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="email@azienda.it"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Data preferita *</Label>
                    <div className="border rounded-lg p-3">
                      <Calendar
                        mode="single"
                        selected={preferredDate}
                        onSelect={setPreferredDate}
                        disabled={(date) => date < new Date() || date.getDay() === 0 || date.getDay() === 6}
                        locale={it}
                        className="mx-auto"
                      />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Fascia oraria preferita</Label>
                      <Select value={preferredTimeSlot} onValueChange={setPreferredTimeSlot}>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona fascia oraria" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mattina-presto">Mattina presto (8:00 - 10:00)</SelectItem>
                          <SelectItem value="mattina">Mattina (10:00 - 12:00)</SelectItem>
                          <SelectItem value="pomeriggio-presto">Primo pomeriggio (14:00 - 16:00)</SelectItem>
                          <SelectItem value="pomeriggio">Pomeriggio (16:00 - 18:00)</SelectItem>
                          <SelectItem value="indifferente">Indifferente</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Note aggiuntive</Label>
                      <Textarea 
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Indicazioni per il tecnico, orari specifici..."
                        rows={4}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-4">
                  <Button 
                    size="lg" 
                    className="flex-1 gap-2" 
                    onClick={handleAccept}
                    disabled={submitting || !preferredDate}
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Accetta Preventivo
                  </Button>
                  <Button 
                    size="lg" 
                    variant="outline"
                    className="gap-2"
                    onClick={() => setShowRejectForm(!showRejectForm)}
                  >
                    <XCircle className="h-4 w-4" />
                    Rifiuta
                  </Button>
                </div>

                {showRejectForm && (
                  <div className="p-4 border border-destructive/30 rounded-lg bg-destructive/5 space-y-4">
                    <p className="text-sm">Ci dispiace che il preventivo non sia adatto. Puoi indicarci il motivo?</p>
                    <Textarea 
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Motivo del rifiuto (opzionale)..."
                      rows={2}
                    />
                    <Button 
                      variant="destructive" 
                      onClick={handleReject}
                      disabled={submitting}
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      Conferma Rifiuto
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Validity */}
            <div className="text-center text-sm text-muted-foreground pt-4 border-t">
              <Clock className="h-4 w-4 inline-block mr-1" />
              Preventivo valido fino al {format(new Date(quote.expires_at), "d MMMM yyyy", { locale: it })}
            </div>
          </CardContent>
        </Card>

        {/* Contact Info */}
        {company && (
          <Card>
            <CardContent className="py-4">
              <p className="text-center text-sm text-muted-foreground mb-3">Hai domande? Contattaci:</p>
              <div className="flex justify-center gap-6">
                {company.email && (
                  <a href={`mailto:${company.email}`} className="flex items-center gap-2 text-primary hover:underline">
                    <Mail className="h-4 w-4" />
                    {company.email}
                  </a>
                )}
                {company.phone && (
                  <a href={`tel:${company.phone}`} className="flex items-center gap-2 text-primary hover:underline">
                    <Phone className="h-4 w-4" />
                    {company.phone}
                  </a>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
