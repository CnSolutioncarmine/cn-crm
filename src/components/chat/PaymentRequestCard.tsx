import { useState, useEffect } from 'react';
import { CreditCard, Loader2, ExternalLink, CheckCircle, Landmark, Copy, Check, FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTicketPayment } from '@/hooks/useTicketPayment';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import jsPDF from 'jspdf';

interface QuoteDetails {
  oggetto?: string;
  tipoIntervento: 'onsite' | 'lab' | 'remote';
  dispositivi: number;
  oreStimate: number;
  imponibile?: number;
  iva?: number;
  manodopera?: number;
  dirittoChiamata?: number;
}

interface MachineInfo {
  brand?: string;
  model?: string;
  serial?: string;
}

interface BankDetails {
  bankName: string | null;
  iban: string | null;
  bic: string | null;
  beneficiary: string | null;
}

interface PaymentRequestCardProps {
  amount: number;
  description: string;
  customerEmail?: string;
  customerName?: string;
  ticketSubject?: string;
  machineSerial?: string;
  companyId?: string;
  clientId?: string;
  onPaymentInitiated?: (sessionId: string) => void;
  onPaymentCompleted?: () => void;
  // Extended props for PDF generation
  quoteDetails?: QuoteDetails;
  machineInfo?: MachineInfo;
  clientCompanyName?: string;
}

export function PaymentRequestCard({
  amount,
  description,
  customerEmail,
  customerName,
  ticketSubject,
  machineSerial,
  companyId,
  clientId,
  onPaymentInitiated,
  onPaymentCompleted,
  quoteDetails,
  machineInfo,
  clientCompanyName,
}: PaymentRequestCardProps) {
  const { isProcessing, paymentStatus, openCheckout } = useTicketPayment();
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null);
  const [companyName, setCompanyName] = useState<string>('');
  const [isLoadingBank, setIsLoadingBank] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Load bank details from company
  useEffect(() => {
    async function loadBankDetails() {
      if (!companyId) return;
      
      setIsLoadingBank(true);
      try {
        const { data } = await supabase
          .from('companies')
          .select('name, bank_name, bank_iban, bank_bic, bank_beneficiary')
          .eq('id', companyId)
          .single();

        if (data) {
          setCompanyName(data.name || '');
          setBankDetails({
            bankName: data.bank_name,
            iban: data.bank_iban,
            bic: data.bank_bic,
            beneficiary: data.bank_beneficiary || data.name,
          });
        }
      } catch (error) {
        console.error('Error loading bank details:', error);
      } finally {
        setIsLoadingBank(false);
      }
    }

    loadBankDetails();
  }, [companyId]);

  const handleCardPayment = async () => {
    const result = await openCheckout({
      amount,
      description,
      customerEmail,
      customerName,
      ticketSubject,
      machineSerial,
      companyId,
      clientId
    });

    if (result.success && result.sessionId) {
      setCheckoutUrl(result.url || null);
      onPaymentInitiated?.(result.sessionId);
    }
  };

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success('Copiato negli appunti');
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Errore durante la copia');
    }
  };

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      // Generate quote number
      const now = new Date();
      const quoteNumber = `PRV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
      
      // Create PDF
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      
      // Colors
      const primaryColor: [number, number, number] = [41, 98, 255];
      const textColor: [number, number, number] = [51, 51, 51];
      const mutedColor: [number, number, number] = [102, 102, 102];
      
      let y = 20;

      // Header
      doc.setFillColor(...primaryColor);
      doc.rect(0, 0, pageWidth, 35, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(24);
      doc.setFont('helvetica', 'bold');
      doc.text('PREVENTIVO', 15, 22);
      
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.text(`N. ${quoteNumber}`, 15, 30);
      doc.text(`Data: ${now.toLocaleDateString('it-IT')}`, pageWidth - 60, 22);
      
      y = 50;

      // Company info (right side)
      if (companyName || bankDetails?.beneficiary) {
        doc.setTextColor(...mutedColor);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text(companyName || bankDetails?.beneficiary || '', pageWidth - 15, y, { align: 'right' });
        y += 15;
      }

      // Client section
      doc.setTextColor(...primaryColor);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('CLIENTE', 15, y);
      y += 8;
      
      doc.setDrawColor(...primaryColor);
      doc.line(15, y, 80, y);
      y += 8;
      
      doc.setTextColor(...textColor);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      
      if (clientCompanyName) {
        doc.text(`Azienda: ${clientCompanyName}`, 15, y);
        y += 6;
      }
      if (customerName) {
        doc.text(`Referente: ${customerName}`, 15, y);
        y += 6;
      }
      if (customerEmail) {
        doc.text(`Email: ${customerEmail}`, 15, y);
        y += 6;
      }
      
      y += 10;

      // Machine section (if available)
      if (machineInfo?.serial || machineInfo?.brand) {
        doc.setTextColor(...primaryColor);
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text('MACCHINA', 15, y);
        y += 8;
        
        doc.line(15, y, 80, y);
        y += 8;
        
        doc.setTextColor(...textColor);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        
        if (machineInfo.brand || machineInfo.model) {
          doc.text(`Marca/Modello: ${machineInfo.brand || ''} ${machineInfo.model || ''}`, 15, y);
          y += 6;
        }
        if (machineInfo.serial) {
          doc.text(`Matricola: ${machineInfo.serial}`, 15, y);
          y += 6;
        }
        
        y += 10;
      }

      // Quote details section
      doc.setTextColor(...primaryColor);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('DETTAGLIO INTERVENTO', 15, y);
      y += 8;
      
      doc.line(15, y, 120, y);
      y += 8;
      
      doc.setTextColor(...textColor);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      
      doc.text(`Oggetto: ${quoteDetails?.oggetto || description}`, 15, y);
      y += 6;
      
      const tipoLabels = {
        onsite: 'Intervento On-Site',
        lab: 'Intervento in Laboratorio',
        remote: 'Assistenza Remota',
      };
      doc.text(`Tipo: ${tipoLabels[quoteDetails?.tipoIntervento || 'onsite']}`, 15, y);
      y += 6;
      
      if (quoteDetails?.dispositivi) {
        doc.text(`Dispositivi: ${quoteDetails.dispositivi}`, 15, y);
        y += 6;
      }
      if (quoteDetails?.oreStimate) {
        doc.text(`Tempo stimato: ${quoteDetails.oreStimate} ore`, 15, y);
        y += 6;
      }
      
      y += 10;

      // Cost table
      const tableStartY = y;
      const tableWidth = pageWidth - 30;
      const col1Width = tableWidth * 0.7;
      const col2Width = tableWidth * 0.3;
      
      // Table header
      doc.setFillColor(245, 245, 245);
      doc.rect(15, y, tableWidth, 10, 'F');
      doc.setFont('helvetica', 'bold');
      doc.text('Descrizione', 18, y + 7);
      doc.text('Importo', 15 + col1Width + 5, y + 7);
      y += 10;

      doc.setFont('helvetica', 'normal');
      
      // Table rows
      const rows: [string, string][] = [];
      
      if (quoteDetails?.manodopera) {
        rows.push([
          `Manodopera (${quoteDetails.oreStimate}h - ${tipoLabels[quoteDetails.tipoIntervento]})`,
          formatCurrency(quoteDetails.manodopera)
        ]);
      }
      
      if (quoteDetails?.dirittoChiamata && quoteDetails.dirittoChiamata > 0) {
        rows.push(['Diritto di chiamata', formatCurrency(quoteDetails.dirittoChiamata)]);
      }
      
      if (quoteDetails?.imponibile) {
        rows.push(['Imponibile', formatCurrency(quoteDetails.imponibile)]);
      }
      
      if (quoteDetails?.iva) {
        rows.push(['IVA 22%', formatCurrency(quoteDetails.iva)]);
      }
      
      rows.forEach(([desc, val], i) => {
        if (i % 2 === 0) {
          doc.setFillColor(252, 252, 252);
          doc.rect(15, y, tableWidth, 8, 'F');
        }
        doc.text(desc, 18, y + 6);
        doc.text(val, 15 + col1Width + 5, y + 6);
        y += 8;
      });
      
      // Total row
      doc.setFillColor(...primaryColor);
      doc.rect(15, y, tableWidth, 10, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('TOTALE IVA INCLUSA', 18, y + 7);
      doc.text(formatCurrency(amount), 15 + col1Width + 5, y + 7);
      y += 15;

      // Validity box
      doc.setFillColor(255, 243, 205);
      doc.rect(15, y, tableWidth, 12, 'F');
      doc.setTextColor(...textColor);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const validityDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      doc.text(`⏰ Validità preventivo: 30 giorni (scadenza: ${validityDate.toLocaleDateString('it-IT')})`, 18, y + 8);
      y += 18;

      // Bank details section
      if (bankDetails?.iban) {
        doc.setFillColor(249, 249, 249);
        doc.rect(15, y, tableWidth, 40, 'F');
        
        doc.setTextColor(...textColor);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('💳 DATI PER BONIFICO BANCARIO', 18, y + 8);
        
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        y += 14;
        
        doc.setTextColor(...mutedColor);
        doc.text('Beneficiario:', 18, y);
        doc.setTextColor(...textColor);
        doc.text(bankDetails.beneficiary || companyName, 55, y);
        y += 6;
        
        if (bankDetails.bankName) {
          doc.setTextColor(...mutedColor);
          doc.text('Banca:', 18, y);
          doc.setTextColor(...textColor);
          doc.text(bankDetails.bankName, 55, y);
          y += 6;
        }
        
        doc.setTextColor(...mutedColor);
        doc.text('IBAN:', 18, y);
        doc.setTextColor(...textColor);
        doc.text(bankDetails.iban, 55, y);
        y += 6;
        
        if (bankDetails.bic) {
          doc.setTextColor(...mutedColor);
          doc.text('BIC/SWIFT:', 18, y);
          doc.setTextColor(...textColor);
          doc.text(bankDetails.bic, 55, y);
          y += 6;
        }
        
        doc.setTextColor(...mutedColor);
        doc.text('Causale:', 18, y);
        doc.setTextColor(...textColor);
        doc.text(`Preventivo ${quoteNumber}`, 55, y);
        y += 12;
      }

      // Payment notice
      doc.setFillColor(227, 242, 253);
      doc.rect(15, y, tableWidth, 12, 'F');
      doc.setTextColor(...textColor);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('⚠️ Pagamento anticipato richiesto - L\'intervento sarà programmato al ricevimento del pagamento', 18, y + 8);

      // Footer
      doc.setTextColor(...mutedColor);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(`Documento generato automaticamente - ${companyName}`, pageWidth / 2, 285, { align: 'center' });

      // Save
      doc.save(`preventivo-${quoteNumber}.pdf`);
      toast.success('PDF preventivo scaricato');
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast.error('Errore nella generazione del PDF');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR'
    }).format(value);
  };

  // Use loaded bank details or fallback
  const displayBankDetails = bankDetails || {
    bankName: 'Banca Example',
    iban: 'IT60X0542811101000000123456',
    bic: 'EXAMPLEXXX',
    beneficiary: companyName || 'Nome Azienda Srl',
  };

  if (paymentStatus === 'paid') {
    return (
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3 text-primary">
            <CheckCircle className="h-6 w-6" />
            <div>
              <p className="font-medium">Pagamento completato</p>
              <p className="text-sm text-muted-foreground">Grazie! Il tuo intervento è stato confermato.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-warning/30 bg-warning/5">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-warning" />
          Preventivo Intervento
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-3 bg-background rounded-lg border">
          <span className="text-muted-foreground">Totale (IVA incl.):</span>
          <span className="text-2xl font-bold">{formatCurrency(amount)}</span>
        </div>

        {/* Download PDF Button */}
        <Button
          variant="outline"
          className="w-full"
          onClick={handleDownloadPdf}
          disabled={isGeneratingPdf}
        >
          {isGeneratingPdf ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Generazione PDF...
            </>
          ) : (
            <>
              <FileDown className="mr-2 h-4 w-4" />
              Scarica PDF Preventivo
            </>
          )}
        </Button>

        <div className="text-sm text-muted-foreground text-center">
          <p className="font-medium mb-1">💳 Pagamento anticipato richiesto</p>
          <p>Scegli come preferisci pagare:</p>
        </div>

        <Tabs defaultValue="card" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="card" className="gap-2">
              <CreditCard className="h-4 w-4" />
              Carta
            </TabsTrigger>
            <TabsTrigger value="bank" className="gap-2">
              <Landmark className="h-4 w-4" />
              Bonifico
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="card" className="space-y-3 pt-3">
            <Button 
              onClick={handleCardPayment}
              disabled={isProcessing}
              className="w-full"
              size="lg"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Preparazione pagamento...
                </>
              ) : checkoutUrl ? (
                <>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Continua al pagamento
                </>
              ) : (
                <>
                  <CreditCard className="mr-2 h-4 w-4" />
                  Paga ora con carta
                </>
              )}
            </Button>
            <p className="text-xs text-center text-muted-foreground">
              Pagamento sicuro con Stripe. Riceverai conferma immediata.
            </p>
          </TabsContent>
          
          <TabsContent value="bank" className="space-y-3 pt-3">
            {isLoadingBank ? (
              <div className="flex items-center justify-center p-4">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="bg-muted/50 rounded-lg p-3 space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Beneficiario:</span>
                  <div className="flex items-center gap-1">
                    <span className="font-medium">{displayBankDetails.beneficiary}</span>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6"
                      onClick={() => handleCopy(displayBankDetails.beneficiary || '', 'beneficiary')}
                    >
                      {copiedField === 'beneficiary' ? (
                        <Check className="h-3 w-3 text-green-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                </div>
                {displayBankDetails.bankName && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Banca:</span>
                    <span className="font-medium">{displayBankDetails.bankName}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">IBAN:</span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono text-xs">{displayBankDetails.iban}</span>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6"
                      onClick={() => handleCopy(displayBankDetails.iban || '', 'iban')}
                    >
                      {copiedField === 'iban' ? (
                        <Check className="h-3 w-3 text-green-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                </div>
                {displayBankDetails.bic && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">BIC/SWIFT:</span>
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-xs">{displayBankDetails.bic}</span>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6"
                        onClick={() => handleCopy(displayBankDetails.bic || '', 'bic')}
                      >
                        {copiedField === 'bic' ? (
                          <Check className="h-3 w-3 text-green-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </Button>
                    </div>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Importo:</span>
                  <div className="flex items-center gap-1">
                    <span className="font-bold">{formatCurrency(amount)}</span>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6"
                      onClick={() => handleCopy(amount.toFixed(2), 'amount')}
                    >
                      {copiedField === 'amount' ? (
                        <Check className="h-3 w-3 text-green-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Causale:</span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs truncate max-w-[150px]">{description}</span>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6"
                      onClick={() => handleCopy(description, 'causale')}
                    >
                      {copiedField === 'causale' ? (
                        <Check className="h-3 w-3 text-green-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )}
            <p className="text-xs text-center text-muted-foreground">
              L'intervento verrà schedulato dopo la ricezione del bonifico (1-2 giorni lavorativi).
            </p>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
